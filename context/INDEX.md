# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-04 (S-033).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it). No "Claude"/"claude.ai" on the pitch or its link (user, 2026-12-02).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the "Add a creator" worker by its daily cap.
> - Never use captions or hashtags as AI input. A creator's category = the AI profile only, never Apify tags.
> - **Results show only real fits**: 10 is a target, not a quota; cards show past reels + collabs, no invented ideas.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20.** Numbers in Apple SF Pro on admin, results and deck.
> - Examples (pitch, demos, test briefs) use realistic brand types, never hyper-niche products (user, 2026-12-02).
> - **Repo is PUBLIC:** no keys, emails, user names, creator usernames (incl. the Instagram Tester handle) or the
>   user's personal details (resume, logbook) in pushed files (journal too). Scan before every push; STOP on a match.
> - **Secrets** (admin password, Meta App Secret) only via scripts the user runs in their own terminal; never in chat.
> - **Deploy** only when asked, and push first: `git archive HEAD` (whole repo, NOT just web/) into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete `.env.local` → `vercel deploy --prod --yes --scope dragon-44d8`.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database"). Last deploy:
commit b76d67e, deployment kindred-irzv5quqz (2026-12-02): brands can **change any answer** in the chat ("Change"
under each answer, "Change your answers" on results; docs/website.md "Change an answer"). origin/main = 800c3f7.
AI spend $0.38 of the $1 total cap on 2026-12-02. Pitch deck at /pitch (unchanged since S-032).

