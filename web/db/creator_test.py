"""End-to-end checks of creator sign-in (Instagram via Meta Unified login) WITHOUT calling Meta.

Run against a local server started with TEST creator settings (not the real Meta secret), AI off:
    cd web && META_APP_ID=test META_LOGIN_CONFIG_ID=test META_APP_SECRET=<random> CREATOR_SESSION_SECRET=<random 48+>
      CREATOR_TOKEN_KEY=<32 bytes base64url> LLM_ENABLED=false npx next dev -p 3100
    CREATOR_TEST_ENV="<same values as KEY=VALUE;KEY=VALUE>" python3 web/db/creator_test.py http://localhost:3100

The real Meta round trip (code exchange, Instagram profile, audience) is tested by hand with an Instagram Tester.
Every row this test creates is deleted at the end, also when a check fails.
"""
import base64, hashlib, hmac, json, os, pathlib, sys, time, urllib.parse

sys.argv = [sys.argv[0], sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"]
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import e2e_test as E  # noqa: E402  (Client, rest, login helpers)

T = dict(kv.split("=", 1) for kv in os.environ["CREATOR_TEST_ENV"].split(";") if kv)
FAKE = "kindredtest.creator1"
ok = bad = 0


def check(name, cond, extra=""):
    global ok, bad
    if cond:
        ok += 1
        print("  PASS ", name)
    else:
        bad += 1
        print("  FAIL ", name, extra)


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def session(account_id):
    payload = b64(json.dumps({"a": account_id, "e": int(time.time() * 1000) + 3600_000}).encode())
    sig = b64(hmac.new(T["CREATOR_SESSION_SECRET"].encode(), payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{sig}"


def signed_request(user_id, secret=None):
    payload = b64(json.dumps({"algorithm": "HMAC-SHA256", "issued_at": int(time.time()), "user_id": user_id}).encode())
    sig = b64(hmac.new((secret or T["META_APP_SECRET"]).encode(), payload.encode(), hashlib.sha256).digest())
    return f"{sig}.{payload}"


def re_open(html):
    """True when the details#facebook-help element is rendered open."""
    i = html.find('id="facebook-help"')
    tag = html[html.rfind("<details", 0, i):html.find(">", i)] if i >= 0 else ""
    return " open" in tag


def db(path, method="GET", body=None):
    return E.rest(path, E.SECRET, method=method, body=body)


def new_account(username, ig_id, app_user):
    s, rows = db("/rest/v1/creator_accounts?select=id", "POST", {
        "ig_id": ig_id, "username": username, "app_user_id": app_user, "followers": 12000, "media_count": 40, "status": "active"})
    # PostgREST returns 201 with no body unless asked; fetch the id
    s, rows = db(f"/rest/v1/creator_accounts?select=id&ig_id=eq.{ig_id}")
    return rows[0]["id"]


def cleanup(extra_users=()):
    users = [FAKE, *extra_users]
    for u in users:
        db(f"/rest/v1/creator_accounts?username=eq.{urllib.parse.quote(u)}", "DELETE")
        db(f"/rest/v1/creator_deletions?username=eq.{urllib.parse.quote(u)}", "DELETE")
    db("/rest/v1/creator_accounts?ig_id=like.test-ig-*", "DELETE")
    db(f"/rest/v1/creator_submissions?username=eq.{FAKE}", "DELETE")


def main():
    real_user = None
    search_id = None
    brand = E.Client()
    cleanup()
    try:
        anon = E.Client()
        print("== Public pages")
        for p in ["/creators", "/privacy", "/terms", "/data-deletion"]:
            s, h, t = anon.req("GET", p, origin=None)
            check(f"{p} -> 200", s == 200, s)
        s, h, t = anon.req("GET", "/creators", origin=None)
        check("/creators has the Instagram button", "Continue with Instagram" in t and "/api/creator/instagram/start" in t)
        check("CSP allows Instagram photos", "cdninstagram.com" in (h.get("Content-Security-Policy") or ""))
        check("/creators: Facebook-side hint + closed help box", "Add another account" in t and 'id="facebook-help"' in t
              and not re_open(t))
        s, h, t = anon.req("GET", "/creators?error=cancelled", origin=None)
        check("/creators?error=cancelled opens the Facebook help box", s == 200 and re_open(t) and "business portfolio" in t)
        s, h, t = anon.req("GET", "/", origin=None)
        check("home links to /creators", 'href=\\"/creators\\"' in t or 'href="/creators"' in t)

        print("== Login start and callback (no Meta)")
        s, h, _ = anon.req("GET", "/api/creator/instagram/start", origin=None)
        loc = h.get("Location", "")
        q = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query)
        check("start redirects to Meta login", s in (302, 307) and loc.startswith("https://www.facebook.com/dialog/oauth"), loc[:80])
        check("login URL has config_id, code, override, state",
              q.get("config_id") == [T["META_LOGIN_CONFIG_ID"]] and q.get("response_type") == ["code"]
              and q.get("override_default_response_type") == ["true"] and len(q.get("state", [""])[0]) >= 20)
        cookie = h.get("Set-Cookie", "")
        check("state cookie is __Host-, HttpOnly, Secure, Lax", "__Host-kindred_ig_state=" in cookie and "HttpOnly" in cookie
              and "Secure" in cookie and "SameSite=lax" in cookie.replace("Lax", "lax"))
        s, h, _ = anon.req("GET", "/api/creator/instagram/callback?code=abc&state=wrong-state-value-123456", origin=None)
        check("callback with a wrong state -> /creators?error=expired", "error=expired" in h.get("Location", ""), h.get("Location"))
        s, h, _ = anon.req("GET", "/api/creator/instagram/callback?error=access_denied&state=x", origin=None)
        check("cancelled login -> error=cancelled", "error=cancelled" in h.get("Location", ""))
        s, h, _ = E.Client().req("GET", "/creator", origin=None)
        check("/creator without a session -> /creators", s in (302, 307) and h.get("Location", "").endswith("/creators"), (s, h.get("Location")))
        s, j = anon.json("POST", "/api/creator/settings", {"paused": True})
        check("settings without a session -> 401", s == 401, s)

        print("== Dashboard and settings (forged session with the test secret)")
        acc = new_account(FAKE, "test-ig-1", "990000000000001")
        c = E.Client()
        ck = {"Cookie": f"__Host-kindred_creator={session(acc)}"}
        s, h, t = c.req("GET", "/creator", origin=None, headers=ck)
        check("/creator with a session -> 200 and handle shown", s == 200 and FAKE in t, s)
        check("dashboard shows verified + brand interest", "Verified with Instagram" in t and "Brand interest" in t)
        s, h, _ = E.Client().req("GET", "/creator", origin=None, headers={"Cookie": f"__Host-kindred_creator={session(acc)[:-3]}AAA"})
        check("tampered session cookie -> /creators", s in (302, 307), s)
        s, j = c.json("POST", "/api/creator/settings", {"contact_email": "Collabs@Example.com", "contact_whatsapp": "98765 43210",
                                                        "offers_opt_in": True, "show_audience": True, "content": ["Fashion & Clothing", "nope"],
                                                        "languages": ["hindi", "klingon"]}, headers=ck)
        check("save settings -> 200", s == 200, (s, j))
        s, rows = db(f"/rest/v1/creator_accounts?select=contact_email,contact_whatsapp,offers_opt_in,offers_opt_in_at,show_audience,prefs&id=eq.{acc}")
        r = rows[0]
        check("email lower-cased, WhatsApp normalised", r["contact_email"] == "collabs@example.com" and r["contact_whatsapp"] == "+919876543210", r)
        check("consents stored with time", r["offers_opt_in"] is True and r["offers_opt_in_at"] and r["show_audience"] is True)
        check("unknown chips dropped", r["prefs"] == {"content": ["Fashion & Clothing"], "languages": ["hindi"]}, r["prefs"])
        s, rows = db(f"/rest/v1/creator_accounts?select=open_to_barter&id=eq.{acc}")
        check("open to barter is off until the creator turns it on", rows[0]["open_to_barter"] is False, rows)
        s, j = c.json("POST", "/api/creator/settings", {"open_to_barter": True}, headers=ck)
        s2, rows = db(f"/rest/v1/creator_accounts?select=open_to_barter&id=eq.{acc}")
        check("open to barter saved", s == 200 and rows[0]["open_to_barter"] is True, (s, rows))
        s, j = c.json("POST", "/api/creator/settings", {"contact_email": "not-an-email"}, headers=ck)
        check("bad email -> 400 with a message", s == 400 and "email" in j.get("error", "").lower(), (s, j))
        s, j = c.json("POST", "/api/creator/settings", {"contact_whatsapp": "12345"}, headers=ck)
        check("bad WhatsApp -> 400", s == 400, (s, j))
        s, j = c.json("POST", "/api/creator/settings", {"paused": True}, origin="https://evil.example", headers=ck)
        check("settings from another site -> 403", s == 403, s)
        s, j = c.json("POST", "/api/creator/refresh", headers=ck)
        check("refresh without a stored token -> 502 with a message", s == 502 and "Instagram" in j.get("error", ""), (s, j))

        print("== Brand results: verified, creator contact, Instagram audience, pause")
        s, _ = brand.login(1)
        brand.json("POST", "/api/profile/name", {"name": "Test"})
        s, j = brand.json("POST", "/api/searches"); search_id = j["id"]
        for st, v in [("about", "We are a clothing brand making oversized t-shirts for college students."),
                      ("product", "Oversized graphic t-shirt"), ("categories", ["Fashion & Clothing"]), ("customer_gender", "all"),
                      ("followers", {"min": 10000, "max": 100000})]:
            brand.json("POST", f"/api/searches/{search_id}/answer", {"step": st, "value": v})
        s, j = brand.json("POST", f"/api/searches/{search_id}/answer", {"step": "creator", "value": {"creator_gender": "any", "languages": ["*"]}})
        check("brand search done", s == 200 and j.get("status") == "done", (s, j.get("status")))
        s, rows = db(f"/rest/v1/brand_searches?select=results&id=eq.{search_id}")
        res = rows[0]["results"]
        names = [c["username"] for c in (res.get("top") or res.get("creators") or [x for g in (res.get("groups") or {}).values() for x in g])]
        real_user = names[0]
        s, h, t = brand.req("GET", f"/results/{search_id}", origin=None)
        check("creator shown before any account exists", real_user in t)
        acc2 = new_account(real_user, "test-ig-2", "990000000000002")
        db(f"/rest/v1/creator_accounts?id=eq.{acc2}", "PATCH", {"contact_email": "real@example.com", "show_audience": True})
        db("/rest/v1/creator_insights", "POST", {"account_id": acc2, "followers": 20000,
                                                  "audience": {"gender": [["F", 70], ["M", 30]], "age": [["18-24", 60], ["25-34", 40]], "city": [["Pune", 5]]}})
        s, h, t = brand.req("GET", f"/results/{search_id}", origin=None)
        check("results show 'Verified with Instagram'", "Verified with Instagram" in t, s)
        check("results show the creator's own contact", "Contact (from the creator)" in t and "real@example.com" in t)
        check("no 'Open to barter' while the creator hasn't turned it on", "Open to barter" not in t)
        db(f"/rest/v1/creator_accounts?id=eq.{acc2}", "PATCH", {"open_to_barter": True})
        s, h, t = brand.req("GET", f"/results/{search_id}", origin=None)
        check("results show 'Open to barter' once the creator turns it on", "Open to barter" in t)
        check("results show Instagram audience", "Audience (from Instagram)" in t and "Women 70%" in t)
        db(f"/rest/v1/creator_accounts?id=eq.{acc2}", "PATCH", {"show_audience": False})
        s, h, t = brand.req("GET", f"/results/{search_id}", origin=None)
        check("audience hidden when the creator turns it off", "Audience (from Instagram)" not in t)
        db(f"/rest/v1/creator_accounts?id=eq.{acc2}", "PATCH", {"paused": True})
        s, h, t = brand.req("GET", f"/results/{search_id}", origin=None)
        check("paused creator left out of results", real_user not in t and "Verified with Instagram" not in t)
        db(f"/rest/v1/creator_accounts?id=eq.{acc2}", "DELETE")
        s, h, t = brand.req("GET", f"/results/{search_id}", origin=None)
        check("creator back after the account is gone", real_user in t)

        print("== Meta callbacks (signed_request)")
        anon2 = E.Client()
        s, h, t = anon2.req("POST", "/api/creator/instagram/deauthorize", raw=urllib.parse.urlencode({"signed_request": signed_request("990000000000001", "wrong")}).encode(),
                            origin=None, headers={"Content-Type": "application/x-www-form-urlencoded"})
        check("deauthorize with a bad signature -> 400 (not 403)", s == 400, s)
        s, h, t = anon2.req("POST", "/api/creator/instagram/deauthorize", raw=urllib.parse.urlencode({"signed_request": signed_request("990000000000001")}).encode(),
                            origin=None, headers={"Content-Type": "application/x-www-form-urlencoded"})
        s2, rows = db(f"/rest/v1/creator_accounts?select=status,token_enc&id=eq.{acc}")
        check("deauthorize -> disconnected, token dropped", s == 200 and rows[0]["status"] == "disconnected" and rows[0]["token_enc"] is None, (s, rows))
        s, h, t = anon2.req("POST", "/api/creator/instagram/data-deletion", raw=urllib.parse.urlencode({"signed_request": signed_request("990000000000001")}).encode(),
                            origin=None, headers={"Content-Type": "application/x-www-form-urlencoded"})
        j = json.loads(t) if s == 200 else {}
        check("data deletion -> {url, confirmation_code}", s == 200 and j.get("confirmation_code") and "/creator/deletion?code=" in j.get("url", ""), (s, t[:120]))
        s2, rows = db(f"/rest/v1/creator_accounts?select=id&id=eq.{acc}")
        check("data deletion removed the account", rows == [], rows)
        if j.get("confirmation_code"):
            s, h, t = anon2.req("GET", f"/creator/deletion?code={j['confirmation_code']}", origin=None)
            check("deletion status page says done", s == 200 and "done" in t, s)

        # Meta does not say which id a Unified-login callback carries: the Instagram account id must work too, and a
        # user_id that is not digits must never reach the database filter.
        acc4 = new_account(FAKE, "990000000000077", "990000000000078")
        form = lambda uid: urllib.parse.urlencode({"signed_request": signed_request(uid)}).encode()
        hdr = {"Content-Type": "application/x-www-form-urlencoded"}
        s, h, t = anon2.req("POST", "/api/creator/instagram/deauthorize", raw=form("1,ig_id.neq.0"), origin=None, headers=hdr)
        s2, rows = db(f"/rest/v1/creator_accounts?select=status&id=eq.{acc4}")
        check("deauthorize with a non-digit user_id changes nothing", rows and rows[0]["status"] == "active", (s, rows))
        s, h, t = anon2.req("POST", "/api/creator/instagram/deauthorize", raw=form("990000000000077"), origin=None, headers=hdr)
        s2, rows = db(f"/rest/v1/creator_accounts?select=status,token_enc&id=eq.{acc4}")
        check("deauthorize by Instagram account id -> disconnected", s == 200 and rows and rows[0]["status"] == "disconnected", (s, rows))
        s, h, t = anon2.req("POST", "/api/creator/instagram/data-deletion", raw=form("990000000000077"), origin=None, headers=hdr)
        s2, rows = db(f"/rest/v1/creator_accounts?select=id&id=eq.{acc4}")
        check("data deletion by Instagram account id removed the account", s == 200 and rows == [], (s, rows))

        print("== Creator's own Delete my data")
        acc3 = new_account(FAKE, "test-ig-3", "990000000000003")
        c3 = E.Client()
        s, j = c3.json("POST", "/api/creator/delete", headers={"Cookie": f"__Host-kindred_creator={session(acc3)}"})
        check("delete -> 200 with a code", s == 200 and j.get("code"), (s, j))
        s2, rows = db(f"/rest/v1/creator_deletions?select=source,done_at&username=eq.{FAKE}")
        check("deletion recorded (source creator, done)", any(r["source"] == "creator" and r["done_at"] for r in rows or []), rows)
        s, h, _ = c3.req("GET", "/creator", origin=None, headers={"Cookie": f"__Host-kindred_creator={session(acc3)}"})
        check("old session no longer opens the dashboard", s in (302, 307), s)
    finally:
        cleanup([real_user] if real_user else [])
        if search_id:
            brand.json("DELETE", f"/api/searches/{search_id}")
    print(f"\n{ok} passed, {bad} failed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
