# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read it every session. Read the
numbered files only when the topic map points to them, or when the user asks for full history.

Last rewritten: 2026-12-01 (S-029).

> **Rules:**
> - Auto-compact is OFF; run `/context-write` at ~70–80% context.
> - Never credit Claude in git (hooks block it).
> - Build or install nothing without the user's go. Ask before changing matching.
> - Paid LLM only with the user's yes. Live searches are covered by the $1 cap, the "Add a creator" worker by its daily cap.
> - Never use captions or hashtags.
> - **Every Kindred screen: Oats 45 / Espresso 35 / Persimmon 20.** Espresso must be visible; Persimmon only small accents.
> - **Repo is PUBLIC:** no keys and no creator usernames in pushed files (journal too). Scan before every push.
> - **Deploy** only when asked, and push first: `git archive HEAD` into the scratchpad →
>   `vercel link --yes --project kindred --scope dragon-44d8` → delete the `.env.local` it writes →
>   `vercel deploy --prod --yes --scope dragon-44d8`.
> - Two repos: this one + `~/Documents/ojt/instagram-scraper/` (PRIVATE). Network git needs
>   `-c credential.helper= -c credential.helper='!gh auth git-credential'`.

## Where things stand

**Live site:** https://kindred-eta-black.vercel.app (Vercel `kindred`, sin1; Supabase "database" rhaqbnvmyjcwgeosltaf).
Last deploy: commit b4470f9 (2026-12-01), deployment kindred-izv9wuve2, Ready. Both repos are clean and equal to origin.

**New look (S-029, docs/website.md "Design"):** the home page is now the immersive landing (`web/src/components/
Landing.tsx` + generated `landing-markup.ts`, `app/landing.css` scoped under `.kl`, `landing-runtime.js`; GSAP 3.12.5 +
Lenis 1.1.13 from npm). Glitch intro with `[ ENTER ]`, four-line stencil hero with a sample creator card and handwritten
arrows, a story strip ("…So we built Kindred."), pain lines struck out above a pinned 3-panel How it works, a
creator-types section with breathing word gaps, numbers that count up (848 / 8,016 / 662 / 685, hard-coded), For
creators, a Persimmon Start block. Signed-in app: Oats ground, Espresso header band and main buttons, Persimmon only on
"New search" and the dashboard hero button; fonts Stardos Stencil / JetBrains Mono / Instrument Serif / Reenie Beanie /
Archivo via next/font; light only. The user asked for no K mark anywhere visible; only the favicon still has it.
e2e: 142 checks pass (AI off).

**Unchanged since S-028:** Google sign-in, chat, AI-reviewed results ($1 AI cap), "Add a creator" (`/add-creator`, Mac
worker `worker/creator_worker.py`). Creator login is designed, not built.

**Outside git (`~/Documents/ojt/kindred-design/`):** the landing concept (artifact 3nGw43QGqFp1tJpAeBtnbC, v29), logo
sheet (artifact BJu6S3U2o66fMHRMPJrYXR), Gamma prompt `gamma-prompt-7-slides.md`, and the interactive pitch
`kindred-pitch.html` (artifact Rkm1s5SHLZbWarR8KZLVsq, ←/→ navigation, drawn diagrams, counting numbers). The pitch has
placeholders the user must fill: name, college, market size + source, price, target, funding amount, contact.
Demo video: `~/Documents/ojt/kindred-video/out/Kindred-Demo-Video.mp4`.

**OJT logbook (outside git):** `~/Downloads/OJT Logbook - filled.pdf`, 76 day pages (2026-09-01 → 2026-12-02, Mon–Sat,
holidays 2 Oct, 20 Oct, 9 and 10 Nov), built by `scratchpad/logbook/fill.py` + `entries.py` (scratchpad; may be wiped).
16 Nov onward comes from this journal; 1 Sep–15 Nov from the user's summary. The 2 Dec entry was written a day ahead.

**Running on the Mac (2026-12-01):** the worker (`watch --every 30 --max-usd-day 0.5`), Docker WARP lanes, a local
AI-off production server on :3000 (latest build), Kindred Board :8791, plus `render/server.py` and `demo/server.py`.

## Continue from here

1. Wait for the user. Likely asks: pitch placeholders and tweaks (`kindred-pitch.html`, republish to the same artifact);
   logbook edits (holidays, research wording, 2 Dec) by editing `entries.py` and rerunning `fill.py` with
   `scratchpad/pdfenv/bin/python` (if the scratchpad was wiped, rebuild from the S-029 entry).
