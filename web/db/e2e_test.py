"""End-to-end and security test of the Kindred website, run against a running server.

  python3 web/db/e2e_test.py [base_url]        default http://localhost:3000

What it does (no LLM, no OpenRouter):
  1. Test brands (separate accounts) sign in through /auth/confirm (Google sign-in itself cannot be scripted; the
     magic link creates the same kind of signed-in session), answer every chat question through the
     real API, and load their creators. Each result is checked against an independent database query: same count,
     every creator in the chosen category, no shops / personal accounts.
  2. Security checks: signed-out access, CSRF, one brand opening another brand's search, bad input, open redirects,
     what the public (publishable) key can read directly from Supabase, private photo bucket, security headers.
Test users live on the domain kindred-test.example.com; remove them with: python3 web/db/test_login.py --delete-all
Python 3 stdlib only.
"""
import http.cookiejar, json, pathlib, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000").rstrip("/")
ENV = {}
for line in (HERE.parent / ".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        ENV[k.strip()] = v.strip()
SB, SECRET, PUB = ENV["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/"), ENV["SUPABASE_SECRET_KEY"], ENV["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]

passed, failed = 0, []


def check(name, ok, detail=""):
    global passed
    if ok:
        passed += 1
        print(f"  PASS  {name}")
    else:
        failed.append(name)
        print(f"  FAIL  {name}  {detail}")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


class Client:
    """A browser-like client with its own cookie jar."""

    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.follow = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.nofollow = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar), NoRedirect)

    def req(self, method, path, body=None, origin=BASE, follow=False, raw=None, headers=None):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        h = {"Content-Type": "application/json", **(headers or {})}
        if origin:
            h["Origin"] = origin
        r = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
        try:
            resp = (self.follow if follow else self.nofollow).open(r, timeout=60)
            return resp.status, resp.headers, resp.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.headers, e.read().decode()

    def json(self, method, path, body=None, **kw):
        s, _, t = self.req(method, path, body, **kw)
        try:
            return s, json.loads(t)
        except ValueError:
            return s, {"_text": t[:200]}

    def login(self, n):
        link = subprocess.check_output([sys.executable, str(HERE / "test_login.py"), str(n), BASE, "/dashboard"], text=True).strip()
        s, h, _ = self.req("GET", link[len(BASE):], origin=None)
        return s, h.get("Location", "")


def rest(path, key, token=None, method="GET", body=None):
    h = {"apikey": key, "Authorization": f"Bearer {token or key}", "Content-Type": "application/json"}
    r = urllib.request.Request(SB + path, method=method, headers=h, data=json.dumps(body).encode() if body is not None else None)
    try:
        resp = urllib.request.urlopen(r, timeout=30)
        t = resp.read().decode()
        return resp.status, json.loads(t) if t else None
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try:
            return e.code, json.loads(t)
        except ValueError:
            return e.code, t[:200]


def lang_ids(r):
    ids = set()
    for raw in list((r["languages"] or {}).keys()) + [r["main_language"]]:
        if not raw:
            continue
        k = raw.replace("other:", "")
        if k in ("hindi_urdu", "hindi"):
            ids.add("hindi")
        elif k == "hinglish":
            ids |= {"hindi", "english"}
        else:
            ids.add(k)
    return ids


def expected(b):
    """Independent re-implementation of the site's rules on the raw view (not shared code)."""
    q = urllib.parse.urlencode({"select": "username,account_type,in_india,quality,flags,category,creator_gender,"
                                          "languages,main_language,audience_gender_est,followers",
                                "ai_status": "eq.done", "activity": "eq.active", "limit": "5000"})
    _, rows = rest(f"/rest/v1/creator_overview?{q}", SECRET)
    keep, not_creators = set(), set()
    for r in rows:
        if r["account_type"] not in ("creator", "professional"):
            not_creators.add(r["username"])
            continue
        if r["in_india"] == "no" or r["quality"] == "weak" or any(f.startswith("not brand-safe") for f in (r["flags"] or [])):
            continue
        if b["categories"] and r["category"] not in b["categories"]:
            continue
        if b["creator_gender"] != "any" and r["creator_gender"] != b["creator_gender"]:
            continue
        ids = lang_ids(r)
        if b["languages"] and not (ids & set(b["languages"])):  # no-speech creators only when no language is picked
            continue
        if b["customer_gender"] == "men" and r["audience_gender_est"] == "women":
            continue
        if b["customer_gender"] == "women" and r["audience_gender_est"] == "men":
            continue
        f = r["followers"] or 0
        if b.get("followers_min", 10000) > 10000 and f < b["followers_min"]:
            continue
        if b.get("followers_max", 100000) < 100000 and f > b["followers_max"]:
            continue
        keep.add(r["username"])
    return keep, not_creators


