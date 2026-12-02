# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-02 (S-032).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it). No "Claude"/"claude.ai" on the pitch or its link (user, 2026-12-02).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the "Add a creator" worker by its daily cap.
> - Never use captions or hashtags as AI input. A creator's category = the AI profile only, never Apify tags.
> - **Results show only real fits**: 10 is a target, not a quota; cards show past reels + collabs, no invented ideas.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20.** Numbers in Apple SF Pro on admin, results and deck.
> - Examples (pitch, demos, test briefs) use realistic brand types (a clothing brand, a skincare brand), never
>   hyper-niche products like "handmade oxidised jhumkas" (user, 2026-12-02).
> - **Repo is PUBLIC:** no keys, emails, user names, creator usernames or the user's personal details in pushed files
>   (journal too). Scan before every push and make the command STOP on a match.
> - **Deploy** only when asked, and push first: `git archive HEAD` (whole repo, NOT just web/) into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete `.env.local` → `vercel deploy --prod --yes --scope dragon-44d8`.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database"). Last deploy: commit
7cd379f (2026-12-02), deployment kindred-pltfy6vtv, Ready. origin/main = 608111f (migration 008, no deploy needed).
Results-page numbers are SF Pro (`.num-apple`). The pitch deck is public at **/pitch** (`web/public/pitch.html`, own
CSP that allows Google Fonts; docs/website.md "Where things run"). Uncommitted at the end of S-032: this INDEX, journal
003 (S-032 entry) and docs/website.md (5g score formula, /pitch, Supabase notes); instagram-scraper README (legacy lines).

**Pitch deck:** source `~/Documents/ojt/kindred-design/kindred-pitch.html` → artifact Rkm1s5SHLZbWarR8KZLVsq (private,
v17) and a Claude-free copy at /pitch and `~/Downloads/Kindred-pitch.html` (+ static `Kindred-pitch.pdf`). 9 slides:
1 cover (Persimmon "Kindred" letter reveal, Oats tagline, illustrative product card stack: clothing-brand message +
three creator cards with score and proof reels) · 2 India is starting up · 3 founder's wall (bricks drop, hover/click
focus) · 4 India is creating (count-up stats, waffle dots arrive then 15 light up, rows highlight parts) · 5 no bridge
· 6 "So we built Kindred." · 7 own scraper · 8 clickable architecture · 9 centered "Every niche. One search." /
Kindred / Thank you. All numbers SF Pro. Speaker notes (N) carry the Riya story; `kindred-speech.md` has the script,
11 Q&A answers and delivery tips; `kindred-presentation.md` is a 614-word hook-first read-aloud pitch. The submission
links given to the user: /pitch, the site, the GitHub repo (the scraper repo is private and was left out).

**Matching (unchanged since S-031):** AI on, $1 cap; the live Kindred Score formula is written up in docs/website.md
5g. Its largest input is the AI verdict (code-checked), so "the AI does not decide the score" (slide 8 note) is too
strong; the precise line is in 5g.

**Supabase "database":** every public table/view has a [Scraper]/[AI]/[Website]/[Index]/[View] description
(migration 008). Schema `legacy` dropped and `scrape_log` trimmed to rows from 2026-11-26 on (327), both archived in
`instagram-scraper/state/backups/2026-12-02_supabase_cleanup/`. 851 profiles (848 + 3 added), 15,799 reels, DB 108 MB.
Storage: one private bucket `creator-photos` (664 jpgs). The old main project (3,229 creators) no longer exists, so the
old Render API is dead.

**OJT logbook:** `~/Downloads/OJT Logbook - filled.pdf` now has page-3 learner details and is 8.8 MB (Illustrator
private data stripped; render-identical). Backups beside it.

**Running on the Mac (2026-12-02):** worker (`watch --every 30 --max-usd-day 0.5`), Docker WARP lanes, local AI-off
production server :3000 (OLD build, before 0a4f098), Kindred Board :8791, demo :8788.

## Continue from here

1. Commit and push the S-032 context + docs/website.md (scan first); commit the instagram-scraper README edit in that repo.
2. Pending user answers: strip speaker notes from the public /pitch copy? Replace the Riya jhumkas story in the notes
   and speech with a clothing-brand story? Apply the precise score wording on slide 8? MP4 export of the deck?
3. After any deck edit: republish the artifact, copy to `web/public/pitch.html` without the `claude:viewport-fit-sides`
   meta, refresh `~/Downloads/Kindred-pitch.*` if wanted, commit, push, deploy. Screenshots: CDP scripts in
   `/private/tmp/.../78043857-.../scratchpad/deckshots/` (`deck.mjs`; may be wiped).
4. Later, when asked: proof-reel ordering, thin-field creators, creator login, Vultr, rebuild local :3000.

## Topic -> file

