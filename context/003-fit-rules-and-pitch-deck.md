# Context 003 · fit rules live, history rewrite, pitch deck rebuilt

Session journal, append-only. Starts 2026-12-01 because 002 passed 900 lines. S-031 continues the same working day
as S-030 (002); it covers everything after the S-030 entry was written.

---

## S-031 · 2026-12-01 · Stricter "good fit", music-only language rule and "Coming soon" card live; a creator handle scrubbed from git history; pitch deck rebuilt as a 9-slide story with a clickable architecture

Asked:
- "tk tune jo kaha woh kar aur thin fiels wale ko rehne de jab results mai kam creators ho toh koi cools sa message
  aaye ki ye get this soons aisa aaye" (do recommendations 2–4 of the stress-test report, skip thin-field collection).
- "kya sab sahi hai ab"; then about the creator handle left in git history: "haa karde aur ye saari cheeze bhii push
  karde aur commit bhii git pr"; "mujhe ye bata ki problem kya hai"; "theek hai rehne de" (no GitHub Support request).
- Pitch: "ab mujhe mera ppt bata"; "isse aise rakh jaise mai isse present karuga ... problem statement ke baad ki humne
  kya banaya phir banate kya problems aayio humne usse kaise tackle kara ... waisi speech dena"; then "phele problem
  kya thi soloprenaurs badh gaye ai ke baad ... last mai woh work kaise karta hai aise ek ppt bana".
- Rework: "pitch staret kar ki india kai kitne startup hai aur on and avg roj koi na koi apne startup start karta haia
  ur kitne creators hai aur mostly kitne creators abhii abhii bhii growing hai saaroi brand deals uppar wale creators
  hii kar lete hai ... scrapper ki details mat de phir site kaise chalti hai woh ek pura architecrte type page ho ...
  mai koi bhii cheez ko click karu toh pura flow dikhe ... phir ye sab test search aur ye sab mat bata".
- "second page pe tune diagram diya woh acha nhii hai aisa bata ki working professional + startup aisa kuch bana";
  "har jagah source hata de aur ... architecture usme hum kaise creators laa rahe hai woh bhii"; "woh sab mat daal bas
  ye kehna ki ai ke baad solofounders bohot badh gaye hai"; then "maine kya kaha kiye rakhna ki workling professional ho
  ya student ho apne kam ke sath ek khud ka startup ya project hai woh bhii add abhii wale ke sath".
- "promote karne ke liye koi rasta nhii marketing budget nhii creators dhundhna tough apne budget ke liye ye saari
  cheeze 1-3 page mai acche se explain kar ... abhii usse kam mat kar consice kar skate hai".

Done:
- **Fit rules (commit a025f77, rewritten to 3bfa2f8; deployed kindred-dnpt4ftyh, Ready):**
  - `web/src/lib/review.ts`: prompt says a generic scene (gym, kitchen, festival, celebration, family moment,
    talking to camera) is not enough for "good"; code check: "good" with no product/shopping-world reel needs ≥25%
    of reels in the product's own + close categories (Lifestyle counts only for lifestyle products), else weak (hidden).
  - `web/src/lib/filters.ts` `passes()`: creators with no speech pass only when the brand picks no language (the chat's
    live count follows); `unmet()` note "No talking in their reels (music only)"; hint text in `components/Chat.tsx`;
    e2e `expected()` updated.
  - New `web/src/components/ComingSoon.tsx` (Espresso card, Persimmon dot): shown when fewer than 5 creators fit
    (`FEW_FITS`); 0 = "We're getting this one soon.", else "More creators are on their way."; "Try a wider search" and
    "Back to dashboard". Used by `MatchResults.tsx` and `RankedResults.tsx` (new `product` prop from the results
    page). The empty "Already showing products like yours" text no longer shows when 0 fit; "1 creator" plural fixed.
  - Re-run of 11 stress briefs with AI ($0.027): cricket bat 2 wrong → 1 real cricket creator; funeral 7 → 0
    (Coming soon); Tamil saree 22 → 1; pickleball 14 → 5; UPSC 4 → 1; guitar 5 → 3; good results kept (phones 10,
    jhumkas 10, whey 5). e2e 172/172. Durable: docs/website.md 5f.
- **Git history scrub (user's go):** a creator handle had been pushed in the S-030 journal (commit a164797, removed by
  125ee1c). `git filter-branch --tree-filter` on 19cfd5a..HEAD replaced it in context/002 (local backup tag first;
  final tree verified identical), `git push --force-with-lease=main:a025f77…` → origin main 3bfa2f8; refs/original,
  backup tag and reflog removed + `gc --prune=now`. New hashes: c1f7415 (journal), 39d3a39, 3bfa2f8. INDEX deploy line
  fixed in e88af43. The user declined a GitHub Support cache-purge request ("theek hai rehne de").
