# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-07 (S-034).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it). No "Claude"/"claude.ai" on the pitch or its link (user, 2026-12-02).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the worker by its daily cap.
> - Never use captions or hashtags as AI input. A creator's category = the AI profile only, never Apify tags.
> - **Results show only real fits**: 10 is a target, not a quota; cards show past reels + collabs, no invented ideas.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20.** Numbers in Apple SF Pro on admin, results and deck.
> - Examples (pitch, demos, test briefs) use realistic brand types, never hyper-niche products (user, 2026-12-02).
> - **Repo is PUBLIC:** no keys, emails, user names, creator usernames (incl. testers' and friends' handles) or the
>   user's personal details (resume, logbook) in pushed files (journal too). Scan before every push; STOP on a match.
> - **Secrets** (admin password, Meta/Google secrets) only via scripts the user runs in their own terminal; never in chat.
> - **Deploy** only when asked, and push first: `git archive HEAD` (whole repo) into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete `.env.local` → `vercel deploy --prod --yes --scope dragon-44d8`.
> - **Second local server** (tests): `cd web && NEXT_DIST_DIR=.next-test LLM_ENABLED=false npx next dev -p 3100`, then
>   `git checkout web/tsconfig.json` (Next edits it). Sharing `.next` with another dev server = endless reload loop.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database"). origin/main =
133254f, last deploy kindred-dhgsrrcuw (2026-12-06). Live since S-033/S-034: change any answer; **creator login with
Instagram** (Meta Unified login, dev mode: only Instagram Testers can sign in; verified badge, consented audience,
brand interest; Meta deletion/deauthorize callbacks matched by `app_user_id` (from debug_token) or `ig_id`); help on
`/creators` for creators logged in to Facebook (profile ▾ → Add another account → Continue with Instagram);
**Check any creator** (`/check/<handle>`: Audience health signals instead of a fake %, numbers, same-size comparison,
video-AI content, past collabs, top reels; new handles queued as source `lookup`); **Open to barter** (creator
checkbox, off by default; badge on result cards and `/check`). Tests: e2e 172, creator 50, check 16.

**Mac worker** (needed for new checks and Add a creator): `python3 worker/creator_worker.py watch --every 3
--max-usd-day 0.5 --lanes warp1,…,warp10` (nohup; log worker/state/watch.out). Two stages: `scrape.py run --no-media`
→ `metrics --users` (numbers shown) → `media --users` → AI standard tier. Measured ~3–4.5 min per new creator, numbers
after ~2.5 min; the slow part is the scraper's 8 s gap per lane. Needs **Docker Desktop on** (it was off on
2026-12-06; started with `open -a Docker`). An old `next dev` from 2026-12-01 still listens on :3000 (unused).

**How the session ended (2026-12-07):** the user decided to build **outreach by email first, from the brand's own
Gmail**, asked how Instagram will work, and **parked WhatsApp**. Research and the phase plan are in
docs/outreach-and-meta-apis.md. Nothing of the outreach is built. The user's tester invite for a friend's Instagram is
still Pending (accept at instagram.com/accounts/manage_access → Tester Invites). Mentor messages and three ~2-minute
milestone video scripts were given in chat only.

**Uncommitted:** this INDEX, journal 003 (S-034), docs/outreach-and-meta-apis.md.

## Continue from here

1. Commit the context + docs (scan first) when the user agrees.
2. Email outreach, phase 1 (docs/outreach-and-meta-apis.md): ask the AI-personal-line question (paid LLM, ~₹0.05 a
   creator; default template). Guide the user's Google Cloud setup (Gmail API, `gmail.send` scope, Web OAuth client,
   redirect `/api/outreach/google/callback`, secrets via a new `web/db/gmail_secrets.py` run by the user). Then
   migration 012, `lib/outreach/*`, results-page "Contact these creators" → offer form → preview → send → tracker,
   follow-up cron, opt-out link, fake-Gmail tests, a real test to the user's own second email. One-click Instagram
   "copy + open profile" can ship with it; WhatsApp stays out.
3. Explain the Instagram route when asked: one-click now; bulk from the brand's account via Creator Marketplace
   Messaging API after Business Verification + App Review.

## Topic -> file

| Topic | File |
|---|---|
| Outreach channels, automation options, ruled-out bots, phase plan | docs/outreach-and-meta-apis.md; 003 (S-034) |
| Meta APIs: Business Discovery, Creator Marketplace Discovery/Messaging, per-reel insights | docs/outreach-and-meta-apis.md |
| Check any creator, Audience health rules, two-stage worker, speeds | docs/website.md "Check any creator", "Add a creator"; 003 (S-034) |
| Open to barter | docs/website.md "Creator login"; 003 (S-034) |
| Creator login, Facebook-side screen, testers, "app not active" | docs/website.md "Creator login with Instagram"; 003 (S-033, S-034) |
| Competitors and their features (~30) | docs/outreach-and-meta-apis.md (data sources); 003 (S-033, S-034) |
| Change an answer (rewind) | docs/website.md "Change an answer"; 003 (S-033) |
| Logbook, resume (personal, outside git) | 003 (S-032, S-033); 002 (S-029) |
| Pitch deck + scripts (/pitch, slide cues), milestone scripts, mentor messages | 003 (S-031–S-034); docs/website.md "Where things run" |
| Kindred Score formula, per-brand personalisation | docs/website.md 5b, 5g; 003 (S-032) |
| Viva prep: scrapers, TLS fingerprint, DB choice | 003 (S-032, S-033); docs/data-and-matching.md |
| Scraper internals (requests, traps, DASH, WARP lanes) | instagram-scraper/README.md, docs/instagram-notes.md |
| Fit rules, admin dashboard, Add a creator, design | docs/website.md; 002–003 |
| Own scraper, 848 creators; AI profiles, Kindred Board | instagram-scraper/README.md; docs/ai-profile-spec.md; 002 |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Outreach email: AI personal first line (paid) or template only? Kindred domain later for Google verification?
2. App Review + Business Verification (registered business: Udyam/GST?) — unlocks creator login for all, Marketplace
   Discovery + Messaging (bulk Instagram DMs). When?
3. Kindred's own Instagram professional account for a Business Discovery test?
4. Next features (S-034 list): shortlist + status tracker, Audience health on result cards, "worked with brands like
   yours", similar creators, growth snapshots, commenter check. Verified creators ranked higher? (matching change)
5. Older: stop the old :3000 dev server; /pitch speaker notes public or stripped.

## Ruled out

- Unofficial WhatsApp/Instagram automation on brands' accounts (whatsapp-web.js, Baileys, instagrapi, bots, bulk-DM
  extensions/actors) (S-034); Instagram DM bots, cold WhatsApp API, SMS/calls (S-033); "% fake followers" figures and
  logged-in follower-list scraping (S-021, S-034).
- Budget as a matching filter or stored price, rate cards (S-001; budget text inside an outreach message is allowed,
  S-034); city; buyer age/persona; creators >100K; scraping at search time (S-001, S-025).
- Bio-code creator verification (S-033). Captions/hashtags as AI input (S-024); Apify tags as category (S-030).
- Padding results to 10; "Possible fit"; AI-invented reel ideas (S-030). Admin by password only; secrets in chat.
- Deck: sources, scraper details, proof slides, name/OJT on cover, "What's next" (S-031–S-032). Dark theme.
- Anonymous sessions (S-027); Render backend; fine-tuning; Sonnet for live search; cloud IPs, Tor (S-023).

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
| S-034 | 2026-12-04 → 07 | Creator login live + fixes; testers; research; Check any creator + faster worker; Open to barter; outreach plan | 003 |
