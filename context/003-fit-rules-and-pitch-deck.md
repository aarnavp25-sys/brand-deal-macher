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