2. Any new screen or change: keep the 45/35/20 ratio and no K mark (except favicon).
3. Discuss creator login before building it.
4. When asked: Vultr expiry/backup, `.m4a` cleanup, the 5,000-creator limits, update the hard-coded landing numbers.
5. The S-027 on-hold list (red "Nobody fits" line, merged filter screen, results header, stricter AI, empty niches).

## Topic -> file

| Topic | File |
|---|---|
| New look, landing port, fonts, palette, logo | docs/website.md "Design"; 002 (S-029) |
| Landing concept history (palettes, intro, effects, copy rules) | 002 (S-028, S-029); artifact 3nGw43QGqFp1tJpAeBtnbC |
| Pitch (Gamma prompt, Slides deck, interactive deck), OJT logbook | 002 (S-029) |
| Add a creator (flow, rules, worker, board approve, privacy) | docs/website.md; 002 (S-028) |
| Creator side design, Meta API facts | docs/product-design.md "Creator side"; 002 (S-028) |
| Vultr, storage numbers, scaling plan, code limits | 002 (S-028); docs/website.md "Known matching limits" |
| Demo video (Remotion, voice sync, Chrome fix) | 002 (S-028); kindred-video/SCRIPT.md |
| Website flow, cards, sign-in, hosting | docs/website.md; web/README.md; 002 (S-025–S-027) |
| Matching limits, 20-brand stress test | docs/website.md; artifact Mav7LbwJsy26j7GhNHXsb4; 002 (S-027) |
| Own scraper, lanes, WARP, 848 creators, metrics | instagram-scraper/README.md, docs/; 002 (S-023) |
| AI creator profiles, Kindred Board | docs/ai-profile-spec.md; 002 (S-024) |
| Product idea, refused budget/WhatsApp; old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name, URLs | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Logbook: are the 4 holidays right, and is the research-phase wording what the user did?
2. Favicon: keep the K mark or replace it? Restyle Kindred Board/admin too?
3. Creator login: Meta dev-mode login with testers first, or the bio code?
4. Vultr: when do the credits expire? Backup first, then the worker VPS?
5. The S-027 on-hold list; contact paywall; $1 AI cap; music-only creators; the old Render API.

## Ruled out

- Budget fields, WhatsApp, creators >100K (S-001); scraping at search time; city; buyer age/persona (S-025).
- Captions/hashtags as AI input (S-024).
- Anonymous sessions, the name asked in chat, pre-ticked categories, more than one re-explain (S-027).
- Render backend, split hosting (S-025); region `iad1` (S-026); moving the site to Vultr (S-028).
- In "Add a creator": under 5K followers, or not India-based (S-028).
- Spruce, Ultramarine, Oxblood and Ink/Lilac/Cherry palettes; slot-machine intro; home-kitchen example (S-028).
- Dark theme; Persimmon as the main button colour; the K mark in header, chat and landing nav (S-029).
- "Small brands" wording, "ready campaign idea", "we watch reels" in the hero, real creator names on the hero (S-029).
- The Slides-type pitch deck (static, looked like the website) (S-029).
- Fine-tuning; Sonnet for live search; Haiku for video; fewer than 12 reels (S-024–S-025).
- Name/bio search, collab snowball, login scraping (S-021); cloud IPs for Instagram pages, Tor, >11 WARP exits (S-023).

## Sessions

| # | Date | Summary | File |
|---|---|---|---|
| S-001–S-022 | ≤ 2026-11-24 | Planning (A.txt), context system, Apify pipeline, brand-first matching, Apify audit, index, WARP | 001 |
| S-023–S-024 | 2026-11-24 → 26 | Own scraper repo, 848 creators, metrics; Kindred name, Gemini profiles, Kindred Board | 002 |
| S-025–S-027 | 2026-11-26 → 27 | Website in web/, live on Vercel ($1 cap), Google sign-in, AI summary, cards, stress test | 002 |
| S-028 | 2026-11-27 → 12-01 | Demo video + voice; Gamma prompt; creator/Meta/Vultr/scale plans; Add a creator live; Oats landing concept | 002 |
| S-029 | 2026-12-01 | Landing finished and ported as home page; app restyled (45/35/20); logo; deployed; pitch deck; OJT logbook | 002 |
