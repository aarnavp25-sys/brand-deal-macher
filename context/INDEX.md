# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-01 (S-031).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the "Add a creator" worker by its daily cap.
> - Never use captions or hashtags as AI input. A creator's category = the AI profile only, never Apify tags.
> - **Results show only real fits**: 10 is a target, not a quota; cards show past reels + collabs, no invented ideas.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20** (admin text/numbers in Apple SF Pro).
> - **Repo is PUBLIC:** no keys, emails or creator usernames in pushed files (journal too). Scan before every push,
>   and make the push command STOP on a match (S-030 pushed a handle; history had to be rewritten in S-031).
> - **Deploy** only when asked, and push first: `git archive HEAD` (whole repo, NOT just web/) into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete `.env.local` → `vercel deploy --prod --yes --scope dragon-44d8`.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database"). Last deploy: commit
3bfa2f8 (2026-12-01), deployment kindred-dnpt4ftyh, Ready. Repo clean and equal to origin. History after 19cfd5a was
rewritten on 2026-12-01 (user's go) to drop a creator handle; old hashes a164797/125ee1c/a025f77 no longer exist.

**Admin dashboard `/admin` (S-030, docs/website.md "Admin dashboard"):** owner's Google account (`ADMIN_EMAILS`, both
of the user's Gmail accounts) + password (hash only, set by the user with `python3 web/db/admin_password.py`);
everyone else 404. Overview with real credits, Users, Searches, Added creators, Creators (Kindred Board layout), All
tables. SF Pro type.

**Matching (S-030/S-031, docs/website.md 5d–5f):** category = AI profile only (DB views `creator_categories` +
18 `cat_<slug>`). Brand choices are hard rules; with fewer than 25 matches the wider search adds related-category or
any-follower creators (never language, creator gender or buyers), each with "Outside your choices", only up to 10
total. Only AI strong/good fits show; "good" now needs evidence (a product or shopping-world reel, or ≥25% of reels in
the product's category). Music-only creators show only when no language is picked. Fewer than 5 fits → "Coming soon"
card. Cards show the reels a creator already made (links) and brand collabs. Stress test of 50 searches (Claude Doc
MRzr1VwXaXmGqcxqZmmHQi): 20 right / 20 partly / 10 wrong before these last fixes; the outage it found (view
`creator_card_stats` 4.6 s vs 8 s timeout) is fixed with an index + shared pool load. Site AI spent ~$0.37 of the $1
cap; OpenRouter balance $4.06 (2026-12-01).

**Pitch deck (S-031):** `~/Documents/ojt/kindred-design/kindred-pitch.html` → artifact Rkm1s5SHLZbWarR8KZLVsq (private,
outside git). 9 slides: cover · India is starting up (1,97,692 DPIIT startups, ~130/day, solo founders since AI,
working professional + a startup / student + a project) · the founder's wall (no way to promote, no budget, finding
the right creator) · India is creating (41 lakh creators, 8 in 10 growing, 85% zero campaigns) · no bridge · so we
built Kindred · we built our own scraper (no details) · clickable architecture (click a box → its whole flow) ·
what's next. No sources on slides (kept in journal 003). Speaker notes on N; script `kindred-speech.md` (~6 min,
English). Backups v1 (S-029 deck) and v2 (10-slide story).

**Unchanged:** Google sign-in, chat, "Add a creator" + Mac worker, landing and app look, OJT logbook (S-029). Creator
login designed, not built.

**Running on the Mac (2026-12-01):** worker (`watch --every 30 --max-usd-day 0.5`), Docker WARP lanes, local AI-off
production server :3000 (latest build), Kindred Board :8791 (scraper venv), demo :8788.

## Continue from here

1. Wait for the user. Likely: pitch tweaks (fill [Your name], [College / OJT]; a Hinglish speech if asked). Edit the
   deck with Edit + publish to the same file path; regenerate `kindred-speech.md` from the `<template class="say">`
   blocks; screenshots with `scratchpad/deckshots/deck.mjs` (may be wiped; it is a small CDP script).
2. Not approved yet: proof reels ordered so the first one makes the case; thin-field creator collection (deferred).
3. When asked: Vultr, `.m4a` cleanup, 5,000-creator limits, landing numbers, creator login design.

## Topic -> file

| Topic | File |
|---|---|
| Pitch deck (story, slides, architecture, stats + sources, speech) | 003 (S-031); artifact Rkm1s5SHLZbWarR8KZLVsq |
| Fit rules: evidence for "good", music-only, Coming soon card | docs/website.md 5f; 003 (S-031) |
| Git history rewrite (creator handle) | 003 (S-031) |
| Admin dashboard (locks, password script, pages, credits) | docs/website.md "Admin dashboard"; 002 (S-030) |
| AI category only, Apify tags, cat_* views | docs/ai-profile-spec.md; 002 (S-030) |
| Matching: widen, unmet, fit only, evidence cards, stress test | docs/website.md 5d–5f; 002 (S-030); Claude Doc MRzr1VwXaXmGqcxqZmmHQi |
| New look, landing, fonts, palette, logo; OJT logbook | docs/website.md "Design"; 002 (S-029) |
| Add a creator; creator side; Meta API; Vultr; scaling | docs/website.md; docs/product-design.md; 002 (S-028) |
| Website flow, sign-in, hosting, 20-brand test | docs/website.md; web/README.md; 002 (S-025–S-027) |
| Own scraper, 848 creators, metrics; AI profiles, Kindred Board | instagram-scraper/README.md; docs/ai-profile-spec.md; 002 (S-023–S-024) |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Pitch: name and college; Hinglish speech? Share the deck link (Share menu)?
2. Thin-field creator collection: when, and budget (~$0.013 per creator profile).
3. Logbook holidays and research wording (S-029); favicon K mark; creator login (Meta dev mode or bio code).
4. Delete the raw Apify index tables? (kept; irreversible, paid data). Approve/Reject for "review" handles in the
   website admin?

## Ruled out

- Budget fields, WhatsApp, creators >100K (S-001); scraping at search time; city; buyer age/persona (S-025).
- Captions/hashtags as AI input (S-024); Apify index tags as a creator's category (S-030).
- Padding results to reach 10; "Possible fit"; AI-invented reel ideas on cards; loosening language, creator gender
  or buyers in the wider search (S-030).
- Admin with password only; the password typed into chat (S-030). GitHub Support cache purge for the scrubbed handle (S-031).
- Deck: sources on slides, scraper details, test-search/proof and "what broke" slides, the "1 founder → 8 brands"
  and "working professional + AI tools = startup" diagrams (S-031); the Slides-type deck (S-029).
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
