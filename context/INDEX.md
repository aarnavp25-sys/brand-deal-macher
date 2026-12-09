# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-09 (S-035).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it). No "Claude"/"claude.ai" on the pitch or its link (user, 2026-12-02).
> - Build or install nothing without the user's go. Ask before changing matching. Paid LLM only with the user's yes.
> - Never use captions or hashtags as AI input. A creator's category = the AI profile only, never Apify tags.
> - **Results show only real fits**: 10 is a target, not a quota; cards show past reels + collabs, no invented ideas.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20.** Examples use realistic brand types.
> - **Repo is PUBLIC:** no keys, emails, user names, creator/tester handles or personal details in pushed files (journal
>   too). Scan before every push; STOP on a match. Secrets only via scripts the user runs in their own terminal.
> - **Show UI changes locally first when asked** (user's Chrome, test brand 7 via `web/db/test_login.py`), then deploy.
> - **Deploy** only when asked, push first: `git archive HEAD` → scratchpad → `vercel link --yes --project kindred
>   --scope dragon-44d8` → delete `.env.local` → `vercel deploy --prod --yes --scope dragon-44d8`.
> - **Test server:** `cd web && NEXT_DIST_DIR=.next-test LLM_ENABLED=false npx next dev -p 3100`, then
>   `git checkout web/tsconfig.json`. Voice needs AI on (drop `LLM_ENABLED=false`). Delete test brand 7's searches after.
> - **CSS modules do not work here** (Turbopack Tailwind rule): use global CSS with a prefix.

## Where things stand

**Live:** https://kindred-eta-black.vercel.app, last deploy kindred-ju78emn9c (2026-12-09), origin/main = e973c58
(code; this context write is uncommitted). Scraper repo unchanged (1c7ff25). On top of S-034 (creator login, Check
any creator, Open to barter, change an answer) this session shipped:
- **Email outreach** (`/results/<id>/contact`): offer form, per-creator email preview in proper English with a link to
  the creator's own fitting reel, send from the brand's Gmail, 50/day, follow-up after 3 days by daily cron, opt-out,
  tracker, "Copy DM + open Instagram". **Sending is not switched on yet**: the Gmail OAuth client and secrets are
  missing, so the page offers Instagram copies only. Google Cloud project "kindred": Gmail API enabled, `gmail.send`
  scope saved, app kept in **Testing** on purpose (publish together with Meta App Review).
- **Search loading:** an Espresso "Finding your best creators" card in the chat (4 honest steps, bar fills when done).
  The Unsplash photo tunnel → canvas wormhole is **parked** (code in `PhotoTunnel.tsx`, not imported; Unsplash key set).
- **Voice typing:** mic in every chat box → Gemini via OpenRouter → text to check before Send; silence is refused
  before any AI call (Gemini invents words for silence); live level bars. ~$0.00015 a clip.

**AI money:** site spend $0.445 of the $1 cap (llm_calls). OpenRouter credits ~$2.86 left. On 2026-12-08 the key
("brand deal matcher") was used for 7 **Claude Opus 5.5** streaming requests ($0.162) from an app reporting
"http://localhost:3000/"; not Kindred (Haiku only, every call logged), source unknown → **rotate the key**.

**Mac:** worker `creator_worker.py watch` still running (needs Docker WARP lanes for new checks); an old `next dev` from
2026-12-01 still listens on :3000; old `render/server.py`, `demo/server.py`, `kindred_board` also running.

**How the session ended (2026-12-09):** voice fix deployed and checked live; the user asked how the agent harness would
be added, its cost and benefit; answered (2–3 sessions, ~$0.02 a conversation, hybrid with buttons, needs cap/credits/
key decisions). Nothing of the harness is built.

## Continue from here

1. **Rotate the OpenRouter key:** write `web/db/openrouter_secret.py` (like `unsplash_secret.py`: hidden input,
   `web/.env.local` + `admin/.env` + Vercel), user creates a new key with a limit and deletes the old one; redeploy.
   Offer to stop the :3000 dev server.
2. **Gmail on:** guide the user to create OAuth client "Kindred Gmail" (Web; redirects live + localhost
   `/api/outreach/google/callback`), confirm own email under Audience → Test users, run `python3 web/db/gmail_secrets.py`,
   redeploy, real test to the user's second email.
3. **Agent harness** (plan in 003 S-035): get the user's calls on AI cap (suggested $3), credits ($5–10), mentor's
   confirmation; then step 1 (loop + 6 tools over existing code + guardrails) and a 10–20-chat eval harness.

## Topic -> file

| Topic | File |
|---|---|
| Email outreach (how it works, Gmail OAuth, cron, opt-out, tests) | docs/website.md "Contact creators"; 003 (S-035) |
| Google Cloud setup state, Testing decision | 003 (S-035); memory google-oauth-testing-until-meta |
| Instagram outreach options, Creator Marketplace Messaging API, ruled-out bots | docs/outreach-and-meta-apis.md; 003 (S-034, S-035) |
| Search loading card; parked wormhole/tunnel, Unsplash, CSS-module gotcha | docs/website.md "While the search runs", "Search-loading wormhole"; 003 (S-035) |
| Voice typing (OpenRouter Gemini, silence hallucination, loudness gate) | docs/website.md "Voice typing in the chat"; 003 (S-035) |
| OpenRouter unknown Opus spend, real per-call costs | 003 (S-035) |
| Agent harness plan + cost; creator-side plans and data (55% no collab, format uplift) | 003 (S-035) |
| Check any creator, Audience health, two-stage worker | docs/website.md "Check any creator"; 003 (S-034) |
| Creator login, testers, Open to barter | docs/website.md "Creator login with Instagram"; 003 (S-033, S-034) |
| Change an answer; Kindred Score; fit rules; admin dashboard | docs/website.md; 003 (S-031–S-033); 002 |
| Pitch deck, milestone scripts, mentor messages, logbook/resume | 003 (S-031–S-034); 002 (S-029) |
| Own scraper, 848 creators, AI profiles, Kindred Board | instagram-scraper/README.md; docs/ai-profile-spec.md; 002 |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Agent harness: build it? AI cap $1 → $3? OpenRouter top-up? Mentor's meaning confirmed?
2. Voice extras: gain normalisation and a 0.4 s tail after stop (offered, not built).
3. Wormhole: when to resume ("baad mein karenge"); creator-side features (deal-readiness report, Brands for you,
   impact card, creator collabs) parked by the user.
4. App Review + Business Verification (Udyam?) → creator login for all, Marketplace Discovery + Messaging, and the
   Google OAuth app to production at the same time.
5. Outreach AI personal line (paid) — template only until a yes. Older: /pitch speaker notes public or stripped.

## Ruled out

- Pinterest photos (terms forbid scraping; others' work) (S-035). CSS 3D photo tunnel (stuttered on Retina) (S-035).
  Browser Web Speech API for voice (replaced by OpenRouter Gemini) (S-035).
- Unofficial WhatsApp/Instagram automation, bulk-DM bots/extensions (S-033, S-034); cold WhatsApp API, SMS/calls;
  "% fake followers"; logged-in follower-list scraping (S-021, S-034).
- Budget as a filter, stored prices, rate cards (budget text inside an outreach message is allowed); city; buyer
  age/persona; creators >100K; scraping at search time (S-001, S-025).
- Bio-code creator verification (S-033). Captions/hashtags as AI input (S-024); Apify tags as category (S-030).
- Padding results to 10; "Possible fit"; AI-invented reel ideas (S-030). Admin by password only; secrets in chat.
- Deck: sources, scraper details, proof slides, name/OJT on cover (S-031–S-032). Dark theme. Anonymous sessions
  (S-027); Render backend; fine-tuning; cloud IPs, Tor (S-023).

## Sessions

| # | Date | Summary | File |
|---|---|---|---|
| S-001–S-022 | ≤ 2026-11-24 | Planning, context system, Apify pipeline, brand-first matching, index, WARP | 001 |
| S-023–S-024 | 2026-11-24 → 26 | Own scraper repo, 848 creators, metrics; Kindred name, Gemini profiles, Kindred Board | 002 |
| S-025–S-027 | 2026-11-26 → 27 | Website in web/, live on Vercel ($1 cap), Google sign-in, AI summary, cards | 002 |
| S-028 | 2026-11-27 → 12-01 | Demo video; creator/Meta/Vultr plans; Add a creator live; Oats landing concept | 002 |
| S-029 | 2026-12-01 | Landing ported; app restyled (45/35/20); logo; deployed; pitch deck; OJT logbook | 002 |
| S-030 | 2026-12-01 | Admin dashboard; AI category only; fit-only matching + evidence cards | 002 |
| S-031 | 2026-12-01 | Stricter good fit, music-only rule, Coming soon; history scrub; pitch deck rebuilt | 003 |
| S-032 | 2026-12-01 → 02 | Deck animated + /pitch; pitch scripts; logbook; viva prep; SF Pro results; Supabase cleaned | 003 |
| S-033 | 2026-12-02 → 04 | Change-an-answer live; research; Meta app; creator login built | 003 |
| S-034 | 2026-12-04 → 07 | Creator login live + fixes; testers; Check any creator; Open to barter; outreach plan | 003 |
| S-035 | 2026-12-07 → 09 | Email outreach live (Gmail pending); loader card (wormhole parked); voice typing; Opus spend mystery; harness/creator plans | 003 |