- **Pitch deck** `~/Documents/ojt/kindred-design/kindred-pitch.html` → artifact Rkm1s5SHLZbWarR8KZLVsq (versions 3–10
  this session; outside git). Backups: `kindred-pitch.v1-backup.html` (7-slide S-029 deck),
  `kindred-pitch.v2-backup.html` (10-slide story with "what broke" and a 50-search proof slide). Speaker notes live in
  each slide's `<template class="say">`, shown with N / the Notes button; `kindred-speech.md` is regenerated from them
  (~840 words, ~6 min, simple English).
  Final 9 slides: 1 cover · 2 "India is starting up" (1,97,692 DPIIT startups Oct 2025, ~130 new a day, card "Since AI:
  Solo founders are everywhere" + chips "Working professional + a startup", "Student + a project") · 3 "The founder's
  wall" (no way to promote, no marketing budget, finding the right creator; "So most new brands either pay the wrong
  creator, or never promote at all.") · 4 "India is creating" (41 lakh creators 2025, 8 in 10 non-metro creators have
  1K–100K followers, 85% got zero campaigns in a year; 100-dot waffle) · 5 "no bridge" (big brands ↔ big creators;
  growing brands / growing creators unconnected) · 6 "So we built Kindred" (3 moves) · 7 "Building it" (tools 1–3
  struck out, "We built our own scraper", 848 / 15,750 / 8,016; no scraper details) · 8 clickable architecture ·
  9 What's next + "Every niche. One search." + Thank you.
  Architecture (slide 8, JS in the page): creator side Category search + Add a creator → Creator handles → Our
  scraper → Raw data → Real metrics → AI profiling → Our checks → Creator profile; brand side Brand signs in → Chat →
  AI reads the brand → Brand's choices → Kindred Score (fed by Creator profile) → AI check → Results. A click
  lights up all upstream + downstream boxes and edges (animated dashes) and fills a panel with the box's job and the
  flow as chips; buttons Creator flow / Brand flow / Clear; clicks there do not advance slides.
- Stats research (WebSearch + a web-fetch agent): DPIIT 1,97,692 recognised startups as of 31 Oct 2025 (PIB release
  title; the PIB pages returned 403 to the fetcher, so only the title and secondary coverage were read); ~130/day is
  my estimate from DPIIT totals; 41 lakh creators in 2025, non-metro 80%+ nano/micro and 85% zero campaigns a year
  (SRITNE-ISB × Hashfame 2026 report as quoted by a blog, daiom.in; original not read); BCG at WAVES 2025: 8–10% of
  2–2.5 million influencers (1K+ followers) earn from content (Oneindia). Source lines were later removed from the
  slides at the user's request; the sources stay here.