BRANDS = [
    (2, "Achaar Ghar", {
        "about": "Achaar Ghar is a family kitchen in Indore. My mother makes mango, lemon and mixed vegetable pickles in "
                 "mustard oil, the way her mother did, and we ship them across India.",
        "product": "Mango pickle 500g jar", "categories": ["Food & Beverages"], "customer_gender": "all",
        "creator_gender": "any", "languages": ["hindi"], "followers_min": 10000, "followers_max": 100000}),
    (3, "Veda Roots", {
        "about": "Veda Roots makes ayurvedic grooming for men in Kochi: beard oil, charcoal face wash and a hair serum "
                 "with bhringraj. We sell online to young men.",
        "product": "Charcoal face wash for men", "categories": ["Beauty & Skincare", "Fashion & Clothing"],
        "customer_gender": "men", "creator_gender": "male", "languages": ["hindi", "english", "malayalam"], "followers_min": 20000, "followers_max": 60000}),
    (4, "Chhota Kurta", {
        "about": "Chhota Kurta is a small label in Ahmedabad stitching cotton ethnic wear for kids aged 1 to 8: kurtas, "
                 "lehengas and festive sets. Parents buy them for festivals and weddings.",
        "product": "Festive cotton kurta set for kids", "categories": ["Parenting & Kids", "Lifestyle & Daily Vlog"],
        "customer_gender": "women", "creator_gender": "female", "languages": [], "followers_min": 10000, "followers_max": 45000}),
    (5, "Filter Kaapi Co", {
        "about": "Filter Kaapi Co roasts South Indian filter coffee in Coimbatore and sells decoction kits online.",
        "product": "Filter coffee starter kit", "categories": [], "customer_gender": "all",
        "creator_gender": "any", "languages": ["tamil", "telugu", "kannada", "malayalam"], "followers_min": 37000, "followers_max": 100000}),
]


def answers_for(b):
    star = lambda v: v if v else ["*"]
    return [("about", b["about"]), ("product", b["product"]), ("categories", star(b["categories"])),
            ("customer_gender", b["customer_gender"]),
            ("followers", {"min": b["followers_min"], "max": b["followers_max"]}),
            ("creator", {"creator_gender": b["creator_gender"], "languages": star(b["languages"])})]


NAMES = {1: "Asha", 2: "Bilal", 3: "Chitra", 4: "Dev", 5: "Esha", 6: "Farhan"}


def start_chat(c, name):
    """Gives the name (the pop-up after sign-in), then starts a chat."""
    c.json("POST", "/api/profile/name", {"name": name})
    s, j = c.json("POST", "/api/searches")
    if s != 200 or "id" not in j:
        return s, j, None
    return s, j, j["id"]


def admin_user(email):
    _, j = rest("/auth/v1/admin/users?per_page=1000", SECRET)
    return next((u for u in j.get("users", []) if u.get("email") == email), None)