**Creator login with Instagram: built and tested locally, NOT committed, NOT deployed.** The user decided on
2026-12-04 that creators sign in only with Instagram (bio code refused; personal accounts are told to switch to a
free Creator account, because Meta's APIs only serve professional accounts). Meta side, set up by the user step by
step: Meta app "kindred", business portfolio "Kindred Creator Platform" (unverified), Unified login configuration
"Kindred creator login" (system-user token, `instagram_basic` + `instagram_manage_insights`), redirect URL on the
live domain, one Instagram Tester; the login round trip was tested and reached Kindred. Code: migration 009 (already
applied to the database), `web/src/lib/creator/*`, `api/creator/*`, pages `/creators`, `/creator`, `/privacy`,
`/terms`, `/data-deletion`, brand-side verified badge / creator contact / consented Instagram audience / hide paused,
Meta data-deletion + deauthorize callbacks. Settings are in `.env.local` and Vercel production (the user ran
`web/db/meta_secrets.py`; Meta accepted the secret). Tests: `web/db/creator_test.py` 41/41 and e2e 172/172.
Everything is in docs/website.md "Creator login with Instagram". Until Meta App Review + Business Verification,
only app role holders (Instagram Testers) can sign in.

**How the session ended (2026-12-04):** waiting for the user to (a) add the Privacy, Terms and Data deletion URLs in
Meta App settings → Basic, and (b) start Docker Desktop (was on Docker's sign-in screen; told to press Skip). Docker
being down means the "Add a creator" worker cannot scrape: a creator who signs in but is not in the DB would be
rejected "couldn't check". After that the user says "push aur deploy kar".

**Other work this session (outside the repo):** pitch script with slide cues `kindred-design/kindred-presentation.md`;
OJT logbook now 84 pages, 9.3 MB, with the supervisor feedback photo and "GenAI - AI Engineer" (backups in Downloads);
resume (personal file in Downloads, not in git).

**Running on the Mac:** worker (`watch --every 30 --max-usd-day 0.5`), local :3000 (old build), Kindred Board :8791,
demo :8788. Docker/WARP lanes were down at the end.

## Continue from here

1. Confirm the Meta URLs are saved and Docker is running (`docker ps`, WARP lanes); start lanes if needed.
2. On the user's go: public-repo scan (no tester handle, emails, keys) → commit creator login + docs + journal/INDEX →
   push → deploy (`git archive` route) → curl `/creators`, `/privacy`, callback 307s.
3. Guide the user's live test: `/creators` → Continue with Instagram with the tester account → `/creator` shows
   verified, numbers, audience (Meta may need 100+ followers and a day); check `creator_accounts` row and token
   encrypted; then a brand search that shows the creator. Delete nothing of the user's without asking.
4. Then: commit the instagram-scraper README edit (since S-032); later App Review + Business Verification, weekly
   insights cron, outreach phase 1 (needs a domain).

## Topic -> file

| Topic | File |
|---|---|
| Creator login with Instagram (Meta setup, flow, tables, tests, limits) | docs/website.md "Creator login with Instagram"; 003 (S-033) |
| Meta dashboard hurdles (account too new, Unified login only, empty permissions) | 003 (S-033) |
| Change an answer (rewind) | docs/website.md "Change an answer"; 003 (S-033) |
| Competitors, outreach channels, white label, personal-account API end | 003 (S-033) |
| Logbook (pages, photo insert, Day-76 page removed) | 003 (S-032, S-033); 002 (S-029) |
| Pitch deck + scripts (/pitch, slide cues) | 003 (S-031–S-033); docs/website.md "Where things run" |
| Kindred Score formula, per-brand personalisation | docs/website.md 5b, 5g; 003 (S-032) |
| Viva prep: scrapers, TLS fingerprint, DB choice, competitors | 003 (S-032, S-033); docs/data-and-matching.md |
| Scraper internals (requests, traps, DASH, WARP lanes) | instagram-scraper/README.md, docs/instagram-notes.md |
| Supabase labels, legacy drop, scrape_log archive | web/db/migrations/008_table_comments.sql; 003 (S-032) |
| Fit rules, Coming soon card | docs/website.md 5f; 003 (S-031) |
| Admin dashboard | docs/website.md "Admin dashboard"; 002 (S-030) |
| Add a creator; creator side; Vultr; scaling | docs/website.md; docs/product-design.md; 002 (S-028) |
| New look, landing, fonts, palette, logo | docs/website.md "Design"; 002 (S-029) |
| Website flow, sign-in, hosting, tests | docs/website.md; web/README.md; 002 (S-025–S-027) |
| Own scraper, 848 creators; AI profiles, Kindred Board | instagram-scraper/README.md; docs/ai-profile-spec.md; 002 |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Push + deploy creator login (after the Meta URLs and Docker). App Review + Business Verification needs a
   registered business (documents) — when?
2. Outreach: buy a domain for email outreach? WhatsApp (assist/opt-in) despite the S-001 "no WhatsApp flow" refusal?
   Phase 1 (bio email + Instagram DM assist + tracking) go?
3. Verified creators ranked higher or a "verified only" filter? (matching change: ask). City/age filters stay refused;
   Instagram audience is display-only.
4. Older: /pitch speaker notes public or stripped; thin-field collection; delete raw `index_*` tables.

## Ruled out

- Budget fields, WhatsApp flow, creators >100K (S-001); scraping at search time; city; buyer age/persona (S-025).
- Bio-code creator verification ("bio code bahut ganda hai", S-033); Instagram DM bots, cold WhatsApp API, SMS/calls
  for outreach (S-033); rate card / price fields (refused budget features).
- Captions/hashtags as AI input (S-024); Apify index tags as a creator's category (S-030).
- Padding results to reach 10; "Possible fit"; AI-invented reel ideas on cards (S-030).
- Admin with password only; secrets typed into chat (S-030, S-033). GitHub Support cache purge (S-031).
- Deck: sources on slides, scraper details, proof/"what broke" slides; name/OJT on cover; "What's next" (S-031–S-032).
- Adding a "Day 76" logbook page (pages 83–89 removed instead, S-033).
- Splitting Supabase tables into schemas before demo day (S-032). Dark theme; Persimmon main buttons (S-029).
- Anonymous sessions (S-027); Render backend (S-025–S-026); fine-tuning; Sonnet for live search (S-024–S-025).
- Name/bio search, login scraping (S-021); cloud IPs, Tor, >11 WARP exits (S-023).

## Sessions

| # | Date | Summary | File |
|---|---|---|---|
| S-001–S-022 | ≤ 2026-11-24 | Planning (A.txt), context system, Apify pipeline, brand-first matching, Apify audit, index, WARP | 001 |
| S-023–S-024 | 2026-11-24 → 26 | Own scraper repo, 848 creators, metrics; Kindred name, Gemini profiles, Kindred Board | 002 |
| S-025–S-027 | 2026-11-26 → 27 | Website in web/, live on Vercel ($1 cap), Google sign-in, AI summary, cards, stress test | 002 |
| S-028 | 2026-11-27 → 12-01 | Demo video; creator/Meta/Vultr plans; Add a creator live; Oats landing concept | 002 |
| S-029 | 2026-12-01 | Landing ported; app restyled (45/35/20); logo; deployed; pitch deck; OJT logbook | 002 |
| S-030 | 2026-12-01 | Admin dashboard; AI category only; fit-only matching + evidence cards; 50-search test | 002 |
| S-031 | 2026-12-01 | Stricter good fit, music-only rule, Coming soon; history scrub; pitch deck rebuilt | 003 |
| S-032 | 2026-12-01 → 02 | Deck animated + /pitch; pitch scripts; logbook; viva prep; SF Pro results; Supabase cleaned | 003 |
| S-033 | 2026-12-02 → 04 | Change-an-answer live; pitch cues; logbook/resume; research; Meta app; creator login built (not deployed) | 003 |
