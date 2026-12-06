"""End-to-end checks of email outreach (Contact these creators) WITHOUT Google or Gmail.

Run against a local server in fake-Gmail mode (never sends a real email; the mode is off in production builds):
    cd web && NEXT_DIST_DIR=.next-test LLM_ENABLED=false OUTREACH_FAKE_GMAIL=1 GMAIL_TOKEN_KEY=<32 bytes base64url>
      OUTREACH_SECRET=<random 48+> CRON_SECRET=<random 24+> npx next dev -p 3100
    OUTREACH_TEST_ENV="OUTREACH_SECRET=...;CRON_SECRET=..." python3 web/db/outreach_test.py http://localhost:3100

Every creator here is a fake creator account (kindredtest.out*) with an address on kindred-test.example.com, so no real
creator's email is ever used. Every row this test creates is deleted at the end, also when a check fails.
"""
import base64, hashlib, hmac, json, os, pathlib, sys, time, urllib.parse
from datetime import datetime, timedelta, timezone

sys.argv = [sys.argv[0], sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"]
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import e2e_test as E  # noqa: E402  (Client, rest, login helpers)

T = dict(kv.split("=", 1) for kv in os.environ["OUTREACH_TEST_ENV"].split(";") if kv)
D = "kindred-test.example.com"
FAKE = {
    "kindredtest.out1": {"contact_email": f"out1@{D}", "offers_opt_in": True, "name": "Riya Sharma"},
    "kindredtest.out2": {"contact_email": f"out2@{D}", "offers_opt_in": False},
    "kindredtest.out3": {"contact_email": None, "offers_opt_in": True},
    "kindredtest.out4": {"contact_email": f"out4@fail.{D}", "offers_opt_in": True},
    "kindredtest.out5": {"contact_email": f"out5@{D}", "offers_opt_in": True, "paused": True},
    "kindredtest.out6": {"contact_email": f"out6@{D}", "offers_opt_in": True},
}
CAP = [f"kindredtest.cap{i:02d}" for i in range(50)]
OFFER = {"brand": "Glow & Co", "sender": "Riya", "website": "glowandco.in", "product": "vitamin C face serum", "kind": "both",
         "budget": "₹3,000–5,000 per reel", "deliverables": "1 reel + 2 stories", "timeline": "Post within 2 weeks"}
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


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def optout_token(email):
    p = b64(email.lower().encode())
    sig = b64(hmac.new(T["OUTREACH_SECRET"].encode(), f"optout:{p}".encode(), hashlib.sha256).digest())[:32]
    return f"{p}.{sig}"


def creator(u, i):
    return {"username": u, "followers": 20000 + i, "category": "Beauty", "secondary_category": None, "niche": "skincare",
            "about": "Test creator", "creator_gender": "female", "languages": ["English"], "no_speech": False,
            "audience_gender": "women", "audience_age": None, "median_views": 5000, "engagement_rate": 0.04,
            "engagement_estimated": False, "reels_per_week": 2, "brand_collabs": None, "collab_brands": [],
            "score": 80 - i, "reasons": [], "label": None,
            "reels": [{"reel": f"r{i}", "topic": "morning skincare routine with a serum", "code": "DAbc123xYz", "kind": "product"}] if i == 0 else []}


def cookie_header(client, extra):
    return "; ".join([f"{c.name}={c.value}" for c in client.jar] + [extra])


def messages(uid):
    _, rows = db(f"/rest/v1/outreach_messages?select=*&user_id=eq.{uid}")
    return {r["username"]: r for r in rows}


def cleanup(uids):
    for uid in uids:
        db(f"/rest/v1/outreach_campaigns?user_id=eq.{uid}", "DELETE")  # messages cascade
        db(f"/rest/v1/brand_gmail?user_id=eq.{uid}", "DELETE")
        db(f"/rest/v1/brand_searches?user_id=eq.{uid}&title=eq.outreach-test", "DELETE")
    db(f"/rest/v1/outreach_optout?email=like.*{D}", "DELETE")
    db("/rest/v1/creator_accounts?username=like.kindredtest.out*", "DELETE")


def main():
    a, b = E.Client(), E.Client()
    s, loc = a.login(7)
    s2, _ = b.login(8)
    ua, ub = E.admin_user(f"brand7@{D}")["id"], E.admin_user(f"brand8@{D}")["id"]
    cleanup([ua, ub])
    try:
        print("== Setup: fake creators and a finished search")
        for i, (u, v) in enumerate(FAKE.items()):
            db("/rest/v1/creator_accounts", "POST", {"ig_id": f"test-ig-out{i}", "username": u, "status": "active", "followers": 20000,
                                                     "paused": v.get("paused", False), "contact_email": v["contact_email"],
                                                     "offers_opt_in": v["offers_opt_in"], "name": v.get("name")})
        top = [creator(u, i) for i, u in enumerate(FAKE)]
        s, _ = db("/rest/v1/brand_searches", "POST", {"user_id": ua, "title": "outreach-test", "status": "done",
                                                       "messages": [], "brief": {"brand": {"name": "Glow & Co"}},
                                                       "results": {"version": 5, "generated_at": "2026-12-07T00:00:00Z",
                                                                   "considered": 6, "relevant": 6, "top": top}})
        _, rows = db(f"/rest/v1/brand_searches?select=id&user_id=eq.{ua}&title=eq.outreach-test")
        sid = rows[0]["id"]
        base = f"/api/outreach/search/{sid}"

        print("== Pages")
        s, h, t = a.req("GET", f"/results/{sid}", origin=None)
        check("results page has 'Contact these creators'", s == 200 and f"/results/{sid}/contact" in t, s)
        s, h, t = a.req("GET", f"/results/{sid}/contact", origin=None)
        check("contact page 200 with Connect Gmail", s == 200 and "Connect Gmail" in t and "Your offer" in t, s)
        check("contact page prefills brand name from the search", "Glow &amp; Co" in t)
        s, h, t = E.Client().req("GET", f"/results/{sid}/contact", origin=None)
        check("contact page signed out -> /login", s in (302, 307) and "/login" in h.get("Location", ""), s)
        s, h, t = b.req("GET", f"/results/{sid}/contact", origin=None)
        check("another brand's contact page -> 404", s == 404, s)
        s, h, t = E.Client().req("GET", "/privacy", origin=None)
        check("privacy page has the Gmail line + Limited Use", "cannot read your inbox" in t and "Limited Use" in t)

        print("== Who can be emailed")
        s, j = a.json("GET", base, origin=None)
        tg = {x["username"]: x for x in j.get("targets", [])}
        check("GET targets 200, Gmail not connected", s == 200 and j.get("gmail") is None, (s, j.get("error")))
        check("opted-in creator with email can be emailed", tg.get("kindredtest.out1", {}).get("no_email") is None
              and tg["kindredtest.out1"]["email"] == f"out1@{D}")
        check("signed-in creator with offers off: no email", tg.get("kindredtest.out2", {}).get("no_email") == "Prefers not to get offers by email")
        check("creator without email: says so", tg.get("kindredtest.out3", {}).get("no_email") == "No email in their bio")
        check("paused creator is not listed", "kindredtest.out5" not in tg)
        check("email can link their real past reel", tg["kindredtest.out1"].get("reel") == "https://www.instagram.com/reel/DAbc123xYz/")
        s, j = E.Client().json("GET", base, origin=None)
        check("targets signed out -> 401", s == 401, s)
        s, j = b.json("GET", base, origin=None)
        check("another brand's targets -> 404", s == 404, s)
        s, j = a.json("POST", base, {"offer": OFFER, "usernames": ["kindredtest.out1"]})
        check("queue before Gmail is connected -> 409", s == 409, (s, j))

        print("== Connect Gmail (fake Google)")
        s, h, _ = a.req("GET", f"/api/outreach/google/start?next=/results/{sid}/contact", origin=None)
        loc = h.get("Location", "")
        st = h.get("Set-Cookie", "")
        check("start -> callback (fake consent) with state", s in (302, 307) and "/api/outreach/google/callback?code=fake&state=" in loc, loc)
        check("state cookie is __Host-, HttpOnly, Secure, Lax", "__Host-kindred_gmail_state=" in st and "HttpOnly" in st and "Secure" in st
              and "samesite=lax" in st.lower())
        cookie_val = st.split(";", 1)[0]
        path = loc[len(E.BASE):] if loc.startswith(E.BASE) else loc
        s, h, _ = a.req("GET", path.replace("state=", "state=x"), origin=None, headers={"Cookie": cookie_header(a, cookie_val)})
        check("callback with a wrong state -> gmail=expired", "gmail=expired" in h.get("Location", ""), h.get("Location"))
        s, h, _ = a.req("GET", path, origin=None, headers={"Cookie": cookie_header(a, cookie_val)})
        check("callback -> back to contact page, gmail=connected", h.get("Location", "").endswith(f"/results/{sid}/contact?gmail=connected"), h.get("Location"))
        _, rows = db(f"/rest/v1/brand_gmail?select=email,token_enc&user_id=eq.{ua}")
        check("brand_gmail saved, token encrypted (v1.)", rows and rows[0]["token_enc"].startswith("v1.") and "fake-refresh" not in rows[0]["token_enc"])
        s, h, _ = b.req("GET", "/api/outreach/google/start?next=//evil.example.com", origin=None)
        nxt = h.get("Set-Cookie", "").split(";", 1)[0].split("=", 1)[1].split(".", 1)[1]
        check("start with an outside next -> /dashboard", base64.urlsafe_b64decode(nxt + "=" * (-len(nxt) % 4)).decode() == "/dashboard", nxt)
        s, h, _ = E.Client().req("GET", "/api/outreach/google/start", origin=None)
        check("start signed out -> /login", "/login" in h.get("Location", ""), h.get("Location"))

        print("== Queue")
        s, j = a.json("POST", base, {"offer": {**OFFER, "deliverables": ""}, "usernames": ["kindredtest.out1"]})
        check("offer without 'what you want' -> 400", s == 400 and "content" in j.get("error", ""), (s, j))
        s, j = a.json("POST", base, {"offer": OFFER, "usernames": ["kindredtest.out1"]}, origin="https://evil.example.com")
        check("queue from another site -> 403 (CSRF)", s == 403, s)
        s, j = a.json("POST", base, {"offer": OFFER, "usernames": ["kindredtest.out1"], "bodies": {"kindredtest.out1": "x" * 3001}})
        _, camps = db(f"/rest/v1/outreach_campaigns?select=id&user_id=eq.{ua}")
        check("over-long edited email -> 400, nothing saved", s == 400 and "too long" in j.get("error", "") and not messages(ua) and not camps, (s, j))
        s, j = a.json("POST", base, {"offer": OFFER, "usernames": ["kindredtest.out1"], "bodies": {"kindredtest.out1": "hi"}})
        check("near-empty edited email -> 400", s == 400 and "too short" in j.get("error", ""), (s, j))
        edited = "Hi there,\n\nThis is my own edited email for you. Would love to work together.\n\nRiya"
        s, j = a.json("POST", base, {"offer": OFFER, "subject": "Collab with Glow & Co",
                                    "usernames": ["kindredtest.out1", "kindredtest.out2", "kindredtest.out3", "kindredtest.out4",
                                                  "kindredtest.out6", "kindredtest.out5", "someone.else"],
                                    "bodies": {"kindredtest.out4": edited}})
        skipped = {x["username"]: x["why"] for x in j.get("skipped", [])}
        check("queued 3 (out1, out4, out6)", s == 200 and j.get("queued") == 3, (s, j))
        check("skipped: offers off, no email, paused, not on page",
              set(skipped) == {"kindredtest.out2", "kindredtest.out3", "kindredtest.out5", "someone.else"}, skipped)
        m = messages(ua)
        b1 = m["kindredtest.out1"]["body"]
        check("template: proper English, first name, reel link, offer lines", b1.startswith("Hi Riya,\n\nI'm Riya from Glow & Co (glowandco.in).")
              and "especially this reel: https://www.instagram.com/reel/DAbc123xYz/" in b1
              and "- Content: 1 reel + 2 stories" in b1 and "- Compensation: Paid or barter, whichever you prefer (our budget for a paid collaboration is ₹3,000–5,000 per reel)" in b1
              and "- Timeline: Post within 2 weeks" in b1 and b1.endswith("Best regards,\nRiya\nGlow & Co"), b1)
        check("brand's own edit kept", m["kindredtest.out4"]["body"] == edited)
        check("recipient comes from the server", m["kindredtest.out1"]["to_email"] == f"out1@{D}")
        s, j = a.json("POST", base, {"offer": OFFER, "usernames": ["kindredtest.out1"]})
        check("same creator again -> skipped (one message per creator)", s == 200 and j.get("queued") == 0, j)

        print("== Opt-out")
        tok = optout_token(f"out6@{D}")
        s, j = E.Client().json("POST", f"/api/outreach/optout?t={urllib.parse.quote(tok)}", origin=None)
        check("one-click opt-out without Origin -> 200", s == 200, (s, j))
        s, j = E.Client().json("POST", "/api/outreach/optout?t=bad.token", origin=None)
        check("bad opt-out token -> 400", s == 400, s)
        s, j = E.Client().json("POST", f"/api/outreach/optout?t={urllib.parse.quote(optout_token('x@' + D)[:-2] + 'aa')}", origin=None)
        check("tampered opt-out token -> 400", s == 400, s)
        s, h, t = E.Client().req("GET", f"/optout?t={urllib.parse.quote(tok)}", origin=None)
        check("/optout page shows Done for that address", s == 200 and "Done." in t and f"out6@{D}" in t, s)
        s, h, t = E.Client().req("GET", "/optout?t=nope", origin=None)
        check("/optout with a bad token says not valid", s == 200 and "not valid" in t)
        check("queued email to the opted-out address is cancelled", messages(ua)["kindredtest.out6"]["status"] == "opted_out")

        print("== Send (fake Gmail)")
        s, j = b.json("POST", f"{base}/send", {})
        check("another brand cannot send this search -> 404", s == 404, s)
        s, j = a.json("POST", f"{base}/send", {})
        check("send: 1 sent, 1 failed (bounce)", s == 200 and j.get("sent") == 1 and j.get("failed") == 1, (s, j))
        m = messages(ua)
        o1 = m["kindredtest.out1"]
        check("sent row: fake Gmail id, thread, Message-ID", o1["status"] == "sent" and o1["gmail_id"].startswith("fake-")
              and o1["thread_id"] and o1["message_id"].startswith("<"))
        due = datetime.fromisoformat(o1["followup_due_at"].replace("Z", "+00:00")) - datetime.fromisoformat(o1["sent_at"].replace("Z", "+00:00"))
        check("follow-up due 3 days later", abs(due.total_seconds() - 3 * 86400) < 5, due)
        check("bounce -> failed with a reason", m["kindredtest.out4"]["status"] == "failed" and "deliver" in (m["kindredtest.out4"]["error"] or ""))
        check("opted-out stays opted_out", m["kindredtest.out6"]["status"] == "opted_out")

        print("== Instagram DM copy")
        s, j = a.json("POST", f"{base}/instagram", {"offer": OFFER, "username": "kindredtest.out3", "text": "Hi! test DM"})
        check("copy DM recorded", s == 200 and messages(ua)["kindredtest.out3"]["status"] == "copied", (s, j))
        s, j = a.json("POST", f"{base}/instagram", {"offer": OFFER, "username": "someone.else", "text": "x"})
        check("copy DM for a creator not on the page -> 404", s == 404, s)

        print("== Tracker buttons")
        s, j = b.json("POST", f"/api/outreach/messages/{o1['id']}", {"action": "replied"})
        check("another brand cannot mark it -> 404", s == 404, s)
        s, j = a.json("POST", f"/api/outreach/messages/{m['kindredtest.out4']['id']}", {"action": "retry"})
        check("retry a failed email -> queued", s == 200 and messages(ua)["kindredtest.out4"]["status"] == "queued", (s, j))
        s, j = a.json("POST", f"/api/outreach/messages/{o1['id']}", {"action": "nonsense"})
        check("unknown action -> 400", s == 400, s)

        print("== Cron: follow-up")
        past = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
        db(f"/rest/v1/outreach_messages?id=eq.{o1['id']}", "PATCH", {"followup_due_at": past})
        s, j = E.Client().json("GET", "/api/outreach/cron", origin=None)
        check("cron without the secret -> 404", s == 404, s)
        s, j = E.Client().json("GET", "/api/outreach/cron", origin=None, headers={"Authorization": "Bearer wrong-secret-value-123"})
        check("cron with a wrong secret -> 404", s == 404, s)
        s, j = E.Client().json("GET", "/api/outreach/cron", origin=None, headers={"Authorization": f"Bearer {T['CRON_SECRET']}"})
        check("cron runs", s == 200, (s, j))
        m = messages(ua)
        check("follow-up sent once", m["kindredtest.out1"]["followup_sent_at"] is not None, m["kindredtest.out1"])
        check("cron retried the queued bounce (failed again)", m["kindredtest.out4"]["status"] == "failed")
        s, j = E.Client().json("GET", "/api/outreach/cron", origin=None, headers={"Authorization": f"Bearer {T['CRON_SECRET']}"})
        check("second cron run sends nothing new", s == 200 and j.get("sent") == 0, j)
        s, j = a.json("POST", f"/api/outreach/messages/{o1['id']}", {"action": "replied"})
        m = messages(ua)
        check("'They replied' -> replied, no follow-up", m["kindredtest.out1"]["status"] == "replied" and m["kindredtest.out1"]["followup_due_at"] is None)

        print("== Daily limit (50 new emails a day)")
        _, camp = db(f"/rest/v1/outreach_campaigns?select=id&user_id=eq.{ua}&limit=1")
        now = datetime.now(timezone.utc).isoformat()
        db("/rest/v1/outreach_messages", "POST", [{"campaign_id": camp[0]["id"], "user_id": ua, "username": u, "channel": "email",
                                                   "to_email": f"{u.split('.')[1]}@{D}", "subject": "x", "body": "x", "status": "sent",
                                                   "sent_at": now} for u in CAP[:49]])
        db(f"/rest/v1/outreach_messages?user_id=eq.{ua}&username=eq.kindredtest.out4", "PATCH", {"status": "queued"})
        # out4 bounces (counts as an attempt, not a sent email): 49 sent -> room for 1
        s, j = a.json("GET", base, origin=None)
        check("sent today counted", j.get("sent_today") == 50 or j.get("sent_today") == 49, j.get("sent_today"))
        db("/rest/v1/outreach_messages", "POST", [{"campaign_id": camp[0]["id"], "user_id": ua, "username": CAP[49], "channel": "email",
                                                   "to_email": f"cap49@{D}", "subject": "x", "body": "x", "status": "sent", "sent_at": now}])
        s, j = a.json("POST", f"{base}/send", {})
        check("at 50 a day: nothing sent, says the limit", s == 200 and j.get("sent") == 0 and "50 emails a day" in (j.get("stopped") or ""), j)
        check("the email stays queued for tomorrow", messages(ua)["kindredtest.out4"]["status"] == "queued")

        print("== Disconnect")
        s, j = a.json("POST", "/api/outreach/google/disconnect", {})
        _, rows = db(f"/rest/v1/brand_gmail?select=user_id&user_id=eq.{ua}")
        check("disconnect removes the Gmail token", s == 200 and not rows, (s, rows))
        s, j = a.json("POST", f"{base}/send", {})
        check("send without Gmail: nothing sent, asks to connect", s == 200 and j.get("sent") == 0 and "Connect" in (j.get("stopped") or ""), j)
    finally:
        cleanup([ua, ub])
        _, left = db("/rest/v1/creator_accounts?select=username&username=like.kindredtest.out*")
        print("cleanup: creator accounts left", len(left or []))
    print(f"\n{ok} passed, {bad} failed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
