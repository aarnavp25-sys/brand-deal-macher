"""Worker for "Add a creator" (website /add-creator, table public.creator_submissions). Runs on the Mac, because the
scraper's lanes (WARP Docker + hostel) live there.

Rows come from "Add a creator" (source brand), creator sign-in (creator_login) and "Check any creator" (lookup).
For each queued handle, in two stages so the numbers show up early (user, 2026-12-06: speed up "Check any creator"):
  1. stage 1, numbers: scrape profile + reels WITHOUT downloading videos, 5K follower floor (accounts under 5K or at
     100K+ are never stored)
  2. check the cheap rules: found, public, 5K-100K, a reel in the last 45 days
     recompute metrics for these handles only, status 'profiling' = numbers ready (the /check page shows them)
  3. stage 2: download the reels, then run the video AI (Gemini, standard tier for speed, several creators at once)
     with a spend cap
  4. apply the listing rules: real creator account, India-based (in_india = yes), not weak, brand-safe
     in_india = unclear goes to 'review' (Kindred Board); review/rejected creators stay out of brand searches
  5. upload the profile photo for the website, write status + reason + AI cost

Usage (from the repo root):
  python3 worker/creator_worker.py status                 queue and today's AI spend
  python3 worker/creator_worker.py once  [--batch 10]     process what is queued now, then stop
  python3 worker/creator_worker.py watch [--every 3]      keep checking the queue (3 s: a /check lookup starts at once)
  options: --max-usd-day 1.0 (daily AI cap, default 1)   --no-ai (test: stop before the paid AI step)
           --lanes warp1,warp2 (scraper lanes; default all, which also switches the Mac WARP app to proxy mode)
Logs go to worker/state/ (gitignored: real handles must not reach the public repo). Python 3 stdlib only.
"""
import argparse, datetime as dt, json, os, pathlib, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

BDM = pathlib.Path(__file__).resolve().parent.parent
SCRAPER = pathlib.Path(os.environ.get("SCRAPER_DIR") or BDM.parent / "instagram-scraper")
PY = str(SCRAPER / ".venv" / "bin" / "python")
STATE = BDM / "worker" / "state"
MIN_FOLLOWERS = 5_000      # user, 2026-11-30: "minimum creators 5K se neeche nahi hona chahiye"
MAX_FOLLOWERS = 100_000
AI_PER_CREATOR = 0.05      # cap per creator for one AI run (a full profile costs ~$0.013)
MAX_ATTEMPTS = 3
STALE_HOURS = 3
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))


def env():
    vals = {}
    for line in (BDM / "web" / ".env.local").read_text().splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            vals[k.strip()] = v.strip()
    return vals["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/"), vals["SUPABASE_SECRET_KEY"]


URL, KEY = env()


def rest(method, path, body=None, prefer=None):
    h = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
    if prefer:
        h["Prefer"] = prefer
    req = urllib.request.Request(URL + "/rest/v1/" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None, headers=h)
    raw = urllib.request.urlopen(req, timeout=60).read()
    return json.loads(raw) if raw else None


def q(v):
    return urllib.parse.quote(v, safe="")


def in_list(users):
    return "in.(" + ",".join(q(u) for u in users) + ")"


def log(msg):
    line = f"{dt.datetime.now(IST):%Y-%m-%d %H:%M:%S} {msg}"
    print(line, flush=True)
    STATE.mkdir(parents=True, exist_ok=True)
    with open(STATE / f"worker-{dt.date.today():%Y-%m}.log", "a") as f:
        f.write(line + "\n")


def run(cmd, cwd, timeout):
    """Runs a step, appends its output to the log, returns the exit code."""
    log("$ " + " ".join(cmd))
    STATE.mkdir(parents=True, exist_ok=True)
    with open(STATE / f"steps-{dt.date.today():%Y-%m}.log", "a") as out:
        out.write(f"\n===== {dt.datetime.now(IST):%Y-%m-%d %H:%M:%S} {' '.join(cmd)}\n")
        out.flush()
        try:
            return subprocess.run(cmd, cwd=cwd, stdout=out, stderr=subprocess.STDOUT, timeout=timeout).returncode
        except subprocess.TimeoutExpired:
            out.write("TIMEOUT\n")
            return 124


# ---------- queue ----------