def run_brand(n, name, answers):
    print(f"\n== Brand {n}: {name} ({', '.join(answers['categories']) or 'All categories'})")
    c = Client()
    s, loc = c.login(n)
    check("sign-in link logs in and goes to /dashboard", s in (302, 303, 307) and loc.endswith("/dashboard"), f"{s} {loc}")
    s, j, sid = start_chat(c, NAMES.get(n, "Tester"))
    check("start a search", s == 200 and sid, f"{s} {j}")
    for step, value in answers_for(answers):
        s, j = c.json("POST", f"/api/searches/{sid}/answer", {"step": step, "value": value})
        if s != 200:
            check(f"answer {step}", False, f"{s} {j}")
            return c, sid, None
    check("5 answers accepted, creators found (status done)", j.get("status") == "done", j.get("status"))
    cat_q = next((m for m in j["messages"] if m.get("step") == "categories"), {})
    check("categories question pre-ticks nothing", not cat_q.get("suggest") and not cat_q.get("suggests"), str(cat_q))
    s, _, html = c.req("GET", f"/results/{sid}", origin=None)
    check("results page renders (200)", s == 200 and "Kindred Score" in html, str(s))
    check("cards show followers, avg views, reach, engagement, avg comments",
          all(w in html for w in ("Followers", "Avg views", "Reach", "Engagement", "Avg comments", "Brand collabs")), str(s))

    _, rows = rest(f"/rest/v1/brand_searches?select=results,brief,user_id&id=eq.{sid}", SECRET)
    res = rows[0]["results"]
    top = res.get("top", [])
    got = [x["username"] for x in top]
    want, not_creators = expected(answers)
    check(f"considered = every creator passing the choices ({len(want)}, independent DB query)", res.get("considered") == len(want), str(res.get("considered")))
    # creators that meet every choice; when fewer than 10 do, fitting creators a little outside are added with a note
    # (2026-12-01). 10 is a target, not a quota: no filler.
    strict = [x for x in top if not x.get("unmet")]
    added = [x for x in top if x.get("unmet")]
    # portfolio pages (owner rarely on camera, showcasing own work) are left out, so a few fewer can show
    check(f"up to {min(20, len(want))} that meet every choice, all from that set", 0 < len(strict) <= min(20, len(want)) and {x["username"] for x in strict} <= want,
          f"got {len(strict)}; extra {sorted({x['username'] for x in strict} - want)[:3]}")
    check("creators outside the choices only when fewer than 10 meet them, never one that does, never above 10 total then",
          (not added or (len(strict) < 10 and len(got) <= 10)) and not ({x["username"] for x in added} & want), f"{len(strict)} strict, {len(added)} added")
    check("every creator outside the choices is linked to the product and keeps the brand's creator gender",
          all(x.get("reels") or any("reels" in r for r in x["reasons"]) for x in added)
          and (answers["creator_gender"] == "any" or all(x["creator_gender"] == answers["creator_gender"] for x in added)), str([x["username"] for x in added][:3]))
    check("no reel ideas on cards (evidence only)", "Reel idea" not in html)
    scores = [x["score"] for x in strict]
    check("sorted by Kindred Score, scores 0-100", scores == sorted(scores, reverse=True) and all(0 <= x["score"] <= 100 for x in top), str(scores[:5]))
    if answers["categories"]:
        check("every creator meeting the choices is in a chosen category", all(x["category"] in answers["categories"] for x in strict))
    if answers["creator_gender"] != "any":
        check("every creator meeting the choices has the chosen gender", all(x["creator_gender"] == answers["creator_gender"] for x in strict))
    check("no shop / brand / personal accounts", not (set(got) & not_creators))
    stored = {k: v for k, v in rows[0]["brief"].items() if k not in ("product_info", "name", "brand", "focus")}
    check("without AI the brand is not summarised (old flow: product question right after the brand)",
          (rows[0]["brief"].get("brand") or {}).get("source") == "keywords", str(rows[0]["brief"].get("brand")))
    check("the brand's typed name is stored with the chat", rows[0]["brief"].get("name") == NAMES.get(n, "Tester"),
          str(rows[0]["brief"].get("name")))
    check("brief stored exactly as answered", stored == answers, f"{stored}")
    photos = html.count("creator-photos/")
    if n == 2:
        check("bio contact (email / phone / WhatsApp) shows on some cards", "Contact (from their bio)" in html and ("mailto:" in html or "tel:+91" in html or "wa.me" in html))
    print(f"        {res.get('considered')} pass the choices, top {len(got)} shown, {photos} signed photo links; top 5:")
    for x in top[:5]:
        print(f"          {x['score']:3}  @{x['username']:<28} {x['followers']:>6}  {x['creator_gender'] or '-':<7} {x['category'] or '-':<24} {' | '.join(x['reasons'][:2])}")
    return c, sid, rows[0]["user_id"]


