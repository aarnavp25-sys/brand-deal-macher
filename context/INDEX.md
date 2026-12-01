# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-01 (S-030).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the "Add a creator" worker by its daily cap.
> - Never use captions or hashtags as AI input. A creator's category = the AI profile only, never Apify tags.
> - **Results show only real fits**: 10 is a target, not a quota; cards show past reels + collabs, no invented ideas.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20** (admin text/numbers in Apple SF Pro).
> - **Repo is PUBLIC:** no keys, emails or creator usernames in pushed files (journal too). Scan before every push.
> - **Deploy** only when asked, and push first: `git archive HEAD` (whole repo, NOT just web/) into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete `.env.local` → `vercel deploy --prod --yes --scope dragon-44d8`.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database"). Last deploy: commit
19cfd5a (2026-12-01), deployment kindred-ivv7t396x, Ready. Repo clean and equal to origin after that push (the S-030
context commit comes after it).

**Admin dashboard `/admin` (S-030, docs/website.md "Admin dashboard"):** two locks: the owner's Google account
(`ADMIN_EMAILS`, both of the user's Gmail accounts; everyone else gets 404) + a password (scrypt hash in
`ADMIN_PASSWORD_HASH`, set only by the user with `python3 web/db/admin_password.py`, min 8 chars; also pushes the vars
to Vercel, then redeploy). 8-hour HMAC cookie, 5-try lockout logged in `admin_login_attempts`. Pages: Overview with real
credits (OpenRouter balance $4.26 of $18.50 on 2026-12-01, site AI vs $1 cap, Add-a-creator AI, video-AI cost, Supabase
size), Users, Searches (full chat), Added creators, Creators (laid out like Kindred Board: cards, filters, sortable
table with photos, drawer, CSV), All tables. Text and numbers in SF Pro.

**Categories (S-030):** only the AI profile's category/secondary is used anywhere (site search, admin, Kindred Board,
DB views `creator_categories` + 18 `cat_<slug>`, migration 006). Apify index tags were wrong for 42% of creators; the
raw index tables stay as a record of where usernames were found. 164 inactive creators have no AI profile, so no category.

**Matching (S-030, docs/website.md 5d–5f):** brand choices are hard rules; when fewer than 25 creators meet them,
`widen()` adds candidates with a related category or any follower count (never language, creator gender or buyers),
each carrying `unmet` ("Outside your choices: …"), and they only fill a list up to 10. Only AI strong/good fits are
shown (code-only ranking: product relevance ≥ 0.2); fewer fits = fewer shown with "Only N fit well right now". Cards
show the reels a creator already made (topic + Instagram link) and brand collabs; no reel idea.

**50-search stress test (S-030):** report = private Claude Doc https://claude.ai/artifact/MRzr1VwXaXmGqcxqZmmHQi.
20 right / 20 partly / 10 wrong; wrong ones are in fields with under 10 creators (finance, exam prep, sports, music,
therapy). Found and fixed + deployed: concurrent searches failed (view `creator_card_stats` 4.6 s vs 8 s timeout →
covering index, ~10 ms; shared pool load), language words as product words, language loosening, uncapped widening.
AI cost $0.16; site AI total $0.34 of $1.

**Unchanged:** Google sign-in, chat, $1 AI cap, "Add a creator" + Mac worker, landing page and app look (S-029), pitch
deck and OJT logbook outside git (S-029). Creator login designed, not built.

**Running on the Mac (2026-12-01):** worker (`watch --every 30 --max-usd-day 0.5`), Docker WARP lanes, local AI-off
production server :3000 (latest build), Kindred Board :8791 (restarted with the scraper venv), demo :8788. A dev
server on :3100 was stopped.

## Continue from here

1. **Approved, not yet built (user, 2026-12-01: "tk tune jo kaha woh kar ... jab results mai kam creators ho toh koi
   cools sa message aaye ki ye get this soons"):**
   a. Stricter "good fit" in `web/src/lib/review.ts`: good needs a product or shopping-world reel, or ≥25% of reels in
      the product's category; a generic scene (gym, kitchen, festival, talking to camera) is not enough.
   b. `web/src/lib/filters.ts`: creators with no speech pass only when the brand picks no language (the chat's live
      count uses the same `passes()`).
   c. A friendly "coming soon" message on the results page when 0 or few creators fit (`components/MatchResults.tsx`,
      `RankedResults.tsx`), in the site's voice and palette.
   Then re-run 8–10 briefs from scratchpad `stress50/` (thin fields: cricket, guitar, UPSC, funeral, pickleball, Tamil
   saree; ~$0.05, AI on, dev server :3100 with `LLM_ENABLED=true LLM_REVIEW=true`), e2e, push, deploy.
2. Thin-field creator collection: NOT now (user). Later: finance, exam prep, sports, pets, instrument teachers,
   plus-size (~$0.013 per creator for the AI profile).
3. Small, not approved yet: list proof reels so the first one makes the case (report recommendation 6).

## Topic -> file

| Topic | File |
|---|---|
| Admin dashboard (locks, password script, pages, credits sources) | docs/website.md "Admin dashboard"; 002 (S-030) |
| AI category only, Apify tags, cat_* views | docs/ai-profile-spec.md; 002 (S-030) |
| Matching: widen, unmet, fit only, evidence cards, stress test fixes | docs/website.md 5d–5f; 002 (S-030) |
| 50-search stress test (briefs, verdicts, causes) | Claude Doc MRzr1VwXaXmGqcxqZmmHQi; 002 (S-030) |
| New look, landing port, fonts, palette, logo | docs/website.md "Design"; 002 (S-029) |
| Pitch decks, OJT logbook | 002 (S-029) |
| Add a creator (flow, rules, worker, board approve) | docs/website.md; 002 (S-028) |
| Creator side design, Meta API facts | docs/product-design.md "Creator side"; 002 (S-028) |
| Vultr, storage, scaling plan, code limits | 002 (S-028); docs/website.md "Known matching limits" |
| Website flow, sign-in, hosting, 20-brand stress test | docs/website.md; web/README.md; 002 (S-025–S-027) |
| Own scraper, lanes, WARP, 848 creators, metrics | instagram-scraper/README.md, docs/; 002 (S-023) |
| AI creator profiles, Kindred Board | docs/ai-profile-spec.md; 002 (S-024) |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Logbook: are the 4 holidays right, and is the research-phase wording what the user did? (S-029)
2. Favicon K mark; restyle Kindred Board/admin server 8787? Creator login: Meta dev mode or bio code?
3. Vultr credits/backup; thin-field creator collection budget (deferred by the user).
4. Delete the raw Apify index tables? (kept; irreversible, paid data)
5. Approve/Reject buttons for "review" handles in the website admin (now only on Kindred Board).

## Ruled out

- Budget fields, WhatsApp, creators >100K (S-001); scraping at search time; city; buyer age/persona (S-025).
- Captions/hashtags as AI input (S-024); Apify index tags as a creator's category (S-030).
- Padding results to reach 10; "Possible fit"/"More creators to consider"; AI-invented reel ideas on cards (S-030).
- Loosening language, creator gender or buyers in the wider search (S-030).
- Admin with password only (no Google lock); the password typed into chat (S-030).
- Anonymous sessions, name asked in chat, pre-ticked categories (S-027); Render backend, `iad1` (S-025–S-026).
- Dark theme; Persimmon as main button colour; K mark in header/chat/nav (S-029); Slides-type pitch deck (S-029).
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