def set_status(users, status, reason=None, detail=None, cost=None, final=False, from_status=("scraping", "profiling")):
    body = {"status": status, "updated_at": dt.datetime.now(dt.timezone.utc).isoformat()}
    if reason is not None:
        body["reason"] = reason
    if detail is not None:
        body["detail"] = detail
    if cost is not None:
        body["cost_usd"] = round(cost, 6)
    if final:
        body["decided_at"] = body["updated_at"]
    rest("PATCH", f"creator_submissions?username={in_list(users)}&status=in.({','.join(from_status)})", body,
         prefer="return=minimal")


def spent_today():
    start = dt.datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(dt.timezone.utc)
    rows = rest("GET", f"creator_submissions?select=username,cost_usd&decided_at=gte.{q(start.isoformat())}") or []
    per = {}
    for r in rows:   # several people may add the same handle: count its cost once
        per[r["username"]] = max(per.get(r["username"], 0), float(r["cost_usd"] or 0))
    return sum(per.values())


def requeue_stale():
    cut = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=STALE_HOURS)).isoformat()
    rows = rest("GET", f"creator_submissions?select=username&status=in.(scraping,profiling)&claimed_at=lt.{q(cut)}") or []
    users = sorted({r["username"] for r in rows})
    if users:
        set_status(users, "queued")
        log(f"re-queued {len(users)} stuck handle(s): {', '.join(users)}")


# ---------- rules ----------

def k_followers(reason):
    try:
        n = int(str(reason).split("followers=")[1].split()[0])
        return f"{n / 1000:.1f}K".replace(".0K", "K") if n >= 1000 else str(n)
    except Exception:
        return None


def scrape_verdict(st, prof):
    """(status, reason) from the scraper's result, or None when the AI step should run."""
    s = (st or {}).get("status")
    r = (st or {}).get("reason")
    if s in (None, "blocked", "error"):
        return "retry", None
    if s == "not_found":
        return "rejected", "No Instagram account with this handle. Check the spelling."
    if s == "private":
        return "rejected", "This account is private. Kindred lists public accounts only."
    if s == "restricted":
        return "rejected", "Instagram hides this account's details, so we can't check it."
    if s == "over_100k":
        return "rejected", "Over 100K followers. Kindred is for creators under 100K."
    if s == "under_min":
        n = k_followers(r)
        return "rejected", (f"{n} followers. " if n else "") + "Kindred lists creators with 5K to 100K followers."
    if s == "not_creator":
        return "rejected", "We checked this account before: it isn't a creator account."
    if not prof:
        return "retry", None
    f = prof.get("followers") or 0
    if f < MIN_FOLLOWERS or f >= MAX_FOLLOWERS:   # the scraper's gates normally catch these first
        return "rejected", "Kindred lists creators with 5K to 100K followers."
    if prof.get("activity") != "active":
        return "rejected", "No reel in the last 45 days. Add them again once they post a new reel."
    return None


NON_CREATOR = {
    "shop_or_brand": "Looks like a shop or brand account, not a creator.",
    "organization": "Looks like an organisation's account, not a creator.",
    "repost_or_meme_page": "Looks like a repost or meme page, not a creator.",
    "personal": "Looks like a personal account, not a creator account.",
}


def ai_verdict(o):
    """(status, reason) from the AI profile (view creator_overview)."""
    if not o or o.get("ai_status") in (None, "failed"):
        return "retry", None
    if o["ai_status"] == "stopped_non_creator":
        return "rejected", "Looks like a shop, business or page, not a creator."
    if o.get("account_type") not in ("creator", "professional"):
        return "rejected", NON_CREATOR.get(o.get("account_type"), "This doesn't look like a creator account.")
    if any(str(f).startswith("not brand-safe") for f in (o.get("flags") or [])):
        return "rejected", "Their recent content isn't a fit for brand deals."
    if o.get("quality") == "weak":
        return "rejected", "Their recent reels don't give brands enough to go on yet."
    if o.get("in_india") == "no":
        return "rejected", "Kindred lists India-based creators only."
    if o.get("in_india") != "yes":
        return "review", "We couldn't tell if this creator is India-based. Checking by hand, usually within a day."
    return "listed", "Listed. Brands can find this creator now."