def typed_brand():
    """A brand that types every answer instead of tapping (read with keywords, no LLM)."""
    print("\n== Brand 6: Chai Chuski (types every answer)")
    c = Client()
    c.login(6)
    _, _, sid = start_chat(c, NAMES[6])
    steps = [("about", "Chai Chuski makes masala chai premixes in Pune, mostly sold to college students and young office folks."),
             ("product", "Masala chai premix"),
             ("categories", {"text": "food and lifestyle creators"}),
             ("customer_gender", {"text": "mostly girls in college"}),
             ("followers", {"text": "20k to 80k"}),
             ("creator", {"text": "female, hindi ya english"})]
    for step, value in steps:
        s, j = c.json("POST", f"/api/searches/{sid}/answer", {"step": step, "value": value})
        if s != 200:
            check(f"typed answer to {step} understood", False, f"{s} {j}")
            return
    _, rows = rest(f"/rest/v1/brand_searches?select=brief,messages,results&id=eq.{sid}", SECRET)
    b = rows[0]["brief"]
    check("typed categories understood (Food + Lifestyle)", sorted(b["categories"]) == ["Food & Beverages", "Lifestyle & Daily Vlog"], str(b["categories"]))
    check("typed buyers understood (women)", b["customer_gender"] == "women", b["customer_gender"])
    check("typed follower range understood (20K-80K)", (b.get("followers_min"), b.get("followers_max")) == (20000, 80000),
          f"{b.get('followers_min')} {b.get('followers_max')}")
    check("typed creator + languages understood (female; Hindi, English)",
          b["creator_gender"] == "female" and sorted(b["languages"]) == ["english", "hindi"], f"{b['creator_gender']} {b['languages']}")
    want, _ = expected(b)
    r = rows[0]["results"]
    check(f"typed search ranks the right creators ({len(want)} pass)", r.get("considered") == len(want) and {x["username"] for x in r["top"]} <= want)
    user_lines = [m["text"] for m in rows[0]["messages"] if m["role"] == "user"]
    check("the brand's own words are kept in the chat", user_lines[-1] == "female, hindi ya english", user_lines[-1])
    print("        conversation:")
    for m in rows[0]["messages"]:
        print(f"          {'Kindred' if m['role'] == 'assistant' else 'Brand  '}: {m['text'][:110]}")

    _, _, sid = start_chat(c, NAMES[6])
    c.json("POST", f"/api/searches/{sid}/answer", {"step": "about", "value": "A brand that makes things for people."})
    c.json("POST", f"/api/searches/{sid}/answer", {"step": "product", "value": "A thing"})
    s, j = c.json("POST", f"/api/searches/{sid}/answer", {"step": "categories", "value": {"text": "qwerty zxcv"}})
    check("nonsense typed answer gets a friendly reply (400)", s == 400 and "Tap" in j.get("error", ""), f"{s} {j}")
    c.json("DELETE", f"/api/searches/{sid}")