- impeccable design hook: all-caps-body and wide-tracking findings on the deck's short mono labels were suppressed
  for that file only (`.impeccable/config.json`, Claude's triage).

Did not work:
- First deck `Write` was refused: the file had changed on disk (a `sed`) since it was read; re-read 2 lines, wrote again.
- Headless `chrome --screenshot` with `#slide-N` caught slides mid-transition (blank/faded); a CDP script
  (`scratchpad/deckshots/deck.mjs`: navigate, wait 3.5 s, optional click, screenshot) gave reliable shots.
- PIB press-release pages: HTTP 403 for the fetch agent.
- Slide 2 went through three designs the user rejected or reshaped: "1 founder + AI → 8 brands" ("acha nhii hai"),
  then "working professional + AI tools = startup" equation with a 9-to-6 day bar ("woh sab mat daal"), then a plain
  "Solo founders are everywhere" card, to which the professional/student line was added back ("maine kya kaha kiye
  rakhna ...").
- The S-030 context commit pushed a creator handle (scan ran but the command did not stop on a match); fixed by the
  history rewrite above.

Established:
- `git filter-branch` exists on the Mac (no git-filter-repo); hooks are not run by it.
- The deck's numbers and their bases (non-metro vs all creators) as listed under Done; the slide wording keeps
  "outside the metros" where the base is non-metro.

User decided:
- Thin-field creator collection: not now. Fit rules 2–4 from the stress-test report: yes.
- History rewrite + force-push: yes; GitHub Support purge: no.
- Deck: story order (India's startups → founder's wall → creators → no bridge → Kindred → own scraper → clickable
  architecture → next); no sources on slides; no scraper details; no test searches, proof or "what broke" slides;
  no "AI tools = startup" equation; keep "solo founders since AI" with working professionals and students.

Open:
- Deck placeholders: [Your name], [College / OJT]. The speech is in English; a Hinglish version was offered, not asked.
- The deck is private; sharing it is the user's call (Share menu).
- From S-030: proof-reel ordering (recommendation 6) not done; thin-field collection deferred.

---

## S-032 · 2026-12-01 → 2026-12-02 · Pitch reworked (cover, closing, animated slides 3/4, Apple numbers) and hosted at /pitch; pitch scripts; OJT logbook details + 55→8.8 MB; viva prep (scraper lessons, competitors); results numbers in SF Pro; Supabase labelled and cleaned

Asked:
- Deck: "first page mai se kindred ko bata kar de jaise ye ek project hai ... your name aur ojt hata de"; "so we build kindred woh thoda bada karde"; later "Project 26 India hata de ... Kindred hai, usko orange kar de ... Start Growing With Them ... oat pe kar de ... link ... orange ... Your Brand wala ... kaafi ganda hai"; last slide "What Next hata de ... Every niche, one search ... Kindred ... Thank You"; "right side ... poora space hi use nahi ho raha"; slide 4 "41, 8 out of 10, 85 ... bahut static ... ek-ek cheez color ho rahi hai"; "slide 3 bhi ... interactive"; "poore ismein Apple wale numbers"; cover "Kindred ... reveal ho raha hai".
- Scripts: "ek acchi si presentation pitch ... best pitch"; "written presentation de ppt ko mat ched"; "Question-answer type wala mat de ... yeh hai mera product ... problem statement"; "thoda presentation kam rakho ... direct hook ... ye to bahut hi school mein banate hain"; "handmade oxidized Juhii ka ... aisa koi bechta hi nahi ... clothing brand".
- Logbook: fill the first page (learner details, given in chat); "logbook ki file ko 35 MB se kam".
- Viva prep: "agar sir ne mujhe kaha ki tum dusre scrapper bhii use kar sakte the"; "git pe kitne instagram scrapper pade hai"; database choice; where the usernames came from; social_developer fields/cost; "मोडेश या फिर कोरेज वो सब यूज़ क्यों नहीं करा"; competitors ("gitwit ... sab jagah search"); "chhote brands aur chhote creators ke liye kaun karta hai"; "teeno site check karke ... free mein use ho paye to use karke batao"; "saare scraper ... technical cheezein ... detail mein" then "tu mere ko ek cheez seekha. phir main usko ... batata hoon"; "personalized creator kaise aa rahe hain ... Kindred score ... alag-alag kyun".
- Site: "results ... jo bhii numbers hai usse apple wale karde"; "push karke deploy kar de ... saari cheeze commit karde"; "isne jo ye search kara hai woh 0$ kyu hai" (admin screenshot of a real user).
- Submission: "PPT ki link de. wo submit karni hai"; "PPT pe Claude AI, ye sab nahi hona chahiye, link mein bhi".
- Supabase: "storage ... poora organized kar de"; "haan, theek hai, kar de"; "kar de commit aur push".
- Also: "ye chat cluade code ki jagah cluade mai karni hai taaki meri limit claude code ki use na ho".

Done:
- **Deck** (`~/Documents/ojt/kindred-design/kindred-pitch.html`, artifact Rkm1s5SHLZbWarR8KZLVsq versions 11–17; backups v3–v7 in the same folder; outside git):
  - Slide 1: label removed; "Kindred" 210px Persimmon with a letter-by-letter mask reveal (`.kreveal`, 80 ms stagger, then an Oats underline draws); "Start growing with them." in Oats; site URL in Persimmon-light; the "YOUR BRAND" network diagram replaced by an illustrative product card stack (`.cv*`): brand message "We just started a clothing brand for college students." and three creator cards (Fashion creator 24K, Campus lifestyle vlogger 58K, Streetwear stylist 12K) with three proof-reel thumbs and Kindred Score 92/88/85 (no handles; an illustration, not a real result).
  - Slide 6: "So we built Kindred." at 120px with "Our project" label.
  - Slide 9: "What's next" timeline removed; centered "Every niche. One search." (124px) · rule with an Oats dot · "Kindred" 300px · "Thank you.".
  - Slide 3: cards drop in like bricks (`.brick` keyframes), icons pop, Persimmon underline draws under "or never promote at all."; hover/click focuses a card (`.wall`, `.wallc.sel`).
  - Slide 4: stats count up (`data-count` spans); waffle rebuilt: 100 dots arrive one by one (22 ms), then the 15 campaign dots light one by one (170 ms, flash); rows `.wrow` highlight parts of the waffle on hover/click (all / 80 growing / 85 empty). `window.__waffle.play()` runs from `go()`; the stage click handler ignores `.ix` elements so these clicks do not change slide.
  - All numbers in Apple SF Pro (`--apple` stack on `.stat`, `.num`, `.cv-s b`, the slide counter).
  - Speaker notes rewritten (Riya story, cue lines `.notes .cue`, live-demo cue); `kindred-speech.md` regenerated with 11 Q&A answers and Hinglish delivery tips (backup `kindred-speech.v1-backup.md`). Separate read-aloud pitch `kindred-presentation.md`: first a 12-section 1,370-word version (backup `kindred-presentation.v1-backup.md`), then a 614-word hook version ("Two lakh startups. Forty-one lakh creators. And nobody connecting them."); its jhumka line was replaced by a college student's clothing brand.
  - Downloads: `~/Downloads/Kindred-pitch.html` (Claude-free copy) and `~/Downloads/Kindred-pitch.pdf` (9 pages 16:9, final-state screenshots via a CDP script, controls hidden).
  - **Hosted at https://kindred-eta-black.vercel.app/pitch** (commit 7cd379f; durable details → docs/website.md "Where things run").
- **Website:** results-page numbers in SF Pro via `.num-apple` (CreatorStats `Metric`, scores in MatchResults/RankedResults, rank, group counts, the results heading count) → commit 0a4f098, deployed (kindred-jxfregp6t, Ready); then /pitch → commit 7cd379f, deployed (kindred-pltfy6vtv, Ready). Live CSS and headers checked with curl.
- **AI-spend question:** the admin row showing $0 was a real user whose only search had 3 assistant messages, 0 user messages, `llm_calls` empty: they never answered the first question, so no AI ran (admin `usd()` prints "$0" only for exactly 0).
- **OJT logbook** (`~/Downloads/OJT Logbook - filled.pdf`): page 3 learner details filled with PyMuPDF (scratchpad venv of an earlier session); the 55 MB was ~51 MB of Adobe Illustrator private data (`/PieceInfo` → `AIPDFPrivateData*` streams); setting PieceInfo to null on 90 objects + `garbage=4` gave 8.8 MB with all 90 pages rendering identically. Backups in Downloads: "(before learner details)" and "(55MB original)".
- **Supabase organised:** migration `web/db/migrations/008_table_comments.sql` (applied; commit 608111f) puts a [Scraper]/[AI]/[Website]/[Index]/[View] description on all 40 public tables and views. Backups (counts verified) to `instagram-scraper/state/backups/2026-12-02_supabase_cleanup/`, then in one guarded transaction: `drop schema legacy cascade` (6 tables, 2,476 rows, 10 views; no cross-schema dependents) and `delete from scrape_log where at < '2026-11-26'` (50,576 rows; 327 kept). Afterwards 851 profiles, 15,799 reels, DB 108 MB; site 200. Durable note → docs/website.md; scraper README's two `legacy` lines updated (not committed in that repo).
- **Viva explanations given in chat** (not saved as files): Apify search audit, social_developer fields and pricing, data-source and database choices, competitors, a 10-lesson scraper course (HTTP, HTML/JSON parsing, TLS fingerprint + curl_cffi, closed endpoints, three working routes, cursor pagination, GraphQL/doc_id/LSD+csrftoken, traps, DASH/ffmpeg, WARP/Docker lanes and /64s, architecture), and the per-brand Kindred Score (→ docs/website.md 5g).
- Memory: `realistic-brand-examples` saved.

Did not work:
- Artifact publish was refused once ("hadn't viewed the live version"), then refused again as "identical content"; the third identical publish went through.
- web-fetch could not read wobb.ai or starbuzz.ai/pricing (JavaScript-only pages, 42-character shells); a headless-Chrome CDP text dump (`scratchpad/sites/text.mjs`) read them. Playwright MCP said "Browser is already in use" (as in S-021).
- A CDP screenshot of a dev-server results page hung past 120 s; the change was verified by computed `font-family` on 141 `.num-apple` elements instead.
- The old main Supabase host failed DNS (`nodename nor servname provided`); the Management API lists only the "database" project.
- One AskUserQuestion dialog (asking what "TrendyGraph" meant) was rejected; the user rephrased in chat ("ye saare competitors ... creators aaye kahan se").
- First wall hover CSS used `transform`/`opacity`, which the brick animation's fill-mode overrode; moved to `translate` + `filter`.

Established:
- GitHub "instagram scraper": ~2,942 repos; 38 with ≥100 stars; 9 of those pushed after 2026-06-01, none fitting Kindred. Instaloader/gallery-dl have open November 2026 issues for logged-out breakage.
- social_developer actor: $0.02 per result regardless of fields used; returns username, url, category, rounded followers, bracket, city (regionalFocus), country, posts, avg likes/comments/views, engagement, verified (no bio, reels, media).
- Competitor facts read on 2026-12-02 (vendor pages, unverified): Wobb $99/279/499 per month, 3-day trial, "400M+" creators, Launchpad ₹15,000–24,999/month; Starbuzz $199/499/999 per month (USD page), 7-day trial no card, "100,000+" creators; Instagram Creator Marketplace in India since Feb 2024 via Meta Business Suite, creator filters incl. 0–100K followers, opt-in creators. Modash: ~$199–299/month from, says it collects public data "like Google Search"; HypeAuditor estimates audience demographics with ML.
- Claude Code and claude.ai usage: told the user they likely share one plan limit (not verified on their plan page); suggested Sonnet for small tasks.

User decided:
- Deck: no name/OJT on the cover; orange Kindred; Oats tagline; product illustration instead of the network; closing slide without "What's next"; animated slides 3 and 4; Apple numbers everywhere; no Claude anywhere in the deck or its link.
- Pitch script: short, hook-first, not school-style sections; realistic brand examples (memory saved).
- Supabase: labels yes; drop `legacy` and archive old `scrape_log` rows; schemas not split (code would change before demo day).
- Commit and push everything; deploy the results-number change and /pitch.

Open:
- `/pitch` shows speaker notes on N (they include "[Your name]" and cues); offered to strip notes from the public copy, no answer.
- Deck notes and `kindred-speech.md` still use the Riya jhumkas story and the live-demo jhumka search; the user said jhumkas are unrealistic but has not asked to change the notes (offered).
- Deck note on slide 8 still says "the AI does not decide the score"; suggested the precise wording (docs/website.md 5g), not applied.
- After any deck edit: republish the artifact and copy the file to `web/public/pitch.html` (remove the `claude:viewport-fit-sides` meta), commit, push, deploy.
- This journal entry, INDEX and docs/website.md are not committed yet; instagram-scraper README edit not committed.
- MP4 export of the deck offered, not asked.

---

## S-033 · 2026-12-02 → 2026-12-04 · Change-an-answer live; pitch script with slide cues; logbook and resume work; competitor + outreach + Instagram-login research; Meta app set up; creator login with Instagram built and tested locally (not deployed)

Asked:
- "ppt nikal"; "haa tk mujhe bata pitch kya bolni hai"; "chrome kaise request bhejta hai boring sql aur apna program kaise bhejta tha".
- "ek dekh sab barabar chal raha hai na"; "kya tere pass mera pura memory hai 16 nov se ... phele context dekhta tha woh usme 900+ lines dikhata aur ab bohot kam hai".
- "abhii user kuch bhii sleect karta hai usse select karne ke baad change karne ka option nhii milta hai woh add karde"; "th h push karke commit karde"; "tk h isse sitepe live karde".
- Logbook: "jo logbook hai usme second last page pe add kar" (supervisor feedback photo); "har ek page jaha genai likha uske aage - AI Engineer"; "jo page 75 hai uske baad direct woh photo ... extra pages hata do".
- Resume (personal, outside the repo): many rounds.
- Research: "white labelling kya hota"; "jitne bhi platform hai humare jaise ... konse konse feature hai"; "har cheez apne kaise add kar sakte hai"; "outreach automation kaise kar sakte hai ... har possibility dekh"; "creator login kaise daale"; "login with instagram wala acche se bata".
- "mere pass facebook account nhii"; then step-by-step help through Meta's dashboard; "professional account hona compulsory hai ya nahi ... koi doosra tareeka"; "bio code bahut ganda hai ... koi creator kyun hi jayega uske bio pe"; "haan theek hai, sirf instagram se, code shuru kar".

Done:
- Pitch: `~/Documents/ojt/kindred-design/kindred-presentation.md` rewritten in slide order with [Slide N] cues (~640 words; backup `kindred-presentation.v2-backup.md`). "The AI does not decide the score" replaced by the precise line (AI verdict with reel proof, code checks it, formula makes the number); "brands will search for free and pay to unlock" in future tense because contacts are free on the live site today.
- Viva explanation given in chat: Chrome's TLS ClientHello (BoringSSL, GREASE, ciphers, ALPN) + HTTP/2 fingerprint vs Python urllib (OpenSSL, HTTP/1.1, data stripped) vs the scraper's curl_cffi `impersonate="chrome"` + LSD/CSRF/doc_id GraphQL + WARP lanes (`instagram-scraper/igs/net.py`).
- Health check 2026-12-02: site/pitch/login 200; total AI spend $0.38 of the $1 cap; worker running but **Docker Desktop was not running** (WARP lanes down). Memory check: 32 sessions in 001–003; no journal file ever shrank in git; the only 2 deleted lines are the S-031 handle scrub.
- **Change an answer (commit b76d67e, deployed kindred-irzv5quqz, Ready):** each user chat message stores `before` (brief snapshot); `POST /api/searches/:id/rewind {at}` (`rewind()` in `web/src/lib/searches.ts`) cuts the chat back and restores it; "Change" under every answer in `Chat.tsx` (typed answers come back prefilled); `EditAnswers.tsx` "Change your answers" on the results page; `MAX_EDITS` 12. 21 own checks + 172 e2e passed. Durable → docs/website.md "Change an answer". Context S-032 committed as 800c3f7.
- Logbook (`~/Downloads/OJT Logbook - filled.pdf`, PyMuPDF from an old scratchpad venv): the supervisor's Month-4 feedback photo was perspective-corrected with macOS CoreImage (`CIPerspectiveCorrection` via a Swift script; anchors matched to the blank template page) and inserted before the back cover; " - AI Engineer" added after "GenAI" in the Designation field on all 76 day pages; pages 83–89 removed (see Established) → 84 pages, 9.3 MB. Backups beside it for every step.
- Resume: built as HTML → PDF with headless Chrome; final PDF and its `.html` source in Downloads. Personal content; not described here.
- Research given in chat with sources: white labelling; ~20 competitors (Wobb, Starbuzz, Qoruz, Kofluence, Good Creator Co, OPA, Brandbae ₹149 unlock, Instagram Creator Marketplace, Modash, HypeAuditor, Upfluence, Aspire, GRIN, Collabstr, Shopify Collabs, AI-agent startups) with a feature table; outreach channels (Creator Marketplace Messaging API, email from bio, DM assist, WhatsApp needs opt-in, SMS/calls ruled out, creator opt-in network) with a 3-phase plan; Instagram login details.
- **Meta setup (by the user, guided by screenshots, 2026-12-03/04):** Facebook account → Meta developer account (role "Developer") → app "kindred" with use case "Manage messaging & content on Instagram" → business portfolio "Kindred Creator Platform" (Verify later) → Facebook Login for Business configuration "Kindred creator login" (General, system-user token, Instagram accounts required, `instagram_basic` + `instagram_manage_insights`) → redirect URL saved → one Instagram Tester added and accepted → Login URL tested end to end (reached Kindred's then-missing callback, 404 as expected). The flow is in docs/website.md "Creator login with Instagram"; the IDs are only in `web/.env.local` and Vercel.
- **Creator login built (uncommitted at the end):** migration `web/db/migrations/009_creator_login.sql` (applied to the "database" project: `creator_accounts`, `creator_insights`, `creator_deletions`, RLS on/no policies; `creator_submissions.submitted_by` nullable + `source`); `web/src/lib/creator/{secure,meta,accounts,api,types}.ts`; routes `api/creator/instagram/{start,callback,data-deletion,deauthorize}`, `api/creator/{settings,refresh,logout,delete}`; pages `/creators`, `/creator`, `/creator/deletion`, `/privacy`, `/terms`, `/data-deletion`; brand side in `results/[id]/page.tsx` + `CreatorStats.tsx` (verified, creator's contact, Instagram audience with consent, paused/deleted hidden); `proxy.ts` exempts the two Meta POST callbacks from the same-origin check; CSP allows `*.cdninstagram.com`/`*.fbcdn.net`; landing "Creator login, soon" → `/creators`, header "For creators", footer Privacy/Terms; admin pages show "creator (Instagram login)" for null `submitted_by`. Tests: `web/db/creator_test.py` 41/41, e2e 172/172 (dev server :3100 with throwaway `META_*`/`CREATOR_*` values). Visual check of `/creators` and `/creator` in Playwright. Durable → docs/website.md "Creator login with Instagram".
- `web/db/meta_secrets.py` written; the user ran it in their own terminal: all six settings in `.env.local` and Vercel production; Meta accepted the app id + secret (client_credentials call, value never printed).
- Memory updated: `creator-side-two-paths` (Instagram login only, Meta setup, bio code refused).

Did not work:
- Business portfolio creation: "Business Name Not Allowed", then "Facebook Account Too New To Create A Business. Try again in an hour"; after waiting, "Kindred Creator Platform" was accepted.
- Meta dashboard: "API setup with Instagram login is not available for newer apps" → only Unified login. The default configuration template (system-user token + ads/messages/publish permissions, no insights) was cancelled. The custom configuration's permission list was empty ("No matching results") until `instagram_basic` and `instagram_manage_insights` were added under Use cases → Permissions and features.
- Python `http.cookiejar` did not send `__Host-` cookies to http://localhost; the test sends the session as a Cookie header instead. Three first-run test failures were test bugs: React renders `@<!-- -->handle`, so "@handle" text checks were wrong (one "paused is hidden" check could pass falsely); a deletion check assumed one row.
- Viewing `/creator` for a fake test account put the fake handle into the real `creator_submissions` queue (`listing()` queues unknown creators); the Mac worker gave up after 3 tries within a second (lanes down, no AI, no cost) and the rows were deleted. Test accounts must use handles that are cleaned up (creator_test.py does).
- Playwright screenshots can only be written under `~/Documents/ojt/.playwright-mcp/`, not the scratchpad.

Established:
- The printed logbook template has only 75 day pages (PDF pages 8–82); page 83 is the "SECTION 2 – Supervisor's Feedback" cover. The 76th day (2026-12-02) had been written over that cover since S-029; the user chose to drop it with pages 83–89 rather than add a Day 76 page.
- Meta's personal-account API (Instagram Basic Display) ended 2024-12-04; all current Instagram APIs need professional accounts. New apps get only "Instagram API with Unified login" (Facebook Login for Business configuration, business portfolio required). With Instagram login the creator's portfolio and account came pre-selected (Meta handles creators without a portfolio). Meta's screens say "Meta Business Suite / Boost post", not Kindred. Code exchange uses the Meta app id/secret at graph.facebook.com v27.0; accounts come from `/me/assigned_instagram_accounts`.
- SUBXVoice (the user's other project) understands Hindi + English only (Gnani `hi-IN`; `indic-auto` once mis-detected Telugu).
- WhatsApp Business API needs prior opt-in; Instagram Messaging API cannot cold-DM; India commercial SMS needs DLT + consent.

User decided:
- Creator login: **Instagram login only**; personal-account creators are told to switch to a Creator account; bio code refused ("bio code bahut ganda hai"); audience shown to brands only when the creator turns it on (default off); creator session separate from Google.
- Change an answer: build, push and deploy (done).
- Logbook: photo before the back cover; "GenAI - AI Engineer"; remove pages 83–89.

Open:
- Before deploy: user still has to (a) set in Meta App settings → Basic the Privacy URL `/privacy`, Terms URL `/terms`, Data deletion callback `/api/creator/instagram/data-deletion` (and the Deauthorize callback if the dashboard shows it), (b) start Docker Desktop (was at Docker's sign-in screen; told to press Skip). Then, on the user's word: scan, commit, push, deploy, check WARP lanes, and the user tests a live Instagram login with their tester account.
- Uncommitted: all creator-login files, docs/website.md, this journal + INDEX; instagram-scraper README (since S-032).
- Later: App Review + Business Verification (needs registered-business documents) to open login to all creators; weekly insights cron (only "Update from Instagram" exists); outreach phases; Meta login screens show "Meta Business Suite".

---

## S-034 · 2026-12-04 → 2026-12-07 · Creator login live + fixes (Meta user id, Facebook-side help); testers; competitor/feature/Meta-API/outreach research; "Check any creator" with a two-stage faster worker; Open to barter; messages to sir

Asked:
- "push aur deploy kar"; "sunn mai jab login with creator karta hu toh aisa aaraha hai" (Facebook-side portfolio screen); "incognito mai try kiya"; "agar kisi ka Facebook login rahega, to unke liye kya ho sakta hai"; "bana de".
- "mere dost ke account se try kara" ("The app is not active"); "dost ko tester kaise add karu"; "accept wala ... aa hi nahi raha"; "site nhi khul raha hai" / "dost ke computer mein nahi khul raha".
- Research: "Apne jaise jitne bhi hain, unmein kaun-kaun se features hain ... reverse engineer kar"; "public platform apna data dete hain ... apan kaise apne mein daal sakte hain"; "step by step kaise kar sakte hai".
- Milestone videos: "milestone 1 video, milestone 2 aur milestone 3 ... teeno ki link ... script 2 minute".
- Feature: "agar koi bhii aaye aur creator ka user name daale toh usse uske engagment aur saari cheeze dikh jaaye past collab ... fake followers"; "HypeAuditor ... follow list kaise khol ke dekhte hain"; "multiple creators ke requests aaye ... speed up kaise"; "achha bana abhi ... frame bana ke dikha"; "commit kar de, push kar de aur deploy bhi".
- "created dashboard mein open to bahar hai, add kar do" (= open to barter); "Push kar de aur deploy bhi kar de".
- Messages to the OJT mentor ("sir"): problem + features + "automation massage" + "already tested with multiple brands and org"; then WhatsApp format; then a paragraph about effort, problems faced and market need ("features mat bata").
- Outreach: "automation msg chala jaye saare creators ... budget ... bater ... mail ... whatsapp ... dm"; whose account sends; "ek saath ya ek-ek"; "compitertors ... automation kaise de rahe hai"; "whatsapp ko apan kaise automate ... official unoffical third party git pe free"; "email wala bana ... Instagram wala kaise hoga ... WhatsApp ko bhi ek time ke liye side pe rakh de".

Done:
- **Creator login shipped:** public-repo scan (Meta app/config ids removed from `web/db/meta_secrets.py`, now read from `.env.local` or asked; resume filename and resume detail removed from the journal/INDEX) → commits 739f620 + fe2bf33 → deploy kindred-hbhnkln6o. Live checks: pages 200, start → facebook.com dialog with the right ids, unsigned Meta callbacks 400, bad state → `error=expired`.
- First live login with the user's tester account (incognito → Continue with Instagram → own portfolio pre-selected) reached `/creator`: verified, 349 followers, not listed (<5K); token stored AES-GCM, non-expiring system-user token.
- **Fix b426877:** with the system-user token `/me` returns no `id`, so `app_user_id` was null and Meta's deletion/deauthorize callbacks could not find the account. Now `tokenUserId()` (debug_token with the app token) fills it; callbacks match `app_user_id` or `ig_id`, digits only; dashboard removes Facebook's `#_=_`. The tester row was back-filled. creator_test 44/44, e2e 172/172.
- **Facebook-side help 23b784c** (deployed kindred-3v89q7itr with b426877): hint under the button + "Facebook opened instead of Instagram?" box on `/creators` (opens itself after `error=cancelled|no_account`; Add another account steps, private-window and phone tips, Copy link). Durable → docs/website.md "Creator login".
- Friend's laptop: "The app is not active" = app in Development mode and the friend not a tester; then the friend was added under **Instagram Testers** (correct role) and stayed Pending; acceptance is on the web at instagram.com/accounts/manage_access → Tester Invites. Friend's account had earlier been turned down by Add a creator (no reel in 45 days).
- "Site not opening" on the friend's computer: live site checked 200 from the Mac; Supabase's India block (2026-02-24) was lifted 2026-03-03; advice: hotspot test, DNS 8.8.8.8/1.1.1.1, incognito; cause never reported back.
- Research given in chat (durable parts → **docs/outreach-and-meta-apis.md**): ~30 competitors and their features, how they get data, a feature roadmap; Meta Business Discovery, Creator Marketplace Discovery API (GA 2025-10-01, App Review), Creator Marketplace Messaging API; outreach automation by competitors (brand's own Gmail/Outlook; Aspire's official IG DMs; Influencer Hero's unofficial bulk DM); WhatsApp Cloud API opt-in and India price; unofficial GitHub/bot tools and their ban risk.
- Milestone video scripts (3 × ~2 min, links to GitHub docs, live site, /creators, /pitch) given in chat; the earlier milestone-link plan the user remembered was found nowhere (journal or Claude Code transcripts; maybe a claude.ai chat).
- **Check any creator (e617005, deploy kindred-9de19jm0u):** `/check` + `/check/<handle>` (`lib/check.ts`, `api/check`, `components/check/*`, migration 010 source `lookup`), header link + dashboard card; report with Audience health signals (no "% fake"), numbers, same-size comparison, video-AI content, past collabs, top reels. Worker made two-stage: `run --no-media` → `metrics --users` → status `profiling` (numbers shown) → `media --users` → AI `--tier standard --workers n`; polls every 3 s, batch 10, logs "queue empty" once, lanes-down handling, test handles skipped. Scraper repo 1c7ff25 (`metrics --users`, `media --users`, README). `heldUsernames()` ignores "We couldn't check" rows. `dateShort()` in IST. `next.config.ts` `NEXT_DIST_DIR`, `.next-test` ignored by git and ESLint. Tests: check_test 16, e2e 172, creator 46. Durable → docs/website.md "Check any creator".
- Measured once (2026-12-06, one creator, Refresh numbers): pickup 2 s; lane check 59 s (Docker just started); stage-1 scrape 2 min 10 s; metrics 12 s; stage-2 (old full re-run) 31 s; AI 27 s standard tier ($0.0185); total ~4 min 20 s. `media --users` alone: <1 s with Docker lanes, 92 s without `--lanes` (Mac WARP app switch).
- **Open to barter (133254f, deploy kindred-dhgsrrcuw):** migration 011 `creator_accounts.open_to_barter` (default false), dashboard checkbox, "Open to barter" badge on result cards and `/check` when on and not paused, privacy page line; creator_test 50/50. Durable → docs/website.md.
- Three messages for the mentor written in chat (formal, WhatsApp, paragraph); flagged that automated outreach is not built and that "tested with multiple brands ... loved it" could not be verified from records.
- Docker Desktop was found off (all WARP lanes down) on 2026-12-06 and started with `open -a Docker`; the worker was restarted with the new code: `python3 worker/creator_worker.py watch --every 3 --max-usd-day 0.5 --lanes warp1,…,warp10` (nohup, log worker/state/watch.out).

Did not work:
- With Facebook logged in, Meta's dialog skips the Instagram choice and asks for "an Instagram Pro account in your business portfolio" (Next disabled). `business.facebook.com/business/loginpage` also hides Continue with Instagram while Facebook is logged in. Way out: profile ▾ → Add another account (logs out of Facebook) → choice page with `next=` kept.
- The first worker run under 3 s polling with lanes down burned all 3 tries in ~1 s and wrote a "couldn't check" rejected row for a listed creator, which `heldUsernames()` would have used to hide it from brand search; the test row was deleted and both bugs fixed (above).
- Endless reload loop on a second local dev server (:3100): two `next dev` servers (the old :3000 one from 2026-12-01) shared `web/.next`; fixed with `NEXT_DIST_DIR=.next-test`. Next then rewrote `web/tsconfig.json` (reverted with git checkout each time).
- The first two-stage design re-ran the full scrape in stage 2; replaced by `media --users` (no second set of requests).
- A refresh of a known creator did not update the page because `numbersReady` was already true; the client now refreshes on any stage change.
- Test failures that were test bugs: RSC payload repeats page text (a "fake" count of 2), `’` rendered instead of `&rsquo;`.
- Promotions on the report showed a phone number seen in a video; texts with 6+ digits are now dropped. Mobile overflow from a long handle fixed (`minmax(0,1fr)`, `[overflow-wrap:anywhere]`).

Established:
- Meta's normal Instagram Messaging API cannot start conversations; the Creator Marketplace Messaging API can (brand's account, Partnership folder) after App Review. WhatsApp business-initiated messages need opt-in.
- The scraper's per-creator speed limit is the 8 s gap per lane with one creator's ~14 requests on one lane.
- Supabase was blocked in India 2026-02-24 → 2026-03-03 (lifted).

User decided:
- Creator login, Facebook-side help, Check any creator, Open to barter: build, push, deploy (all done).
- Open to barter shown to brands (badge only); budget may appear in outreach messages (the user asked for "budget ... ya bater" in the message), never as a matching filter.
- Outreach: build email first (from the brand's Gmail); explain Instagram; **WhatsApp parked** ("WhatsApp ko bhi ek time ke liye side pe rakh de").

Open:
- Build email outreach (plan in docs/outreach-and-meta-apis.md, phase 1). The owner first does the Google Cloud setup (Gmail API, `gmail.send`, Web OAuth client, secrets script). AI personal line: not answered (template until a yes).
- This journal entry, INDEX and docs/outreach-and-meta-apis.md are not committed yet.
- Friend's tester invite still pending; the old :3000 dev server still runs (can be stopped); Docker must stay on for new checks.
- Later: App Review + Business Verification (creator login for all, Marketplace Discovery + Messaging), Business Discovery test (needs Kindred's own Instagram professional account), shortlist/tracker, audience health on result cards, growth snapshots, commenter check.