def facts(st, prof, o):
    o = o or {}
    return {"followers": (prof or {}).get("followers"), "scrape": (st or {}).get("status"),
            "activity": (prof or {}).get("activity"), "ai_status": o.get("ai_status"),
            "account_type": o.get("account_type"), "in_india": o.get("in_india"), "category": o.get("category"),
            "quality": o.get("quality"), "flags": o.get("flags")}


# ---------- one batch ----------

def upload_photo(u):
    sys.path.insert(0, str(BDM / "web" / "db"))
    import upload_photos as UP   # noqa: E402  (reads the same web/.env.local)
    return UP.upload(u)[1]


def back_to_queue_or_fail(users, why):
    for u in users:
        rows = rest("GET", f"creator_submissions?select=attempts&username=eq.{q(u)}&status=in.(scraping,profiling)") or []
        if rows and max(r["attempts"] for r in rows) >= MAX_ATTEMPTS:
            set_status([u], "rejected", "We couldn't check this account right now. Please add it again later.",
                       {"error": why}, final=True)
            log(f"@{u}: gave up after {MAX_ATTEMPTS} tries ({why})")
        else:
            set_status([u], "queued")
            log(f"@{u}: back in the queue ({why})")


def scrape(users, lanes):
    """Stage 1: profile + reels, no video download (one creator's ~14 requests take ~2 min on one lane)."""
    cmd = [PY, "scrape.py", "run", "--users", ",".join(users), "--min-followers", str(MIN_FOLLOWERS), "--no-media", "--yes"]
    return run(cmd + (["--lanes", lanes] if lanes else []), SCRAPER, 3600)


def media(users, lanes):
    """Stage 2: only downloads the reels read in stage 1 (+ profile picture and covers); no second scrape."""
    cmd = [PY, "scrape.py", "media", "--users", ",".join(users), "--yes"]
    return run(cmd + (["--lanes", lanes] if lanes else []), SCRAPER, 1800)


def lanes_down(users):
    """Nothing came back for any handle (no working lane, Docker off): put them back without using up a try."""
    rows = rest("GET", f"creator_submissions?select=id,attempts&username={in_list(users)}&status=eq.scraping") or []
    for r in rows:
        rest("PATCH", f"creator_submissions?id=eq.{r['id']}",
             {"status": "queued", "attempts": max(0, (r["attempts"] or 1) - 1),
              "updated_at": dt.datetime.now(dt.timezone.utc).isoformat()}, prefer="return=minimal")


TEST_PREFIXES = ("kindred_e2e_", "kindredtest")   # handles the website's tests queue; never sent to Instagram