def security(clients):
    print("\n== Security")
    (c2, sid2, uid2), (c3, sid3, _uid3) = clients[0], clients[1]
    anon = Client()

    # Google sign-in is required for everything except the home page (user, 2026-11-27).
    s, _, html = anon.req("GET", "/", origin=None)
    check("the home page is public (200)", s == 200, str(s))
    for path in ["/find", "/dashboard", f"/results/{sid2}", f"/find/{sid2}"]:
        s, h, _ = anon.req("GET", path, origin=None)
        loc = h.get("Location", "")
        check(f"signed out: {path.split('/')[1]} page sends to Google sign-in", s in (302, 307) and "/login?next=" in loc, f"{s} {loc}")
    s, h, _ = anon.req("GET", "/find", origin=None)
    check("signing in from Find creators lands on the dashboard, not a chat", "next=%2Fdashboard" in h.get("Location", ""), h.get("Location", ""))
    s, _, html = anon.req("GET", "/login", origin=None)
    check("/login shows the Google button", s == 200 and "Continue with Google" in html, str(s))
    s, j = anon.json("POST", "/api/searches")
    check("signed out: starting a chat is refused (401), no session is created",
          s == 401 and not any("auth-token" in ck.name for ck in anon.jar), f"{s} {j}")
    s, _ = anon.json("POST", f"/api/searches/{sid2}/answer", {"step": "about", "value": "Hello there brand"})
    check("signed out: answering is refused (401)", s == 401, str(s))
    s, h, _ = c3.req("GET", "/login", origin=None)
    check("signed in: /login goes to the dashboard", s in (302, 307) and h.get("Location", "").endswith("/dashboard"), f"{s} {h.get('Location')}")

    # The name: a pop-up right after sign-in ("What is your name?"), never a chat question (user, 2026-11-27).
    nb = Client()
    nb.login(7)
    u = admin_user("brand7@kindred-test.example.com")
    rest(f"/auth/v1/admin/users/{u['id']}", SECRET, method="PUT", body={"user_metadata": {"kindred_name": None}})
    for old in rest(f"/rest/v1/brand_searches?select=id&user_id=eq.{u['id']}", SECRET)[1]:
        nb.json("DELETE", f"/api/searches/{old['id']}")
    s, _, html = nb.req("GET", "/dashboard", origin=None)
    check("after sign-in the dashboard asks the name in a pop-up", s == 200 and "What should we call you?" in html, str(s))
    s, j = nb.json("POST", "/api/searches")
    check("no chat starts before the name is given (409)", s == 409, f"{s} {j}")
    s, j = nb.json("POST", "/api/profile/name", {"name": "Priya 123"})
    check("a name with numbers is refused (400)", s == 400, f"{s} {j}")
    s, j = nb.json("POST", "/api/profile/name", {"name": "  "})
    check("an empty name is refused (400)", s == 400, f"{s} {j}")
    s, j = nb.json("POST", "/api/profile/name", {"name": "Priya Sharma"})
    check("the name is saved", s == 200 and j.get("name") == "Priya Sharma", f"{s} {j}")
    meta = (admin_user("brand7@kindred-test.example.com").get("user_metadata") or {})
    check("the typed name is kept apart from the account name",
          meta.get("kindred_name") == "Priya Sharma" and meta.get("full_name") == "Test Brand 7", str(meta))
    s, _, html = nb.req("GET", "/dashboard", origin=None)
    check("the dashboard greets by name and the pop-up is gone",
          s == 200 and "Hi Priya!" in html and "What should we call you?" not in html and "Start a new search" in html, str(s))
    s, j = nb.json("POST", "/api/searches")
    _, rows = rest(f"/rest/v1/brand_searches?select=messages,brief&id=eq.{j.get('id')}", SECRET)
    check("a new chat greets by name and starts with the brand question (no name question)",
          rows[0]["brief"].get("name") == "Priya Sharma" and rows[0]["messages"][-1].get("step") == "about"
          and "Priya" in rows[0]["messages"][0]["text"], str(rows[0]["messages"][:1]))
    nb.json("DELETE", f"/api/searches/{j.get('id')}")
    s, _, _ = nb.req("GET", f"/results/{sid2}", origin=None)
    check("another brand cannot open brand 2's results (404)", s == 404, str(s))

    s, _ = c2.json("POST", "/api/searches", origin=None)
    check("CSRF: POST without Origin is blocked (403)", s == 403, str(s))
    s, _ = c2.json("POST", "/api/searches", origin="https://evil.example")
    check("CSRF: POST from another site is blocked (403)", s == 403, str(s))

    s, _, _ = c3.req("GET", f"/results/{sid2}", origin=None)
    check("brand 3 cannot open brand 2's results (404)", s == 404, str(s))
    s, _, _ = c3.req("GET", f"/find/{sid2}", origin=None)
    check("brand 3 cannot open brand 2's chat (404)", s == 404, str(s))
    s, _ = c3.json("POST", f"/api/searches/{sid2}/answer", {"step": "about", "value": "Taking over this chat now."})
    check("brand 3 cannot answer in brand 2's chat (404)", s == 404, str(s))
    s, _ = c2.json("POST", f"/api/searches/{sid2}/answer", {"step": "about", "value": "Changing my finished chat."})
    check("a finished chat cannot be changed (409)", s == 409, str(s))
    s, _ = c3.json("DELETE", f"/api/searches/{sid2}")
    _, still = rest(f"/rest/v1/brand_searches?select=id&id=eq.{sid2}", SECRET)
    check("brand 3 cannot delete brand 2's search (row still there)", len(still) == 1, f"{s} {still}")

    s, j = c2.json("POST", "/api/searches")
    new = j["id"]
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "categories", "value": ["Food & Beverages"]})
    check("answering out of order is refused (409)", s == 409, f"{s} {j}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "about", "value": "x"})
    check("too-short answer is refused (400)", s == 400, f"{s} {j}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", raw=b'{"step":"about","value":"' + b"a" * 9000 + b'"}')
    check("oversized request is refused (413)", s == 413, f"{s}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", raw=b"not json")
    check("malformed JSON is refused (400)", s == 400, f"{s}")
    c2.json("POST", f"/api/searches/{new}/answer", {"step": "about", "value": "A test brand that makes things for people."})
    c2.json("POST", f"/api/searches/{new}/answer", {"step": "product", "value": "Test product"})
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "categories", "value": ["Weapons"]})
    check("unknown category is refused (400)", s == 400, f"{s} {j}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "categories", "value": ["~kindred", "Food & Beverages"]})
    _, rows = rest(f"/rest/v1/brand_searches?select=brief&id=eq.{new}", SECRET)
    b = rows[0]["brief"]
    check("'Let Kindred decide' picks the categories and says so",
          s == 200 and b.get("categories_by_kindred") is True and "~kindred" not in b["categories"]
          and any(m["text"].startswith("Kindred picked") for m in j.get("messages", [])), f"{s} {b.get('categories')}")
    c2.json("POST", f"/api/searches/{new}/answer", {"step": "customer_gender", "value": "all"})
    for bad, why in [({"min": 60000, "max": 20000}, "min above max"), ({"min": 5000, "max": 50000}, "below 10K"),
                     ({"min": 10000, "max": 250000}, "above 100K"), ({"min": "10k", "max": 50000}, "not a number")]:
        s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "followers", "value": bad})
        check(f"bad follower range refused: {why} (400)", s == 400, f"{s} {j}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "followers", "value": {"min": 25000, "max": 70000}})
    check("follower range accepted and said back", s == 200 and any("25K–70K followers" in m["text"] for m in j.get("messages", [])), f"{s}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "creator", "value": {"creator_gender": "robot", "languages": ["*"]}})
    check("unknown creator gender is refused (400)", s == 400, f"{s} {j}")
    s, j = c2.json("POST", f"/api/searches/{new}/answer", {"step": "creator", "value": {"creator_gender": "any", "languages": ["klingon"]}})
    check("unknown language is refused (400)", s == 400, f"{s} {j}")
    s, _, _ = c2.req("GET", "/results/not-a-uuid", origin=None)
    check("bad search id gives 404", s == 404, str(s))
    c2.json("DELETE", f"/api/searches/{new}")
    _, gone = rest(f"/rest/v1/brand_searches?select=id&id=eq.{new}", SECRET)
    check("a brand can delete its own search", gone == [], str(gone))

    for path, label in [("/auth/callback?next=//evil.example&code=x", "callback"), ("/auth/confirm?next=https://evil.example&token_hash=x&type=magiclink", "confirm")]:
        s, h, _ = anon.req("GET", path, origin=None)
        loc = h.get("Location", "")
        check(f"open redirect blocked on /auth/{label}", "evil.example" not in loc, loc)

    # Direct Supabase access with the public key (what any visitor could try from the browser)
    s, j = rest("/rest/v1/creator_overview?select=username&limit=1", PUB)
    check("public key cannot read creator_overview", s in (401, 403) or j == [], f"{s} {j}")
    s, j = rest("/rest/v1/creator_ai?select=username&limit=1", PUB)
    check("public key cannot read creator_ai", s in (401, 403) or j == [], f"{s} {j}")
    s, j = rest("/rest/v1/brand_searches?select=id&limit=5", PUB)
    check("public key cannot read brand searches", s in (401, 403) or j == [], f"{s} {j}")
    s, j = rest("/rest/v1/llm_calls?select=id&limit=1", PUB)
    check("public key cannot read llm_calls", s in (401, 403) or j == [], f"{s} {j}")

    token = next((urllib.parse.unquote(ck.value) for ck in c3.jar if "auth-token" in ck.name), None)
    if token and token.startswith("base64-"):
        import base64
        token = json.loads(base64.b64decode(token[7:] + "==").decode()).get("access_token")
    elif token:
        token = json.loads(token).get("access_token") if token.startswith("{") else None
    if token:
        s, j = rest("/rest/v1/brand_searches?select=id,user_id", PUB, token)
        check("signed-in brand reading Supabase directly sees only its own searches",
              s == 200 and all(r["user_id"] != uid2 for r in j), f"{s} {j}")
        s, j = rest("/rest/v1/brand_searches", PUB, token, "POST", {"user_id": uid2, "messages": []})
        check("signed-in brand cannot insert rows directly", s in (401, 403), f"{s} {j}")
        s, j = rest("/rest/v1/creator_overview?select=username&limit=1", PUB, token)
        check("signed-in brand cannot read creator data directly", s in (401, 403) or j == [], f"{s} {j}")
    else:
        check("found brand 3's session token for direct checks", False, "cookie not found")

    s, _ = rest("/storage/v1/object/public/creator-photos/" + urllib.parse.quote("x.jpg"), PUB)
    check("photo bucket is not public", s in (400, 404), str(s))

    s, h, _ = anon.req("GET", "/", origin=None)
    for header in ["Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Strict-Transport-Security"]:
        check(f"header {header}", bool(h.get(header)))
    check("no X-Powered-By header", not h.get("X-Powered-By"))


def add_creator():
    """'Add a creator' (2026-11-30): API rules, limits, privacy. The worker (Instagram scraping + AI) is not run here."""
    print("\n== Add a creator")
    anon = Client()
    s, h, _ = anon.req("GET", "/add-creator", origin=None)
    check("signed out: Add a creator page sends to Google sign-in", s in (302, 307) and "/login?next=%2Fadd-creator" in h.get("Location", ""),
          f"{s} {h.get('Location')}")
    s, _ = anon.json("POST", "/api/creators", {"handle": "someone"})
    check("signed out: adding a creator is refused (401)", s == 401, str(s))

    a, b = Client(), Client()
    a.login(8)
    b.login(9)
    uid_a = admin_user("brand8@kindred-test.example.com")["id"]
    uid_b = admin_user("brand9@kindred-test.example.com")["id"]
    for uid in (uid_a, uid_b):   # rows left by an earlier run
        rest(f"/rest/v1/creator_submissions?submitted_by=eq.{uid}", SECRET, method="DELETE")

    _, listed = rest("/rest/v1/creator_overview?select=username&ai_status=eq.done&activity=eq.active&account_type=eq.creator"
                     "&in_india=eq.yes&followers=gte.5000&limit=1", SECRET)
    _, shop = rest("/rest/v1/creator_overview?select=username&ai_status=eq.stopped_non_creator&limit=1", SECRET)
    new = f"kindred_e2e_{int(time.time()) % 100000}"
    try:
        s, j = a.json("POST", "/api/creators", {"handle": "not a handle!"})
        check("invalid handle refused (400)", s == 400, f"{s} {j}")
        s, j = a.json("POST", "/api/creators", {"handle": "https://www.instagram.com/reel/abc123/"})
        check("a post/reel link is refused (400)", s == 400, f"{s} {j}")
        s, j = a.json("POST", "/api/creators", {"handle": "@" + listed[0]["username"].upper()})
        check("a creator already on Kindred is answered at once (already_listed)", s == 200 and j["submission"]["status"] == "already_listed", f"{s} {j}")
        s, j = a.json("POST", "/api/creators", {"handle": shop[0]["username"]})
        check("a known shop/page account is turned down at once", s == 200 and j["submission"]["status"] == "rejected", f"{s} {j}")
        s, j = a.json("POST", "/api/creators", {"handle": new})
        first = j.get("submission", {}).get("id")
        check("a new handle is queued for the worker", s == 200 and j["submission"]["status"] == "queued", f"{s} {j}")
        s, j = a.json("POST", "/api/creators", {"handle": f"https://www.instagram.com/{new}/?igsh=xyz"})
        check("the same handle as a profile link is not added twice", s == 200 and j["submission"]["id"] == first, f"{s} {j}")
        a.json("POST", "/api/creators", {"handle": new + "_2"})
        a.json("POST", "/api/creators", {"handle": new + "_3"})
        s, j = a.json("POST", "/api/creators", {"handle": new + "_4"})
        check("a 6th creator in one day is refused (429)", s == 429, f"{s} {j}")
        s, j = a.json("GET", "/api/creators")
        check("the user sees the 5 creators they added", s == 200 and len(j.get("submissions", [])) == 5, f"{s} {len(j.get('submissions', []))}")
        s, j = b.json("GET", "/api/creators")
        check("another user sees none of them", s == 200 and j.get("submissions") == [], f"{s} {j}")
        s, j = b.json("POST", "/api/creators", {"handle": new})
        check("another user adding a handle being checked rides along (queued)", s == 200 and j["submission"]["status"] == "queued", f"{s} {j}")
        s, _ = a.json("POST", "/api/creators", {"handle": "x.y"}, origin=None)
        check("CSRF: adding without Origin is blocked (403)", s == 403, str(s))
        s, _, html = a.req("GET", "/add-creator", origin=None)
        check("Add a creator page renders the list", s == 200 and "Creators you added" in html and new in html, str(s))
        s, j = rest("/rest/v1/creator_submissions?select=id&limit=1", PUB)
        check("public key cannot read creator_submissions", s in (401, 403) or j == [], f"{s} {j}")
        token = next((urllib.parse.unquote(ck.value) for ck in b.jar if "auth-token" in ck.name), None)
        if token and token.startswith("base64-"):
            import base64
            token = json.loads(base64.b64decode(token[7:] + "==").decode()).get("access_token")
        if token:
            s, j = rest("/rest/v1/creator_submissions?select=submitted_by", PUB, token)
            check("reading Supabase directly shows only one's own added creators", s == 200 and j and all(r["submitted_by"] == uid_b for r in j), f"{s} {j}")
            s, j = rest("/rest/v1/creator_submissions", PUB, token, "POST", {"submitted_by": uid_b, "username": "direct.insert"})
            check("added creators cannot be inserted directly", s in (401, 403), f"{s} {j}")
    finally:   # never leave fake handles in the worker's queue
        for uid in (uid_a, uid_b):
            rest(f"/rest/v1/creator_submissions?submitted_by=eq.{uid}", SECRET, method="DELETE")


def admin_lock(clients):
    """/admin must not exist for anyone but the owner's Google account (test brands are never owners)."""
    print("\n== Admin dashboard lock")
    c2 = clients[0][0]
    anon = Client()
    for who, c in (("signed out", anon), ("a signed-in brand", c2)):
        for path in ["/admin", "/admin/users", "/admin/searches", "/admin/tables", "/admin/tables/brand_searches"]:
            s, _, html = c.req("GET", path, origin=None)
            check(f"{who}: {path} -> 404", s == 404 and "Enter password" not in html, str(s))
        s, _ = c.json("POST", "/api/admin/login", {"password": "x" * 20})
        check(f"{who}: admin login API -> 404", s == 404, str(s))
        for path in ["/api/admin/creators/some.creator", "/api/admin/creators-export"]:
            s, _, body = c.req("GET", path, origin=None)
            check(f"{who}: {path} -> 404, no data", s == 404 and "username" not in body, str(s))
    s, _ = rest("/rest/v1/admin_login_attempts?select=id&limit=1", PUB)
    check("browser key cannot read the admin login log", s in (401, 403), str(s))
    s, _ = rest("/rest/v1/rpc/admin_db_stats", PUB, method="POST", body={})
    check("browser key cannot call admin_db_stats()", s in (401, 403, 404), str(s))


def bundle_scan():
    print("\n== Browser bundle")
    static = HERE.parent / ".next" / "static"
    if not static.exists():
        print("  (no production build found, skipped)")
        return
    text = "".join(p.read_text(errors="ignore") for p in static.rglob("*.js"))
    # (supabase-js itself contains the prefix "sb_secret_" in a key-type check, so look for the real key only)
    check("secret key not in browser JavaScript", SECRET not in text)
    check("legacy service key not in browser JavaScript", "service_role" not in text)
    check("management token not in browser JavaScript", ENV.get("SUPABASE_ACCESS_TOKEN", "x") not in text)


if __name__ == "__main__":
    clients = [run_brand(*b) for b in BRANDS]
    typed_brand()
    security(clients)
    add_creator()
    admin_lock(clients)
    bundle_scan()
    print(f"\n{passed} passed, {len(failed)} failed")
    for f in failed:
        print("  failed:", f)
    sys.exit(1 if failed else 0)
