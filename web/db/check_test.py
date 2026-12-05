"""End-to-end checks of "Check any creator" (/check, /api/check) against a running site. No Instagram, no AI.

Run against a local server with AI off, e.g.:
    cd web && NEXT_DIST_DIR=.next-test LLM_ENABLED=false npx next dev -p 3100
    python3 web/db/check_test.py http://localhost:3100

Uses the test brands of e2e_test.py (brand10). Every row it creates is deleted at the end, also when a check fails.
The handle it queues starts with "kindredtest", which the Mac worker turns down without scraping.
"""
import pathlib, re, sys, time

sys.argv = [sys.argv[0], sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"]
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import e2e_test as E  # noqa: E402

ok = bad = 0


def check(name, cond, extra=""):
    global ok, bad
    if cond:
        ok += 1
        print("  PASS ", name)
    else:
        bad += 1
        print("  FAIL ", name, extra)


def db(path, method="GET", body=None):
    return E.rest(path, E.SECRET, method=method, body=body)


def main():
    fake = f"kindredtest.check{int(time.time()) % 100000}"
    brand = E.Client()
    uid = None
    try:
        print("== Signed out")
        anon = E.Client()
        s, h, _ = anon.req("GET", "/check", origin=None)
        check("/check sends a signed-out visitor to sign-in", s in (302, 307) and "/login?next=%2Fcheck" in h.get("Location", ""), (s, h.get("Location")))
        s, _ = anon.json("POST", "/api/check", {"handle": "someone"})
        check("POST /api/check signed out -> 401", s == 401, s)
        s, _ = anon.json("GET", "/api/check/someone", origin=None)
        check("GET /api/check/:u signed out -> 401", s == 401, s)

        print("== Signed in")
        brand.login(10)
        uid = E.admin_user("brand10@kindred-test.example.com")["id"]
        db(f"/rest/v1/creator_submissions?submitted_by=eq.{uid}", "DELETE")
        _, known = db("/rest/v1/creator_overview?select=username&ai_status=eq.done&activity=eq.active&followers=gte.5000&limit=1")
        u = known[0]["username"]

        s, j = brand.json("POST", "/api/check", {"handle": "not a handle!"})
        check("invalid handle -> 400", s == 400, (s, j))
        s, j = brand.json("POST", "/api/check", {"handle": f"https://www.instagram.com/{u.upper()}/?igsh=x"})
        check("known creator (profile link, any case) -> ready at once", s == 200 and j.get("state") == "ready" and j.get("username") == u, (s, j))
        _, rows = db(f"/rest/v1/creator_submissions?select=id&submitted_by=eq.{uid}")
        check("a known creator queues nothing", rows == [], rows)
        s, j = brand.json("GET", f"/api/check/{u}", origin=None)
        check("GET state of a known creator -> ready", s == 200 and j.get("state") == "ready", (s, j))

        s, _, t = brand.req("GET", f"/check/{u}", origin=None)
        check("report page renders", s == 200 and f"@{u}" in t and "Audience health" in t and "Numbers" in t, s)
        check("no guessed percentage of fake followers anywhere", not re.search(r"\d+(\.\d+)?\s*%\s*fake", t, re.I))
        check("report shows the comparison with same-size creators", "Against creators of the same size" in t)
        s, _, t = brand.req("GET", "/check/not%20a%20handle!", origin=None)
        check("report page with a bad handle explains it (200, no crash)", s == 200 and "look like an Instagram handle" in t, s)

        s, j = brand.json("POST", "/api/check", {"handle": fake})
        check("new handle -> working (queued)", s == 200 and j.get("state") == "working", (s, j))
        _, rows = db(f"/rest/v1/creator_submissions?select=source,status&username=eq.{fake}")
        check("queued as a lookup row", bool(rows) and rows[0]["source"] == "lookup", rows)
        s, j = brand.json("POST", "/api/check", {"handle": fake})
        _, rows2 = db(f"/rest/v1/creator_submissions?select=id&username=eq.{fake}")
        check("checking the same handle again adds no second row", s == 200 and len(rows2) == 1, (s, rows2))

        db(f"/rest/v1/creator_submissions?username=eq.{fake}", "PATCH",
           {"status": "rejected", "reason": "We couldn't check this account right now. Please add it again later.", "decided_at": "2026-01-01T00:00:00Z"})
        s, j = brand.json("GET", f"/api/check/{fake}", origin=None)
        check("a failed check of an unknown handle -> unavailable with the reason", s == 200 and j.get("state") == "unavailable" and "couldn't check" in j.get("reason", ""), (s, j))

        db(f"/rest/v1/creator_deletions", "POST", {"code": f"T{int(time.time())}", "username": u, "source": "creator", "done_at": "2026-01-01T00:00:00Z"})
        s, j = brand.json("GET", f"/api/check/{u}", origin=None)
        check("a creator who deleted their data -> unavailable", s == 200 and j.get("state") == "unavailable", (s, j))
        db(f"/rest/v1/creator_deletions?username=eq.{u}&code=like.T*", "DELETE")
    finally:
        db(f"/rest/v1/creator_submissions?username=eq.{fake}", "DELETE")
        db(f"/rest/v1/scrape_status?username=eq.{fake}", "DELETE")
        if uid:
            db(f"/rest/v1/creator_submissions?submitted_by=eq.{uid}", "DELETE")
    print(f"\n{ok} passed, {bad} failed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
