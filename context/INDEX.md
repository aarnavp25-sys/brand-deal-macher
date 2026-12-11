# Context INDEX

The only file in `context/` that gets edited; every `/context-write` rewrites it. Read numbered files only when the
topic map points to them or the user asks for full history.

Last rewritten: 2026-12-12 (S-040).

> **Rules:**
> - Auto-compact OFF; `/context-write` at ~70–80%. Never credit Claude in git. Build exactly the step asked, nothing
>   extra (memory `do-only-what-asked`); install nothing and pay for nothing without the user's go.
> - **Repo is PUBLIC:** no keys, emails, names, handles in pushed files. **Payments (₹99 unlock) unfinished:** never
>   commit or deploy it. Show UI locally first (`web/db/test_login.py N http://localhost:3101`).
> - **Deploy:** commit + push, then `deploy/vultr/build-and-ship.sh ssh kindred` and Vercel (`git archive HEAD web` →
>   scratchpad → `vercel link --yes --project kindred --scope dragon-44d8` → drop `.env.local` → `vercel deploy --prod`).
> - **Design (since 2026-12-12, whole product):** Ash #E1D9D1 / Umber #332F22 / Gold #C99A6E (Bronze #85592F as text);
>   Bodoni Moda + Instrument Sans; gate screen Noto Serif Display cond. + Bellefair + Manrope; wordmark only, no logo.

## Where things stand

Live (Vultr trykindred.duckdns.org and Vercel kindred-eta-black.vercel.app) is still commit `44899cb` with the old
look. Everything since is local and uncommitted on :3101. The home is now a 3D gate in front of the thread world:
`web/src/components/gate/` (`scene.ts` WebGL, `GateIntro.tsx`, `gate.css`) loads the user's Rodin model
`web/public/gate/model.glb` (79 MB, gitignored), recoloured by shader to the palette, trees and hazy sky from
`/symphony/sky.jpg`, text laid out like The Symphony of Vines' first screen, sun rays, letters arriving, doors that
try to open on hover, a button nudge, background-only parallax. Only "Enter experience" goes on: doors open onto a
bright light, the camera walks in, the light becomes the thread world's mist and the hero rises
(`components/landing/LandingPage.tsx`, `motion.ts`). The thread page has a new dark "Why Kindred" hero, reach-out on
email / WhatsApp / Instagram DM (WhatsApp and Instagram not built yet, shown as ready by the user's choice) and an
Umber full-screen footer.

The whole app then moved to the same system through the tokens in `app/globals.css` (names like `--espresso` and
`--accent` kept), plus a few hard-coded colours, the dashboard list (finished first, unfinished folded) and phone
overflow fixes. A headless audit at 1440 and 390 px covered dashboard, chat, results, unlock modal, menus, check,
add-creator, login, For creators, legal, opt-out and 404. Not seen: signed-in `/creator`, `/admin`, outreach contact
page. Campaigns, notifications, settings, sign-up and passwords do not exist in the product and were not faked.

The S-039 side-work (2D/2.5D/3D cut-out gates in `~/Documents/ojt/kindred-design/gate-model/`) is superseded by the
Rodin model; the step-by-step preview is `kindred-design/gate-3d/scene.html`. Dev server on :3101 was started by the
assistant with `WATCHPACK_POLLING=true` (without it, edits made by scripts were not picked up).

## Continue from here

1. Let the user review the redesigned app on :3101 (incl. `/creator` with their Instagram, `/admin`, a contact page).
2. Before any deploy: compress `model.glb` to ~3–5 MB (ask before gltfpack/Blender), decide WhatsApp/Instagram copy,
   then commit in safe hunks (never payments: `api/payments`, `lib/payments.ts`, `016_payments.sql`, UnlockModal bits).
3. Ask before deleting unused `components/symphony/*`, `landing-markup.ts`, `landing-runtime.js`, `CreatorTable.tsx`.

## Topic -> file

| Topic | File |
|---|---|
| 3D gate home, Rodin recolour, Enter light, thread chapter edits, app-wide redesign | docs/website.md "Design"; 003 (S-040) |
| Symphony of Vines fonts/layout read from its CSS; step-by-step first screen | 003 (S-040); kindred-design/gate-3d/ |
| Gate+thread merge, recolour, cut-out gates, paywall refusals | 003 (S-039) |
| ChatGPT chat, cards, Get access, /login two ways, pitch 7 slides, skills | docs/website.md; 003 (S-038) |
| Vultr deploy | docs/deploy-vultr.md; 003 (S-037) |
| Outreach, check a creator, creator login | docs/website.md; 003 (S-033–S-035) |
| Scraper, 848 creators, AI profiles | instagram-scraper/README.md; docs/ai-profile-spec.md; 002 |
| Product idea, old pipeline | docs/product-design.md, docs/data-and-matching.md; 001 |
| Accounts, keys by name | ~/Documents/ojt/PRIVATE-GUIDE.md |

## Open decisions

1. Gate title: keep "The Kindred Creators" or "Find / your kind / of creators".
2. WhatsApp + Instagram outreach: build them, or tone the site copy down before going live.
3. Model compression tool; payments finish or drop; Meta App Review + Google OAuth production; real domain.

## Ruled out

- Bypassing Rodin/Meshy paywalls or fixing `meshy-ai-to-stl` (S-039). Logo marks; Ivory/Neel/Kesar palette (S-038/040).
- Extras not asked for: text/sun/motion added unasked was rejected (S-040). Green trees (S-040). Chatbot on home (S-040).
- Budget filters, city, >100K creators, scraping at search time, captions as AI input (001–003).

## Sessions

| # | Date | Summary | File |
|---|---|---|---|
| S-001–S-022 | ≤ 2026-11-24 | Planning, context, Apify pipeline, matching, index | 001 |
| S-023–S-030 | 2026-11-24 → 12-01 | Own scraper, 848 creators, AI profiles, website, admin | 002 |
| S-031–S-035 | 2026-12-01 → 09 | Fit rules, pitch, creator login, check a creator, outreach | 003 |
| S-036 | 2026-12-09 | Chat agent step 1 (off); no entry | docs/website.md |
| S-037 | 2026-12-09 → 11 | Vultr live, deploy without payments | 003 |
| S-038 | 2026-12-11 | ChatGPT chat, cards, Get access, pitch, redesign direction | 003 |
| S-039 | 2026-12-12 | Gate + thread merged, cut-out gates, paywall refusals | 003 |
| S-040 | 2026-12-12 | Rodin 3D gate home + light transition, thread edits, whole app redesigned | 003 |