def process(users, max_usd_day, no_ai, lanes=None):
    """Returns "lanes_down" when the scraper got nothing for any handle, so the caller waits before trying again."""
    tests = [u for u in users if u.startswith(TEST_PREFIXES)]
    if tests:
        set_status(tests, "rejected", "Test handle, not checked.", final=True)
        users = [u for u in users if u not in tests]
        if not users:
            return None
    log(f"batch: {', '.join('@' + u for u in users)}")
    t0 = dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=5)
    code = scrape(users, lanes)   # stage 1: numbers only, no video download
    if code != 0:
        back_to_queue_or_fail(users, f"scraper exit {code}")
        return
    # only results written by this run count: an old row (lanes down, scraper skipped) must not decide anything
    sts = {r["username"]: r for r in rest("GET", f"scrape_status?select=username,status,reason,finished_at"
                                                 f"&username={in_list(users)}") or []
           if r.get("finished_at") and dt.datetime.fromisoformat(r["finished_at"]) >= t0}
    if not sts:
        lanes_down(users)
        return "lanes_down"
    profs = {r["username"]: r for r in rest("GET", f"scrape_profiles?select=username,followers,activity&username={in_list(users)}") or []}

    for_ai = []
    for u in users:
        v = scrape_verdict(sts.get(u), profs.get(u))
        if v is None:
            for_ai.append(u)
        elif v[0] == "retry":
            back_to_queue_or_fail([u], f"scrape status {sts.get(u, {}).get('status')}")
        else:
            set_status([u], v[0], v[1], facts(sts.get(u), profs.get(u), None), final=True)
            log(f"@{u}: {v[0]} ({v[1]})")
    if not for_ai:
        return

    run([PY, "scrape.py", "metrics", "--users", ",".join(for_ai)], SCRAPER, 900)
    set_status(for_ai, "profiling", from_status=("scraping",))   # numbers ready: /check shows them from here on
    if no_ai:
        set_status(for_ai, "queued")
        log(f"--no-ai: passed the scrape rules, AI not run, back in the queue: {', '.join(for_ai)}")
        return
    room = max_usd_day - spent_today()
    if room < AI_PER_CREATOR:
        set_status(for_ai, "queued")
        log(f"daily AI cap ${max_usd_day} reached; {len(for_ai)} handle(s) wait in the queue")
        return
    take = for_ai[:max(1, int(room // AI_PER_CREATOR))]
    wait = for_ai[len(take):]
    if wait:
        set_status(wait, "queued")
    cap = round(min(room, AI_PER_CREATOR * len(take)), 4)
    code = media(take, lanes)     # stage 2: the reels themselves, for the video AI
    if code != 0:
        back_to_queue_or_fail(take, f"scraper (media) exit {code}")
        return
    run([PY, "-u", "ai/gemini_run.py", "--users", ",".join(take), "--redo", "--max-usd", str(cap),
         "--workers", str(min(len(take), 6)), "--tier", "standard", "--yes"], BDM, 3600)

    ov = {r["username"]: r for r in rest("GET", "creator_overview?select=username,ai_status,ai_cost,account_type,"
                                                "in_india,quality,flags,category&username=" + in_list(take)) or []}
    for u in take:
        o = ov.get(u)
        status, reason = ai_verdict(o)
        cost = float((o or {}).get("ai_cost") or 0)
        if status == "retry":
            back_to_queue_or_fail([u], f"AI status {(o or {}).get('ai_status')}")
            continue
        if status in ("listed", "review"):
            log(f"@{u}: photo {upload_photo(u)}")
        set_status([u], status, reason, facts(sts.get(u), profs.get(u), o), cost=cost, final=True)
        log(f"@{u}: {status} ({reason}) AI ${cost:.4f}")


def claim(n):
    return rest("POST", "rpc/claim_creator_submissions", {"n": n}) or []


_was_empty = False   # "queue empty" is logged once per quiet spell, not every 3 s


def once(a):
    global _was_empty
    requeue_stale()
    while True:
        users = claim(a.batch)
        if not users:
            if not _was_empty:
                log("queue empty")
            _was_empty = True
            return
        _was_empty = False
        if process(users, a.max_usd_day, a.no_ai, a.lanes) == "lanes_down":
            return "lanes_down"
        if a.no_ai:
            return   # test mode: one batch only, so re-queued handles are not picked up again


def status(_a):
    rows = rest("GET", "creator_submissions?select=username,status,reason,created_at&order=created_at.desc&limit=50") or []
    counts = {}
    for r in rows:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    print("latest 50 by status:", counts)
    print(f"AI spent today: ${spent_today():.4f}")
    for r in rows[:15]:
        print(f"  {r['created_at'][:16]}  @{r['username']:<28} {r['status']:<15} {r['reason'] or ''}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["status", "once", "watch"])
    ap.add_argument("--batch", type=int, default=10)
    ap.add_argument("--every", type=int, default=3)
    ap.add_argument("--max-usd-day", type=float, default=1.0)
    ap.add_argument("--no-ai", action="store_true")
    ap.add_argument("--lanes", help="scraper lanes to use, e.g. warp1,warp2 (default: all in lanes.json)")
    a = ap.parse_args()
    if not os.path.exists(PY):
        raise SystemExit(f"scraper venv not found: {PY}")
    if a.cmd == "status":
        return status(a)
    if a.cmd == "once":
        return once(a)
    log(f"watching the queue every {a.every}s (daily AI cap ${a.max_usd_day})")
    down = False
    while True:
        wait = a.every
        try:
            if once(a) == "lanes_down":
                if not down:
                    log("no working scraper lane (is Docker Desktop running?); handles stay queued, retrying every 60s")
                down, wait = True, max(a.every, 60)
            elif down:
                log("lanes are back")
                down = False
        except (urllib.error.URLError, OSError) as e:
            log(f"network problem: {e}; trying again next round")
        time.sleep(wait)


if __name__ == "__main__":
    main()