| Topic | File |
|---|---|
| Pitch deck: cover reveal, slide 3/4 animation, closing, /pitch, PDF, scripts | 003 (S-032); docs/website.md "Where things run" |
| Pitch deck story, architecture, stats + sources (first build) | 003 (S-031) |
| Kindred Score formula (AI on / code-only), per-brand personalisation | docs/website.md 5b, 5g; 003 (S-032) |
| Viva prep: competitors, Apify search audit, social_developer, GitHub scrapers, DB choice | 003 (S-032); docs/data-and-matching.md "Apify actors", "Discovery alternatives" |
| Scraper internals (requests, traps, DASH, WARP lanes) | instagram-scraper/README.md, docs/instagram-notes.md |
| Supabase labels, legacy drop, scrape_log archive | web/db/migrations/008_table_comments.sql; docs/website.md; 003 (S-032) |
| OJT logbook (entries; learner page; size fix) | 002 (S-029); 003 (S-032) |
| Fit rules: evidence for "good", music-only, Coming soon card | docs/website.md 5f; 003 (S-031) |
| Git history rewrite (creator handle) | 003 (S-031) |
| Admin dashboard (locks, password script, pages, credits) | docs/website.md "Admin dashboard"; 002 (S-030) |
| AI category only, Apify tags, cat_* views | docs/ai-profile-spec.md; 002 (S-030) |
| Matching: widen, unmet, fit only, evidence cards, stress test | docs/website.md 5d–5f; 002 (S-030); Claude Doc MRzr1VwXaXmGqcxqZmmHQi |
| New look, landing, fonts, palette, logo | docs/website.md "Design"; 002 (S-029) |
| Add a creator; creator side; Meta API; Vultr; scaling | docs/website.md; docs/product-design.md; 002 (S-028) |
| Website flow, sign-in, hosting, 20-brand test | docs/website.md; web/README.md; 002 (S-025–S-027) |
| Own scraper, 848 creators, metrics; AI profiles, Kindred Board | instagram-scraper/README.md; docs/ai-profile-spec.md; 002 (S-023–S-024) |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. /pitch speaker notes public or stripped; Riya jhumkas → clothing-brand story in notes/speech; slide-8 score wording; MP4.
2. Thin-field creator collection: when, and budget (~$0.013 per creator profile).
3. Logbook holidays and research wording (S-029); favicon K mark; creator login (Meta dev mode or bio code).
4. Delete the raw Apify index tables in `public` (`index_*`)? (kept; paid data). Approve/Reject for "review" handles.

## Ruled out

- Budget fields, WhatsApp, creators >100K (S-001); scraping at search time; city; buyer age/persona (S-025).
- Captions/hashtags as AI input (S-024); Apify index tags as a creator's category (S-030).
- Padding results to reach 10; "Possible fit"; AI-invented reel ideas on cards; loosening language, creator gender
  or buyers in the wider search (S-030).
- Admin with password only; the password typed into chat (S-030). GitHub Support cache purge for the scrubbed handle (S-031).
- Deck: sources on slides, scraper details, proof/"what broke" slides, AI-tools equation (S-031); name/OJT on the cover,
  the "YOUR BRAND" network, "What's next" on the closing slide, a claude.ai link for submission (S-032).
- Pitch scripts in school-style sections or Q&A form; hyper-niche example brands (S-032).
- Splitting Supabase tables into schemas before demo day (code in 5 places would change) (S-032).
- Dark theme; Persimmon as main button colour; K mark in header/chat/nav (S-029).
- Anonymous sessions, name asked in chat, pre-ticked categories (S-027); Render backend, `iad1` (S-025–S-026).
- Fine-tuning; Sonnet for live search; Haiku for video; fewer than 12 reels (S-024–S-025).
- Name/bio search, collab snowball, login scraping (S-021); cloud IPs, Tor, >11 WARP exits (S-023).

## Sessions

| # | Date | Summary | File |
|---|---|---|---|
| S-001–S-022 | ≤ 2026-11-24 | Planning (A.txt), context system, Apify pipeline, brand-first matching, Apify audit, index, WARP | 001 |
| S-023–S-024 | 2026-11-24 → 26 | Own scraper repo, 848 creators, metrics; Kindred name, Gemini profiles, Kindred Board | 002 |
| S-025–S-027 | 2026-11-26 → 27 | Website in web/, live on Vercel ($1 cap), Google sign-in, AI summary, cards, stress test | 002 |
| S-028 | 2026-11-27 → 12-01 | Demo video; Gamma prompt; creator/Meta/Vultr plans; Add a creator live; Oats landing concept | 002 |
| S-029 | 2026-12-01 | Landing ported as home page; app restyled (45/35/20); logo; deployed; pitch deck; OJT logbook | 002 |
| S-030 | 2026-12-01 | Admin dashboard; AI category only; fit-only matching + evidence cards; 50-search test, outage fixed | 002 |
| S-031 | 2026-12-01 | Stricter good fit, music-only rule, Coming soon; history scrub; pitch deck rebuilt (9 slides, architecture) | 003 |
| S-032 | 2026-12-01 → 02 | Deck reworked + animated + /pitch; pitch scripts; logbook details + 8.8 MB; viva prep; SF Pro results; Supabase labelled/cleaned | 003 |
