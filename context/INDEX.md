# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-01 (S-028).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the "Add a creator" worker by its daily cap.
> - Never use captions or hashtags.
> - **Repo is PUBLIC:** no keys and no creator usernames in pushed files (journal too). Scan before every push.
> - **Deploy** only when asked, and push first: `git archive HEAD` into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete the `.env.local` it writes →
>   `vercel deploy --prod --yes --scope dragon-44d8`.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database" rhaqbnvmyjcwgeosltaf).
Last deploy: commit 914bde2 (2026-11-30), verified. The brand flow is unchanged since S-027: Google sign-in, name
pop-up, dashboard, chat with AI summary, filters, AI-reviewed results with a $1 AI cap. e2e: 142 checks (AI off).

**"Add a creator"** (S-028; docs/website.md "Add a creator") is live on `/add-creator`. Anyone signed in adds a handle,
5 a day. `worker/creator_worker.py` on the Mac scrapes it (`--min-followers 5000`) and runs metrics and the Gemini
profile (~$0.015). It lists the creator only if they are a real creator, public, 5K–100K followers, active in 45 days
and `in_india = yes`. `unclear` goes to review (Approve/Reject on Kindred Board :8791). The user's live test on
2026-11-30: 3 listed, 1 rejected, then one listed creator removed by hand (backed up, `not_creator`).

**Running on the Mac on 2026-12-01:**
- the worker (`watch --every 30 --max-usd-day 0.5 --lanes warp1..warp10`)
- Docker Desktop: the WARP containers plus other projects' containers
- a local AI-off server on :3000
- the board on :8791

**Creator login / claim profile** (docs/product-design.md "Creator side") is designed but NOT built; the user wants to
discuss it first. Plan: Meta Instagram Login (App Review needed), with a bio-code fallback.

**Demo video done:** `~/Documents/ojt/kindred-video/out/Kindred-Demo-Video.mp4` (2:25, 33.5 MB, Remotion + the user's
ElevenLabs voice; also in `~/Downloads`). The scripts are in the same folder. The PPT is being made by the user in
Gamma from the S-028 prompt.

**Landing redesign (concept only, real site untouched):** `~/Documents/ojt/kindred-design/landing-immersive.html`,
artifact https://claude.ai/artifact/3nGw43QGqFp1tJpAeBtnbC.
- Palette: **Oats 45 / Espresso 35 / Persimmon 20** (final).
- Intro: "KINDRED" glitch-decodes like the user's reference recording, then `[ ENTER _ ]`.
- Cursor trail plus GSAP + Lenis scroll effects.
- The last Enter tweak (oats; brackets turn persimmon on hover/click) is saved locally but **unpublished**: the artifact
  publish timed out 3 times. v6 is live.

**Planned, not built** (S-028; the code limits are in docs/website.md):
- Vultr $350: keep Vercel; use Vultr for an Object Storage backup of the 20 GB media, a worker VPS and embeddings. Check
  the credit expiry first.
- Storage: the Mac has only 43 GB free; the DB is 108/500 MB. Plan: drop the duplicate `.m4a`, archive videos after
  processing, move raw JSON out of Postgres.
- Scaling: matching and card stats hit `.limit(5000)`.

## Continue from here

1. Wait for the user. If asked, publish `landing-immersive.html` as v7. Port it to the real site (and re-colour the app
   to Oats) only with their OK.
2. Discuss creator login before building it.
3. Offered and not answered: a design audit of the concept.
4. When asked: the Vultr expiry check and backup, `.m4a` cleanup, the 5,000-creator limits.
5. The S-027 on-hold list:
   - red "Nobody fits" line
   - merged filter screen
   - results header line
   - stricter AI / niche bonus
   - collection round for empty niches

## Topic -> file

| Topic | File |
|---|---|
| Add a creator (flow, rules, worker, board approve, privacy) | docs/website.md; 002 (S-028) |
| Creator side design, Meta API facts | docs/product-design.md "Creator side"; 002 (S-028) |
| Vultr, storage numbers, scaling plan, code limits | 002 (S-028); docs/website.md "Known matching limits" |
| Demo video (Remotion, voice sync, Chrome fix) | 002 (S-028); kindred-video/SCRIPT.md |
| Landing concepts (palettes, intro, effects) | 002 (S-028); artifacts Qq7PtQYgiuo4V5RkSNGpJj, 3nGw43QGqFp1tJpAeBtnbC |
| Website flow, cards, sign-in, hosting | docs/website.md; web/README.md; 002 (S-025–S-027) |
| Matching limits, 20-brand stress test | docs/website.md; artifact Mav7LbwJsy26j7GhNHXsb4; 002 (S-027) |
| Own scraper, lanes, WARP, 848 creators, metrics | instagram-scraper/README.md, docs/; 002 (S-023) |
| AI creator profiles, Kindred Board | docs/ai-profile-spec.md; 002 (S-024) |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Port the landing concept to the real site and re-colour the app to Oats? (a design audit was offered)
2. Creator login: Meta dev-mode login with testers first, or the bio code? Analytics by brand category (recommended)?
3. Vultr: when do the credits expire? Backup first, then the worker VPS?
4. Video retention at scale: keep the latest 12 in warm storage (recommended), or delete after the AI?
5. The S-027 on-hold list; contact paywall; $1 AI cap; music-only creators; the old Render API.

## Ruled out

- Budget fields, WhatsApp, creators >100K (S-001); scraping at search time; city; buyer age/persona (S-025).
- Captions/hashtags as AI input (S-024).
- Anonymous sessions, the name asked in chat, pre-ticked categories, more than one re-explain (S-027).
- Render backend, split hosting (S-025); region `iad1` (S-026); moving the site to Vultr (S-028).
- In "Add a creator": under 5K followers, or not India-based (S-028).
- The home-kitchen example in the video (S-028).
- Spruce, Ultramarine, Oxblood and Ink/Lilac/Cherry palettes, and the slot-machine intro (S-028).
- Fine-tuning; Sonnet for live search; Haiku for video; fewer than 12 reels (S-024–S-025).
- Name/bio search, collab snowball, login scraping (S-021); cloud IPs for Instagram pages, Tor, >11 WARP exits (S-023).

## Sessions

| # | Date | Summary | File |
|---|---|---|---|
| S-001–S-022 | ≤ 2026-11-24 | Planning (A.txt), context system, Apify pipeline, brand-first matching, Apify audit, index, WARP | 001 |
| S-023–S-024 | 2026-11-24 → 26 | Own scraper repo, 848 creators, metrics; Kindred name, Gemini profiles, Kindred Board | 002 |
| S-025–S-027 | 2026-11-26 → 27 | Website in web/, live on Vercel ($1 cap), Google sign-in, AI summary, cards, stress test | 002 |
| S-028 | 2026-11-27 → 12-01 | Demo video + voice; Gamma prompt; creator/Meta/Vultr/scale plans; Add a creator live; Oats landing concept | 002 |
