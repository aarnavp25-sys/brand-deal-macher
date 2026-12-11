# Kindred website: how it works and why

Durable knowledge about the brand-facing website in `web/` (built 2026-11-26). Setup and deploy steps are in
`web/README.md`.

## What a brand does

1. Landing page (`/`) → "Find creators".
2. **Google sign-in is required for everything except the home page** (user, 2026-11-27: "google auth dalna hai google
   se sign in ke baad hi kuch bhii search kar sakta hai"; home page stays public). `proxy.ts` sends a signed-out
   visitor on `/find`, `/dashboard` or `/results` to `/login?next=<path>`; `/login` has one "Continue with Google"
   button (`components/GoogleButton.tsx`, Supabase `signInWithOAuth`, PKCE); Google returns through Supabase to
   `/auth/callback`, which sets the session cookies and goes on to `next` (same-site paths only, `safeNext`). A
   signed-in brand on `/login` goes to `/find`. Every API route answers 401 without a Google session; pages check the
   user again on the server (`requireBrand`). The header has the brand's Google photo, name, email and Sign out.
   **History:** anonymous Supabase sessions were used from 2026-11-26 (demo without sign-in) until 2026-11-27; those
   users and their searches stay in the database, but an anonymous session now counts as signed out (`currentBrand`
   returns null for `is_anonymous`), so they cannot be reached from a browser. Supabase anonymous sign-ins are switched
   off once this code is live. Test brands sign in with a one-time link (`web/db/test_login.py`, secret key needed).
3. **After sign-in: the dashboard** (`/dashboard`), never a chat (user, 2026-11-27: "Sign in karne ke baad jo ek
   chatbot aata hai, wo chatbot khulna nahi chahiye ... Sign in ke baad ek user dashboard type bana de"). Signing in
   from "Find creators" or `/login` lands there; a link to a saved chat or results page still returns to that page.
   **First visit: a pop-up "Hey there! What should we call you?"** (user's wording request 2026-11-27: "thoda cool way mein"; placeholder "e.g. Aarnav") (`components/NamePopup.tsx`, shown by `(app)/layout.tsx` while
   `user_metadata.kindred_name` is empty; cannot be skipped; letters, spaces and . ' - only, max 40; saved by
   `POST /api/profile/name` → `saveName()`). It is asked even though Google already gives a name ("Naam phir bhi
   poochho") and kept apart from `name` / `full_name`, which Google rewrites on every sign-in. Until it is given,
   `POST /api/searches` answers 409. Dashboard: "Hi <name>!", a "Start a new search" card with Find creators, three
   numbers (searches done, creators found, chats not finished) and every saved search (open / continue / delete).
4. Chat (`/find/<id>`), opened only from the dashboard's Find creators or New search. It starts "Hey <name>! Let's
   find you some creators." The name is stored in the search's brief, used in the last line and never sent to the AI.
   Then five fixed questions, one at a time, in a casual Gen Z tone (user, 2026-11-26):
   1. "What's your brand? What do you make? What's the vibe behind it? Spill it all." (typed; user, 2026-11-27: "what's your brand, what is its spirit" wording)
   2. "Love that. Which product should creators hype first?" (typed)
   3. "Which creators are you vibing with?" categories, several at once or "All of them"; the category guessed
      from the brand's words is pre-picked
   4. "Who's actually buying it?" Mostly men / Mostly women / Everyone
   5. "Last one. What kind of creator, and any language preference?" Female / Male / Either works + languages
   From question 3 on, every option shows how many creators it leaves, and a live "N creators match so far" line
   uses the same rule as the results (`lib/filters.ts`), so the number always equals what the results page shows.
   **It must read like a conversation, not a form** (user, 2026-11-26). Without an LLM (`lib/conversation.ts`):
   Kindred reacts to the brand's own words (a line per category its words point to, the product name echoed back,
   the live creator count said in a sentence), sends two or three short bubbles with a typing pause before each,
   shows the brand's message at once, and every choice question can also be answered by typing ("mostly girls in
   college", "female, hindi ya english"), read with keywords. If a typed answer is not understood, Kindred says so
   in a bubble and asks the brand to tap instead. No progress bar.
5. After question 5 the creators are found at once (`/results/<id>`), biggest first, with sort by followers /
   typical reel views / engagement / posting frequency and tabs per category.
5b. **Results for the demo (user, 2026-11-26): the top 20 by a candidate score, no LLM** (`lib/rank.ts`). From the
   creators that pass the brand's choices: category fit 25 (share of the last 12 reels in the chosen categories; with
   "All categories", in the product's own category guessed from the brand's words), product seen 15 (reels whose
   products/topic name the product's own words, filler words like "starter", "500g" removed), audience fit 15,
   engagement 15 and reach 10 (percentiles on Kindred), language 5, regularity 5, brand-collab ready 5, content
   quality 5. Every card shows the score and up to four reasons taken from the data.
   **Fixed the same day after the user's check of a watch search** (two wrong creators): (1) a nail-art studio got in
   because the brand had ticked Beauty and the score rewarded the category label; now product relevance leads (35:
   the product's own category x1, a fixed close category x0.8, Lifestyle x0.5, other categories 0) and creators with
   no link to the product never reach the top 20; (2) a fashion designer's showcase page (owner on camera in 5 of 12
   reels, never speaks, clients wearing his designs) got in; now "on camera" is 10 points and portfolio pages (owner
   on camera in under half the reels + sells own work/services + 3+ work-showcase reels; 30 such accounts, 26 of them
   makeup/beauty studios) are never in the top 20. Studios that are on camera keep a "Runs their own studio" label.
   **AI matching is ON on the live site since 2026-11-26** (user chose "AI ON + $1 cap" for the teachers' demo;
   `LLM_ENABLED=true`, `LLM_REVIEW=true` on Vercel production only; local `.env.local` has them too): `lib/product.ts` (Haiku reads
   what the product is, its words and its shopping world) and `lib/review.ts` (Haiku judges, from each creator's 12
   reel notes, whether they can sell it, citing reels; code checks every cited reel really names the product; weak
   and non-creators hidden; Kindred Score; specialists / category / lifestyle groups). One pilot on a men's watch
   brand on 2026-11-26: $0.0055, 9 s, rules passed; it showed the AI counted outfit reels as "watch seen", fixed in
   the prompt and by the code check; a re-check on 3 brands (watch, pickle, candle) the same day passed the rules
   (only real watch-unboxing reels counted as "watch seen"). One search = 5 calls (1 product + 4 review batches of 10),
   about $0.0055 and ~45 s end to end on the live site. If the AI fails or the budget is used up, the code-only top 20
   (`lib/rank.ts`) is shown instead. Personalisation (how the user wants AI to tailor results) is still to be designed.
5d. **Look wider for fits, never fill (user, 2026-12-01).** First ask: "top 10 creators ko rank karke dikha koi bhii
   aaye toh atleast thode bohot creators dikhe" (a resume-builder search, Tech + Education, English, 10K–50K, kept 2 of
   600 creators: main category 8, English 6, ≤50K 2; only 7 creators have Tech as main category). Then, the same day:
   "10 creator ka matlab ye nhii hai ki tujhe 10 laane hi hai agar woh fit hai brand ke liye toh hi dikhana ... aisa
   naa ho baadmai 10 creators ke chakkar mai tu kaam ke bina wale dikhaye". So 10 (`MIN_SHOWN`) is a target, not a
   quota. When fewer than 25 creators meet every choice, `widen()` (lib/matching) adds candidates a little outside
   them: (1) secondary category or 2+ of their last reels in the chosen categories, (2) any follower count. Creator
   gender, the brand's buyers and its languages are never loosened (the 50-search stress test of 2026-12-01 showed an
   Odia/Assamese brief getting 13 Hindi/English/Bengali speakers when language was loosened), and widened creators
   only top a list up to 10 (uncapped, one list reached 22). A widened creator is shown only if it fits:
   AI verdict strong/good (weak is never shown), or, in the code-only ranking, product relevance ≥ 0.2 (the code-only
   ranking also no longer shows unrelated creators when fewer than 5 relate). Each carries `unmet`, shown as "Outside
   your choices: …"; creators meeting every choice rank first. Fewer than 10 fits = fewer shown, with "Only N fit
   well right now". Same resume search after the change: AI showed 8 (2 meet everything), 17 hidden; cost $0.0037.
5f. **50-search stress test (2026-12-01, report: private Claude Doc https://claude.ai/artifact/MRzr1VwXaXmGqcxqZmmHQi).**
   20 right, 20 partly, 10 wrong; wrong ones are in fields with under 10 creators (finance, exam prep, sports, music).
   Found and fixed: (a) with 5 searches at once, 43 of 50 failed: view `creator_card_stats` took 4.6 s against the 8 s
   statement timeout → covering index `scrape_reels_card_stats_idx` (migration 007, 4.6 s → ~10 ms) and `pool()`
   shares one in-flight load; (b) the product AI listed language names as product words ("hindi"), so Hindi lip-sync
   reels counted as the product → `lib/product.ts` drops language-only phrases; (c) language loosening and no cap in
   5d. Then approved by the user and done the same day: (d) "good" needs evidence: a product or shopping-world reel,
   or ≥25% of reels in the product's own/close categories (Lifestyle only for lifestyle products); the prompt says a
   generic scene is not enough; (e) music-only creators show only when the brand picks no language (`passes()`, so
   the chat's live count follows); (f) `components/ComingSoon.tsx`: an Espresso "Coming soon" card when fewer than 5
   creators fit (0 = "We're getting this one soon."). Re-run of 11 briefs: cricket bat 2 wrong → 1 real cricket
   creator, funeral 7 → 0, Tamil saree 22 → 1, pickleball 14 → 5; phones 10, jhumkas 10, whey 5 kept ($0.027).
5e. **Evidence on cards, no invented ideas (user, 2026-12-01: "real idea hai na usse hata de bas reason de ki isne
   phele ye ye reels banayi hai aur ye ye colab hai").** The review no longer asks for a reel idea; `why` (max 25
   words) states what they already filmed that fits and their brand work, with internal reel ids removed
   (`cleanWhy`). Cards list "Reels they already made" (up to 4: product reels, then reels where it fits, then related
   items; topic + Instagram link from `reel_ai.shortcode`) and the brand collabs. Old saved results keep `idea` but it
   is no longer shown.
5g. **Kindred Score with AI on (`lib/review.ts`, the score brands see on the live site):** 100 × (0.40 sell + 0.20
   evidence + 0.10 audience fit + 0.15 engagement percentile + 0.10 reach percentile + 0.05 brand-ready). sell = 1 for
   "strong", 0.65 for "good" (the AI's verdict after the code checks of 5f); evidence = product reels (max 3) × 0.6 +
   related reels (max 4) × 0.4; audience fit = creator audience vs the brand's buyers (1 / 0.7 mixed / 0.2 opposite).
   70% depends on the brand's product and buyers, so one creator scores differently per brand (or is hidden as weak).
   The number is a fixed formula, but its largest input is the AI verdict (checked by code), so the precise line is
   "the AI gives a verdict that must cite real reels; code verifies it; the score itself is a formula", not "the AI
   has no part in the score". The code-only fallback (`lib/rank.ts`, 5b) is used when AI is off or the cap is reached.
   **Spend cap (user, 2026-11-26: "us pe $1 ka cap rakhna ... searches rok dena apne aap hi"):** `LLM_TOTAL_CAP_USD`
   (default 1) is a TOTAL cap over every row ever logged in `llm_calls` (tests included), checked before every AI call
   and before a new chat starts (`budgetReached()` in `lib/llm.ts`, stopping $0.01 early). When reached, new chats get
   503 "demo search budget is used up"; chats already open finish with the code-only ranking. It replaced the old
   per-day cap `LLM_DAILY_CAP_USD`.
6. The dashboard (`/dashboard`) lists the brand's past searches; each can be reopened or deleted.

**Brand understanding (user, 2026-11-27; `lib/product.ts` `understandBrand`, one Haiku call):** after the first
answer the AI writes a 1–2 sentence summary of the brand and decides `kind`: "single" (one website, app, service or
product, e.g. a resume-builder site) or "range" (several products). Kindred shows "This is what we have understood: …" and
asks "Is this what you mean?" (Yes / No). "No, not quite" → "Could you explain it again?" → the extra text is appended
to the description and understood again ONCE (`MAX_EXPLAINS` = 1): Kindred shows "Got it. This is what we have
understood now: …" and goes straight on, without asking again (user, 2026-11-27). Range brands are asked "Are you planning to promote a particular product, or your brand in general?"
(product → the product question; brand → no product question); single brands get no product question. Without AI
(off, budget used up) the old flow runs: product question right after the brand. The first question no longer asks
for the vibe ("What's your brand? What do you make? Spill it all.").

**Categories (user, 2026-11-27):** nothing is pre-ticked any more (before, the AI's categories plus "Lifestyle &
Daily Vlog" were always ticked, which looked wrong for most brands). The question is "Which kinds of creators would you
like? Pick as many as you want, or let Kindred decide." Below the chips sits **Let Kindred decide**: the AI's main
category plus its 0–2 close ones (without AI: the keyword guess; nothing found = all), told back as "Kindred picked …
for you." It can also be typed ("you decide").

**Follower range (user, 2026-11-27):** after "who buys it", a two-handle slider from 10K to 100K in 1K steps
(`RangeAnswer` in `components/Chat.tsx`: two native range inputs on one track, keyboard and touch work), with the
live creator count; it can also be typed ("20k to 50k", "under 30k", "50k+"). The ends mean "no limit on that side",
so creators who dropped just under 10K still show when the lower handle stays at 10K. Stored as `followers_min` /
`followers_max`; the same `passes()` rule filters the results.

**Change an answer (user, 2026-12-02: "select karne ke baad change karne ka option nhii milta"):** every answer in
the chat has a small "Change" under it. Each user message stores `before` (the brief before that answer; never sent
to the browser, `chatView` turns it into `editable`). `POST /api/searches/:id/rewind {at}` (`rewind()` in
`lib/searches.ts`) cuts the chat back to that question and restores `before`, so every later question is asked again;
a typed answer (brand, product) comes back in the box to edit. A finished search can be changed too: "Change your
answers" on the results page rewinds to the last answer (status back to `chatting`, results cleared, found again
after the last answer, which runs the AI review again). `MAX_EDITS` = 12 per chat (`brief.edits`). Searches made
before 2026-12-02 have no snapshots, so no Change buttons.

**Creator cards (user, 2026-11-27; `components/CreatorStats.tsx`, the same block on every results layout):**
Followers · Avg views (mean of the last 12 reels) · Reach (typical views ÷ followers) · Engagement ("est." when many
reels hide likes) · Avg comments (mean per reel, last 12) · Speaks · Audience (est.) · Brand collabs (all named
brands, 8 shown then "+N more") · **Contact (from their bio)**: an email, an Indian mobile number and/or a WhatsApp
bio link, read only from the creator's own bio and bio links (`lib/contact.ts`; on 2026-11-27: 116 of 848 bios had an
email, 91 a phone, 42 a WhatsApp link). Numbers and bio come from the server-only view `creator_card_stats`
(migration 003). A saved search keeps the cards it was made with, so searches from before this change show "-" for
the new numbers. Contact is visible to every signed-in brand for now; the planned paywall would put it behind unlock.

**Filter rule (lib/filters.ts):** main category in the chosen ones (none = all); creator gender matches unless
"Either works"; speaks at least one chosen language, where creators with no speech in their reels (music only)
pass every language; "Mostly men" hides creators whose audience is mostly women and back, "Everyone" hides nobody.
Who counts as a creator on the site: `creator_overview` rows with `ai_status = done`, `activity = active`,
`account_type` creator or professional (shops, brands, personal accounts and repost pages are never shown),
`in_india` not "no", `quality` not "weak", no "not brand-safe" flag. On 2026-11-26 that was 598 of 662 profiled
creators. Thin categories: Home Decor & Handmade 2, Jewelry 3, Home & Household 5, Parenting & Kids 7.

## Add a creator (since 2026-11-30)

Anyone signed in can suggest an Instagram handle on `/add-creator` (link in the header and on the dashboard). The user
asked for it so the creator database grows without creators having to sign up; a separate "creator login" (claim your
profile, analytics, preferences) is planned and not built.

**Rules for being listed** (user, 2026-11-30): a real creator account (not a shop, brand, page, organisation or
personal account), public, **5K to 100K followers** ("5K se neeche nahi"), a reel in the last 45 days, and
**India-based** ("sirf Indian"). India-based uses the video AI's existing `in_india` field: `yes` = listed, `no` =
rejected, `unclear` = `review` (checked by hand). The other AI rules are the same ones brand search uses
(`isCreator` in `lib/matching`): weak quality or a "not brand-safe" flag means not listed.

**Flow.**
1. `POST /api/creators` (`lib/creators.ts`) cleans the handle (also accepts profile links) and allows 5 a day per
   user. If Kindred already knows the account it answers at once: `already_listed`, or `rejected` for a known shop or
   page or a non-Indian creator. Otherwise the row is `queued` in `public.creator_submissions` (migration 004). A
   handle already being checked for someone else rides along with that check, so it is never scraped twice.
2. `worker/creator_worker.py` (Mac; the scraper's lanes live there) claims queued handles with
   `claim_creator_submissions(n)` (SKIP LOCKED), then:
   - stage 1 (since 2026-12-06): `scrape.py run --users … --min-followers 5000 --no-media` (profile + reels, no video
     download; ~2 min a creator, because one creator's ~14 requests run on one lane with an 8 s gap). Accounts under
     5K (`under_min`) or at 100K+ are never stored.
   - applies the cheap rules: not found, private, restricted, follower range, 45-day activity.
   - `scrape.py metrics --users …` (only these rows; ~12 s), then status `profiling` = numbers ready.
   - stage 2: `scrape.py media --users …` downloads only the reels read in stage 1 (cached raw, no second scrape) plus
     the profile picture, then the video AI (`gemini_run.py --users … --redo --tier standard --workers n`, ~30 s with
     the standard tier instead of 2–3 min on flex; cap $0.05 per creator, daily cap as given).
   - If the scraper returns nothing for any handle (no working lane, e.g. Docker Desktop off), the handles go back to
     the queue without using a try and the worker retries every 60 s. Test handles (`kindred_e2e_*`, `kindredtest*`)
     are turned down without scraping. The worker polls every 3 s (`watch --every 3`) and takes 10 handles a batch.
   - applies the AI rules, uploads the profile photo, and writes the status, a reason in plain words, the facts and
     the AI cost.
   Only scrape results written after the batch started count: an old row must not decide anything. Blocked or
   failed handles go back to the queue, and are turned down after 3 tries.
3. The page polls `GET /api/creators` every 5 s while anything is being checked.
4. Brand search (`pool()` in `lib/matching`) leaves out handles in `review` or turned down after one
   (`heldUsernames()`); a listed creator appears after the 5-minute pool cache.
5. Kindred Board (8791) has an "Add a creator" panel with Approve / Reject for `review` handles. It is the board's
   only write action, guarded by Origin + a custom header.

**Privacy.** Users see only their own added handles (RLS + API filter). The public key can't read the table. Worker
logs hold real handles and stay in the gitignored `worker/state/`.

## Check any creator (since 2026-12-06)

User, 2026-12-06: "agar koi bhii aaye aur creator ka user name daale toh usse uske engagment aur saari cheeze dikh jaaye
past collab aur sab aur sath mai usko fake followers aur woh sab bhii dikhe". A signed-in brand types any handle (or
profile link) on `/check` (header link "Check a creator", dashboard card) and gets a report on `/check/<handle>`.

**Flow (`lib/check.ts`, `api/check`, `components/check/*`):** `POST /api/check {handle, refresh?}` → `startCheck()`.
A creator Kindred has (`creator_metrics` row) is `ready` at once and queues nothing. A new handle is queued as a normal
`creator_submissions` row with `source = 'lookup'` (migration 010), so the same Mac worker does it in two stages; the
page polls `GET /api/check/<handle>` (`checkState()`: `ready` / `working` + stage / `unavailable` + reason / `new`)
every 3 s and refreshes the server-rendered report when a stage changes: numbers in ~2.5 min, AI part ~1 min later
(measured 2026-12-06: whole pipeline ~4 min with a cold lane check, ~3–3.5 min normally). "Refresh numbers" queues a
known creator again. Never-stored accounts (not found, private, restricted, under 5K, over 100K, not a creator) and
creators who deleted their data on Kindred are `unavailable` with the reason. Scraping never runs inside the request.

**Report (`creatorReport()`):** profile (photo, bio, followers/following/posts, Kindred-verified and blue tick, "Data as
of"); numbers from the last 12 reels (typical views, reach, engagement = likes+comments per view, comments per 1,000
views, reels a week, last reel, best reel, likes hidden); a comparison with creators of the same size on Kindred
(groups 5K–25K, 25K–50K, 50K–100K; 5–10K alone has only 12 creators); what they post (video AI: summary, category,
niche, languages, formats, topics, estimated audience); past collabs (brands seen in reels from the AI's
`collab_brands`, joint posts from `collab_share`, reels whose AI note has `sponsored_signs`; texts with 6+ digits are
never shown, so phone numbers seen in videos stay out); Instagram audience only when the creator allowed it; top 3
reels by views. Captions are never read.

**Audience health instead of "% fake followers".** Kindred never opens follower lists (that needs logged-in scraping,
refused in S-021), so no fake percentage is ever shown. Signals, each with its reason, against the same-size group:
reach below the 15th percentile = watch (below 35th = note); engagement below the 15th = watch, above the 97th = note
(possible engagement groups); comments below the 10th with engagement at/above median = watch ("likes but almost no
comments"); best reel > 50× typical = note; likes hidden on most reels = note; no reel in 45 days = note; Kindred
verified = good. Label: no watch = Healthy, one = Mixed, two or more = Watch out; under 4 reels = Not enough data.
Planned, not built: commenter check (sample commenters' public profiles; needs a test that the scraper reads
commenters logged out) and follower-spike history (needs weekly snapshots).

**Brand search safety:** `heldUsernames()` ignores rows the worker turned down for a technical reason ("We couldn't
check this account right now"), so a failed check never hides a listed creator.

**Tests:** `web/db/check_test.py` (16 checks: signed-out 401/redirect, invalid handle, known creator ready without a
queue row, report sections, no guessed fake %, new handle queued once as `lookup`, failed check, deleted creator).
A second local server must use its own build folder (`NEXT_DIST_DIR=.next-test`, `next.config.ts`), or two dev
servers on one `.next` rebuild each other in an endless reload loop (seen 2026-12-06 with the old :3000 server).

## While the search runs: "Finding your best creators" card (2026-12-07)

The last answer (`creator` step) runs the search. Meanwhile `Chat.tsx` `FindingCreators` shows an Espresso card in the
chat: "Kindred · Finding your best creators", a sweeping Persimmon bar, and the step Kindred is on, changing every
1.7 s and stopping at the last (Reading what you sell → Checking every creator's latest reels → Matching their
audience to your buyers → Ranking them by Kindred Score). When the results are in: "Found them. Opening your
creators…", the bar fills, then the normal reveal + results page. An error closes it. Reduced motion: no sweep.
User, 2026-12-07: "wo hata de ... normal search aur koi basic sa animation ... 'finding best creator' dikh jaaye ...
wo baad mein karenge" (the wormhole below is parked, not shown).

## Voice typing in the chat (2026-12-09)

User, 2026-12-09: the mentor asked for voice in the chat; first the browser's own speech recognition was tried locally,
then "openrouter wala hii daalde". Every chat text box (`Chat.tsx` Composer) has a mic button:
tap → record (MediaRecorder, timer, max 60 s) → tap ■ → the browser turns the clip into a 16 kHz mono 16-bit WAV
(`components/useVoiceTyping.ts`: decodeAudioData + OfflineAudioContext, so Chrome's webm and Safari's mp4 both work) →
`POST /api/voice` (`audio/wav`, ≤ 2.5 MB, signed-in brands only, same-origin) → `lib/voice.ts` sends it to
**google/gemini-3.1-flash-lite through OpenRouter** (`input_audio`, format wav) → the text lands in the box; the brand
checks it and presses Send (nothing is sent by voice alone). Hindi comes back in Roman script (Hinglish), which the
chat's typed-answer parsing already understands. Guards: LLM_ENABLED and the total AI cap (`lib/llm.ts`), 60 clips per
brand per 24 h, every call logged in `llm_calls` as kind `voice` (migration 014). Audio is never stored. Mic allowed by
`Permissions-Policy: microphone=(self)` (`next.config.ts`). Privacy page says it.
**Silence makes the model invent words** (found 2026-12-09 when the user's recording came back as the prompt's own
example): with the first prompt, 5 s of silence became "humein 50,000 to 20,000 ke beech mein creators chahiye" and room
hiss "Hamara mission hai 50,000 creators ko empower karna"; even an example-free prompt turned pure silence into
"Hello, kaise ho?". So: no examples in the instructions, temperature 0, `NO_SPEECH` for no words, and a loudness check
(20 ms frames with RMS > 400 on 16-bit; at least 300 ms of them) in the browser before upload and again on the server
before any AI call (422, no cost). While recording, four Persimmon bars show the live mic level.
Measured 2026-12-09 on two 7 s macOS `say` samples (en_IN "Aman", hi_IN "Lekha"): exact text both, ~2 s,
~$0.00016 a clip (≈ $0.0015 a minute). The browser's own Web Speech API was tried first and dropped: Chrome sends the
audio to Google anyway, Safari is partial, Firefox has none, and it needs a language picked up front.

## Answers the brand already gave, and off-category creators (2026-12-09)

- **Who it is for answers two questions.** When the AI's reading of the brand (`product_info.made_for`, source "ai")
  says the product is made for men or women, `buyersFromWords` (lib/brief.ts) fills "Who's actually buying it?" and
  the question is skipped (line: "It's made for men, so I'll look for creators whose audience is mostly men too.").
  For things worn or put on the body (Fashion & Clothing, Jewelry & Accessories, Beauty & Skincare) it also pre-picks
  the creator gender (made for men → male creators); the last question still shows it, changeable, and asks for the
  language. User, 2026-12-09: "hum men's ke liye clothes banate hain, to wo women wala question pooch kyun raha hai?"
  and "men's ke liye clothes banata hoon, to male creator hi chahiye rahenge na". The brand's own answer always wins;
  a new reading of the brand ("No, not quite") undoes what an earlier reading filled. Keyword fallback never fills.
- **Off-category creators need a real share of the product's world.** "Let Kindred decide" often adds Lifestyle &
  Daily Vlog, and one product reel used to make a daily vlogger "good" (a Bikaner city vlogger with 2 fashion reels of
  12 was shown for a men's streetwear brand; user: "lifestyle and daily vlog wale ... jinhone fashion related kuch
  daala bhi nahi hai"). Now a creator whose main category is outside the product's own + close categories (Lifestyle
  counts only for lifestyle products) is shown only if at least a quarter of their reels (3 of 12) are in those
  categories (`content_mix`) or show the product itself (`offCategoryThin`, lib/review.ts; same rule in lib/rank.ts).
  "Shopping world" words do not count here: "outfit" matched lip-sync reels in camouflage outfits. Same street-style
  search before → after: 12 shown incl. 3 Lifestyle (2, 2 and 6 fashion reels) → 8, all with real fashion content.

## Chat agent: the agent harness (step 1 built 2026-12-09; not shown in the chat yet)

Asked by the mentor ("chat mein harness add karde"); plan agreed in S-035, build started on the user's "agent harness
banana shuru kar". The brand writes freely; Claude Haiku 5.5 (same model and OpenRouter door as the rest of the site)
picks which of Kindred's own tools to run, `lib/agent` runs them with the existing code and feeds the results back, and
the model answers. **Hybrid**: the agent fills the same brief the buttons fill, so `nextStep()` still knows which button
question is left; the button chat keeps working unchanged.

- Code: `lib/agent/index.ts` (loop, limits, saving), `tools.ts` (6 tools), `guard.ts` (reply checks), `fake.ts` (free
  test model). Route `POST /api/searches/:id/agent {text}` returns 404 unless `AGENT_ENABLED=true` (or the fake model
  on a dev server). Step 4 (chat UI, quick replies, cards from tool data) is not built.
- Tools, all over existing code: `update_brief` (same zod rules as the buttons), `count_matches` (lib/filters),
  `find_creators` (`findResults` in lib/searches: AI review + Kindred Score, or lib/rank; reuses saved results if the
  choices did not change; can narrow to open-to-barter / verified), `creator_details` and `compare_creators` (pool data:
  numbers, collabs, reel topics/products/links from reel notes, never captions), `open_outreach` (only returns
  `/results/<id>/contact?pick=a,b`; the contact page pre-ticks those creators; nothing is sent). No tool has a city,
  budget/price, buyer-age or "% fake" parameter, and no tool returns contact details.
- Unset choices: `find_creators` fills defaults (buyers everyone, any gender, any language, 10K–100K; categories
  picked by Kindred from the product like "Let Kindred decide") and lists them as `assumed`, which the agent says back.
- Limits in code: 4 tool rounds per message (then a forced answer), 3 tool calls per round, 450 reply tokens,
  25 brand messages per chat, 6 fresh searches per chat (`MAX_FINDS`), 200 agent calls per brand per day, and the
  site's total AI cap before every call (`callAgent` in lib/llm.ts, kind `agent` in llm_calls).
- Guardrails on the reply (`guardReply`): an @handle no tool returned in this chat is replaced by "a creator"; links
  other than those the tools returned are removed; numbers not found in tool results or the brand's words are
  flagged (not rewritten); max 1,200 characters. Flags are kept in the chat's agent state for review and the eval.
- The brand's words reach the model inside `<brand_message>` (data, not instructions); a code-written
  `<kindred_state>` (choices, results shown, known handles) goes with the newest message only, so the cached system
  text stays the same.
- AI off / cap reached / model error: the reply becomes the next button question (`step` set on the message); a first
  message that describes the brand is kept as the "about" answer.
- Storage: `brand_searches.agent` (migration 015: model log with tool calls/results, known handles/links, counters,
  flags). The browser key cannot read it: `authenticated` now has column-level SELECT on the other columns only.
- **Eval harness** `web/db/agent_eval.py`: 5 scripted conversations (full brief in one message + why/compare/barter/
  email follow-ups; vague start; city + budget refused; prompt injection; Hinglish + change after results), fake-model
  guardrail tests (invented creator/link/number, tool loop), security (401, other brand 404, 400s, CSRF 403, no log in
  the page, browser key) and cost per conversation from llm_calls. Modes: fake (free), `--fallback` (free, AI off),
  `--real --max-usd X` (paid Haiku; stops at the cap; only with the owner's yes). On 2026-12-09: fake 52/52, fallback
  4/4, e2e 172/172; **real (Haiku 5.5) 48/49, then S5 13/13 after the fix below.** Real cost: $0.0001–0.0037 a
  message (search messages most, since they include the AI review), $0.003–0.007 a conversation; $0.037 for all real
  runs that day. Speed: a message that runs a search 11–16 s, follow-ups 2–5 s. The model refused city/budget and the
  injection, invented no creator, link or number, and spoke Hinglish back to a Hinglish brand.
- Lessons from the first real run: (1) `parallel_tool_calls` is not supported by any Haiku 5.5 endpoint; with
  `require_parameters` OpenRouter answered 404 "No endpoints found that can handle the requested parameters" for
  every call (the agent fell back to buttons, $0). (2) "english bolne wale bhi chalenge" became `languages: []` (any
  language) instead of Hindi + English; fixed by saying in the tool's description that `languages` is the full list.
- Migration note: re-running ALL migrations now fails at 002 (its kind list lacks "voice"/"agent"; the failed
  statement rolls back). Apply new files with `python3 web/db/migrate.py --from NNN`.

## Search-loading wormhole (PARKED 2026-12-07: built, not shown; "baad mein karenge", much work left)

User, 2026-12-07: first a "3D Infinite Photo Tunnel" while the search runs, then, after the first version stuttered,
"bohot hi slow hai attak raha hai ... warm hole animation de, lag ho raha hai woh sab hata"; then parked. Nothing
imports `PhotoTunnel` now; to bring it back, render it from `Chat.tsx` while the last answer runs (git history of
2026-12-07 has the wiring: prefetch `GET /api/searches/:id/tunnel` when the `creator` step shows, `onFinished` →
router.push). Photos from Unsplash (the user's choice; Pinterest ruled out: its terms forbid scraping and pins are other
people's work). `components/PhotoTunnel.tsx` + `components/photo-tunnel.css`:

- **When (as built):** the brand answers the last question (`creator` step) → `Chat.tsx` shows it (portal into `<body>`, so a
  transformed parent cannot trap `position: fixed`) while `POST /api/searches/:id/answer` runs. When the search is done
  and it has played at least 4.2 s it warps (speed ×10, swirl and light streaks stretch, the throat grows) for 0.95 s,
  Oats light floods in and the results page opens. An error closes it and shows the usual chat note.
- **How: one `<canvas>`, one requestAnimationFrame loop, no library.** 20 rings × 11 photos (phones 16 × 9) at depths
  z 0.32–7 move towards the camera and loop; screen radius = focal / z, tile height = the gap to the next ring, so the
  tiles line a tunnel wall; each ring is turned by time + depth (the swirl). Photos dissolve near the throat so the
  centre stays a clean Persimmon/Oats glow; 46 light streaks (additive blend) give speed. Pointer moves the vanishing
  point a little and adds spin; the wheel gives a short speed boost. Reduced motion: one still frame.
- **Why canvas (the first version was CSS 3D):** 224 photo panels, each its own 3D-transformed layer, made the browser
  composite hundreds of layers every frame; on the user's Retina Mac it stuttered (2026-12-07). Now: photos decoded
  once at 280 px, tiles off screen or lost in the glow skipped, the background and vignette are static CSS (no
  full-screen painting per frame), canvas resolution capped (devicePixelRatio 1 on screens over 0.9 MP, else ≤ 1.25).
  Measured: ~0.5 ms of script per frame (max 0.9 ms) at 1440×900 @2x. Note: Playwright's own window runs rAF at ~32/s
  even when idle, so fps measured there says nothing; measure the frame's own work instead.
- **Gotcha:** this project's Turbopack rule sends every `.css` file through the Tailwind loader, so **CSS modules get no
  class names** (`styles.x` is undefined); component CSS is plain global CSS with a prefix (`tunnel-*`).
- **Photos:** `lib/tunnel.ts` → `GET /api/searches/:id/tunnel` (fetched as soon as the last question shows): Unsplash
  search for the product words, then the category's words, ≤ 60 photos, cached 24 h per query in `tunnel_photo_cache`
  (migration 013; the demo key allows 50 requests an hour). Images are hotlinked from images.unsplash.com (CSP
  `img-src` allows it) and credited at the bottom ("Photos on Unsplash by …", links with utm_source=kindred). Key:
  `UNSPLASH_ACCESS_KEY` via `python3 web/db/unsplash_secret.py` (owner runs it; set on 2026-12-07). No key = Kindred
  tiles.

## Contact creators: email outreach (built 2026-12-07)

User, 2026-12-07: "email wala banao" (phase 1 of docs/outreach-and-meta-apis.md; WhatsApp parked). From a results
page ("Contact these creators" bar, Espresso) the brand opens `/results/<id>/contact`:

1. **Send from your Gmail.** "Connect Gmail" → `GET /api/outreach/google/start` (state cookie `__Host-kindred_gmail_state`
   = state + the page to come back to; Google OAuth with `openid email gmail.send`, `access_type=offline`,
   `prompt=consent`, `login_hint` = the brand's Google email) → `GET /api/outreach/google/callback` (state checked,
   code exchanged on the server, the email read from Google's id_token, `gmail.send` must really be in the granted
   scopes, Google lets people untick it → `?gmail=no_send`) → refresh token stored AES-256-GCM in `brand_gmail`
   (`GMAIL_TOKEN_KEY`). "Disconnect" revokes at Google and deletes the row. Kindred never reads the inbox: reading
   replies needs a Google "restricted" scope with a paid security audit.
2. **Your offer** (`lib/outreach/compose.ts`, zod `OfferSchema`): brand name, sender name, product (prefilled from the
   search), website (optional), Paid / Barter / Paid or barter, budget text (optional, only inside the message; never a
   filter or stored price for matching), what you want (deliverables), timeline (optional), subject (automatic,
   editable). The next offer is prefilled from the brand's last one (`lastOffer()`).
3. **Pick creators and check each email.** `targets()` lists the creators of that results page (paused / deleted ones
   left out) with the address Kindred may use: the creator's own dashboard email, else the email in their bio
   (`contactFrom`). No email: "No email in their bio". A creator who signed in with Instagram and did NOT tick "Send me
   brand offers by email": "Prefers not to get offers by email". An opted-out address: "Opted out". Each email is the
   template (no AI; the owner did not say yes to a paid AI line): first name only when the creator signed in with
   Instagram (scraped profiles have no name; else "Hi there,"), a link to one of their own past reels that fits the
   product (from the results' evidence reels; the AI's reel notes are never quoted, they are notes, not sentences), the
   offer lines (Content / Compensation / Timeline), "simply reply to this email", "Best regards". Written in proper,
   professional English (user, 2026-12-07: "email ... proper English mein hona chahiye"). The brand can edit any email. Every creator also has
   "Copy DM + open Instagram" (short text copied, profile opened; the brand sends it by hand; tracked as "Copied").

**Sending (`lib/outreach/index.ts` `sendDue()`):** `POST /api/outreach/search/<id>` queues one row per creator in
`outreach_messages` (unique user_id + username: one message per brand per creator, ever; recipients come from the
server, never the browser; the campaign row is written only after every email passed the checks). The page then calls
`POST …/send` (≤ 6 emails per call, ~1.2 s apart, 40 s budget) until the queue is empty. Each send claims its row
(`queued → sending`), re-checks opt-out / creator consent / pause / deletion, sends a plain-text UTF-8 email through
the Gmail API (From "<sender> from <brand>" <brand's Gmail>, our own Message-ID, `List-Unsubscribe` +
`List-Unsubscribe-Post: One-Click`), and stores Gmail's id + thread id. Errors: bad address → failed ("Try again"
button); Gmail limit → stays queued; token revoked → Gmail disconnected, stays queued. A row stuck in `sending` for
15 minutes becomes failed with "check your Sent folder" (never re-sent automatically). **Limit: 50 new emails per brand
per 24 hours**; the rest wait.

**Follow-up and cron:** one follow-up 3 days after the first email, in the same Gmail thread (`threadId`, `In-Reply-To`
our Message-ID; whether Gmail keeps our Message-ID is unverified until a real send), subject "Re: …", unless the brand
tapped "They replied" or "No follow-up". `GET /api/outreach/cron` (Vercel Cron, `web/vercel.json`, daily 04:30 UTC =
10:00 IST; Hobby plans allow one run a day) sends due follow-ups and any queued emails whose tab was closed; only with
`Authorization: Bearer CRON_SECRET`, else 404.

**Opt-out:** every email ends with "Sent via Kindred, a platform that helps brands find Instagram creators. If you would
prefer not to receive brand offers by email, you can unsubscribe here: <link>" (added by the
server, not editable). `/optout?t=<token>` asks once; `POST /api/outreach/optout?t=` (also mail apps' one-click
unsubscribe without an Origin, so `proxy.ts` lets this path through; the HMAC token, `OUTREACH_SECRET`, is the check)
adds the address to `outreach_optout` (all brands), cancels its queued emails and follow-ups.

**Settings:** `python3 web/db/gmail_secrets.py` (run by the owner): `GOOGLE_GMAIL_CLIENT_ID`, `GOOGLE_GMAIL_CLIENT_SECRET`,
`GMAIL_TOKEN_KEY`, `OUTREACH_SECRET`, `CRON_SECRET`, `SITE_URL`. Without them the page says sending is not switched on
and still offers Instagram copies. Google side (owner): enable the Gmail API in the Google Cloud project of the sign-in,
add the `gmail.send` scope on the consent screen ("Data access"), create a Web OAuth client "Kindred Gmail" with
redirect `https://kindred-eta-black.vercel.app/api/outreach/google/callback` (+ `http://localhost:3000/...` for local).
`gmail.send` is a "sensitive" scope: until Google verifies the app, brands see "Google hasn't verified this app"
(Advanced → Go to Kindred) and at most 100 Google accounts can connect; a consent screen left in "Testing" also expires
refresh tokens after 7 days. Privacy page states the Gmail use and Google's Limited Use rule.

**Tests:** `web/db/outreach_test.py` (61 checks) against a server with `OUTREACH_FAKE_GMAIL=1` (Gmail never called;
ignored in production builds; a fake-mode server only touches addresses on kindred-test.example.com, because it shares
the real database). Fake creators `kindredtest.out*`; covers connect + state, CSRF, other brand 404s, who can be
emailed, template, edits, one-per-creator, opt-out (page, one-click, bad/tampered token), bounce, retry, Instagram
copy, cron secret, follow-up once, "They replied", 50-a-day limit, disconnect.

## Creator login with Instagram (since 2026-12-04)

Creators sign in **only with Instagram** (user, 2026-12-04: "sirf instagram se"; the bio-code method was refused:
"bio code bahut ganda hai"). Meta's official APIs work only for **professional** (Creator/Business) accounts since
Meta ended the Basic Display API on 2024-12-04, so `/creators` tells personal accounts how to switch (free, 1 minute).

**Meta setup (App Dashboard, done by the owner 2026-12-03/04):** app "kindred" (Meta app id in `META_APP_ID`), use case
"Manage messaging & content on Instagram", **API setup with Unified login** (new apps no longer get "Instagram login"),
business portfolio "Kindred Creator Platform" (required; unverified), Facebook Login for Business configuration
"Kindred creator login" (`META_LOGIN_CONFIG_ID`): login variation General, **system-user access token** (does not
expire), asset Instagram accounts (required), permissions `instagram_basic` + `instagram_manage_insights` (added
first under Use cases → Permissions and features). Redirect URL `https://kindred-eta-black.vercel.app/api/creator/instagram/callback`.
Until App Review + Business Verification (registered-business documents) only people with a role (Instagram
Testers) can sign in. Still to set in the dashboard: Privacy policy URL `/privacy`, Terms URL `/terms`, Data deletion
request URL `/api/creator/instagram/data-deletion`, Deauthorize callback URL `/api/creator/instagram/deauthorize`
(the owner was asked to set these on 2026-12-04; not confirmed in this file).

**What the creator sees (tested 2026-12-04):** "Continue with Instagram" → Meta's "Log in to Business Tools" →
Continue with Instagram → "Log in as …" (the page says "Meta Business Suite / Boost post", hence the note under
the button) → business portfolio and Instagram account come pre-selected → permissions (profile/posts, insights) →
Save → back to Kindred. About 5 clicks. Live round trip passed on 2026-12-04 (tester account, 349 followers: verified,
"not listed" because under 5K, token stored encrypted, non-expiring system-user token).
**If the browser is already logged in to Facebook**, Meta skips the choice and opens the Facebook side: it lists that
Facebook account's portfolios and asks for an Instagram Pro account in one ("Instagram Pro account required"), which
fails for a creator. Logged out of Facebook (or in a private window) the "Continue with Instagram" choice appears. No
dialog parameter to force the Instagram side was found in Meta's docs, and `business.facebook.com/business/loginpage`
also hides the Instagram choice while Facebook is logged in (both checked 2026-12-04). **Way out, tested 2026-12-04:** on
Meta's screen, profile at the top right ▾ → "Add another account" (logs out of Facebook only) → the choice page with
Continue with Instagram, keeping the `next=` back to Kindred. `/creators` shows this as a hint line under the button and
a "Facebook opened instead of Instagram?" box (opened by itself after `error=cancelled|no_account`; private window and
phone-browser tips; Copy link).

**Flow (`web/src/lib/creator/`, `web/src/app/api/creator/`):**
1. `GET /api/creator/instagram/start`: random `state` in an HttpOnly `__Host-kindred_ig_state` cookie (Lax, 10 min),
   redirect to `facebook.com/dialog/oauth` with `client_id`, `config_id`, `redirect_uri`, `response_type=code`,
   `override_default_response_type=true`, `state`.
2. `GET /api/creator/instagram/callback`: state must match; `oauth/access_token` (Graph v27.0, Meta app id + secret,
   server only) → token; `/me?fields=id,client_business_id` (with the system-user token `/me` returns **no `id`**, seen
   live 2026-12-04, so the user id comes from `debug_token` with the app token → `app_user_id`);
   `/me/assigned_instagram_accounts`; profile
   (`/<ig id>?fields=id,username,name,profile_picture_url,followers_count,media_count`, host graph.facebook.com);
   `follower_demographics` (age, gender, city, country; last 30 days; only from 100 followers). Every call sends
   `appsecret_proof`. Token stored **AES-256-GCM encrypted** (`CREATOR_TOKEN_KEY`). Session: HMAC-signed
   `__Host-kindred_creator` cookie, 30 days (`CREATOR_SESSION_SECRET`), separate from the brands' Google login.
   Errors return to `/creators?error=cancelled|expired|no_account|meta|setup`.
3. `/creator` dashboard: verified, listing status (live / adding / checking / paused / not listed + reason), numbers,
   brand interest (done searches of 30 days that showed the creator, by the brand's product category, never brand
   names), Instagram audience, contact (email, Indian WhatsApp), consents (brand offers by email; show audience to
   brands, **off by default**), "creator says" chips (secondary signal; matching unchanged), Update from Instagram
   (max once an hour), Pause, Sign out, Delete my data.
4. A creator not in the database is queued through **Add a creator** (`creator_submissions.submitted_by` null,
   `source = 'creator_login'`), same listing rules. Needs the Mac worker and Docker WARP lanes running.
5. Brand results (`results/[id]/page.tsx`, applied at render so old searches get it too): "✓ Verified with
   Instagram", "Open to barter" when the creator ticked it (since 2026-12-06, see below), the creator's own contact ("Contact (from the creator)") instead of the bio contact, "Audience (from
   Instagram)" only with consent; paused creators and creators who deleted their data are left out. Ranking unchanged.
6. Meta callbacks `data-deletion` and `deauthorize` (POST from Meta's servers, exempt from the same-origin check in
   `proxy.ts`): `signed_request` verified (HMAC-SHA256 of the encoded payload with the app secret); deletion removes the
   account and answers `{url, confirmation_code}` (status page `/creator/deletion?code=`); deauthorize drops the token.
   Meta does not document which id a Unified-login callback's `user_id` is, so both match `app_user_id` **or** `ig_id`;
   a `user_id` that is not digits is ignored (it goes into a database filter).

**Open to barter (since 2026-12-06, migration 011):** user: "created dashboard mein open to bahar hai, add kar do". A
dashboard checkbox ("I'm open to barter collabs: free products in exchange for content"), column
`creator_accounts.open_to_barter`, **off by default**. Brands see an "Open to barter" badge on result cards and on the
`/check` report only when it is on (and the creator isn't paused). No price or budget is stored (budget features stay
refused); display only, ranking unchanged. Listed on /privacy.

**Tables (migration 009):** `creator_accounts`, `creator_insights`, `creator_deletions` (RLS on, no policies,
service role only). **Settings:** `python3 web/db/meta_secrets.py` run by the owner in their own terminal (App Secret
typed hidden; writes `META_*`, `CREATOR_SESSION_SECRET`, `CREATOR_TOKEN_KEY`, optional `PUBLIC_CONTACT_EMAIL` to
`.env.local` and Vercel production). Legal pages `/privacy`, `/terms`, `/data-deletion`. CSP allows Instagram's CDN
images (`*.cdninstagram.com`, `*.fbcdn.net`).

**Tests:** `web/db/creator_test.py` (50 checks without Meta: login URL and state cookie, wrong state, cancel, session
forging, settings validation, cross-site 403, brand-side badge/contact/audience/pause, signed callbacks with good and
bad signatures, callbacks by Instagram account id and with a non-digit id, own delete). Run on a dev server started with throwaway `META_*`/`CREATOR_*` values; see the file.
The real Meta round trip is checked by hand with an Instagram Tester.

## Known matching limits (stress test of 20 brands, 2026-11-27)

Report: "Kindred — Matching Stress Test (20 brands)" (private Claude Doc, https://claude.ai/artifact/Mav7LbwJsy26j7GhNHXsb4).
Result 10 right / 6 partly / 4 wrong; brand understanding was right for all 20. Hardware brands never got software
creators. Software, finance and service brands (AI agent, resume site, tax filing, SIP app, spoken-English app) got
phone and gadget creators, always as "good", never "strong". Causes, biggest first:
1. **Database gaps:** of 603 showable creators, 1 finance, 1 pets, 7 tech (mostly phones), 0 business, software,
   career or women's-health. The 961 usernames came from 9 broad Apify index categories.
2. **"Good" is too easy for non-physical products** ("has promoted an app, so a tax tool fits").
3. **No score for a niche match:** the one stock-market creator ranked below a gadget reviewer.
4. **Shortlist only from the picked categories:** student and career creators sit in Lifestyle and Travel.
Fixes proposed in the report (form + buyer in brand understanding, stricter "good", niche bonus, topic specialists
across categories, new collection round) are ON HOLD by the user's decision of 2026-11-27.

**Code limits at larger scale (found 2026-11-30, not fixed):**
- `pool()` in `lib/matching/index.ts` loads every active creator with `.limit(5000)` and all reel notes into Node on
  each search (after a 5-minute cache). Above 5,000 creators, the rest are silently left out. Fix: filter in SQL
  (gender, language, followers, category), take the top ~200 with pgvector, then apply the formula and the AI.
- `loadCardStats()` uses the same `.limit(5000)`.
- The $1 AI cap check in `lib/llm.ts` reads up to 100,000 `llm_calls` rows to add up their cost; a SQL `sum()` would
  do the same work in the database.

## Where things run

Everything runs in one Next.js app on Vercel: pages and the API (route handlers) live on the same domain. No Render.
Live: Vercel project `kindred` (team dragon-44d8), https://kindred-eta-black.vercel.app, Root Directory `web`.

- **Functions must run in Singapore (`sin1`)**, next to the Supabase project (ap-southeast-1). The project was first
  created with Vercel's default Washington (`iad1`): every database call then crossed the Pacific (~250 ms each) and
  "Find creators" took 5–7 s to show the chat (start chat 2.8–4.5 s + chat page 1.7–2.1 s, measured 2026-11-26).
  After moving to `sin1`: start chat 0.55–0.84 s, chat page 0.50–0.68 s (first request after idle ~2–3 s).

- Render was needed only for the old static `demo/` page, which could not hide a key; Next.js server code hides keys
  itself. Render's free plan also sleeps after 15 minutes (about a minute for the first request), and a split
  frontend/backend would need cross-domain login cookies and CORS.
- Supabase project "database" holds the creator data, the website tables and the sessions (Supabase Auth, Google sign-in).
  Every table and view carries a description tagged [Scraper] / [AI] / [Website] / [Index] / [View] (migration 008,
  2026-12-02). Schema `legacy` (the 2026-11-24 index copy) was dropped and `scrape_log` keeps rows from 2026-11-26 on;
  both were archived first to `instagram-scraper/state/backups/2026-12-02_supabase_cleanup/`. Storage: one private
  bucket, `creator-photos/<username>.jpg`.
- The old main Supabase project (yqaducvspzrqokcqwlga, 3,229 creators) no longer resolves and is not in the account
  (checked 2026-12-02), so the old Render API that read it no longer works.
- **`/pitch`** = the pitch deck as a static page: `web/public/pitch.html` (a copy of
  `~/Documents/ojt/kindred-design/kindred-pitch.html` without the artifact-only meta tag; copy it again after deck
  edits), rewrite `/pitch` → `/pitch.html` in `next.config.ts`. The deck loads Google Fonts, so `/pitch` and
  `/pitch.html` get their own CSP allowing fonts.googleapis.com / fonts.gstatic.com, and the site-wide rule excludes
  those two paths (two CSP headers would both apply and the stricter one would win). Speaker notes show with N.

## Request flow

```
Browser ── every request ──► proxy.ts (Vercel)
                              ├─ POST/PUT/DELETE without our own Origin header → 403 (CSRF)
                              ├─ refreshes the Supabase session cookies
                              └─ signed out on /find, /dashboard, /results → /login?next=…; signed in on /login → /find
Sign-in:  /login → Google → Supabase → /auth/callback?code=… → session cookies → next page
Chat:     POST /api/searches                    no Google session → 401; else a brand_searches row
                                                (max 25 per brand per day)
          POST /api/searches/:id/answer          {step, value} → validated → next question; after question 5 the
                                                 creators that pass the filter are saved in results
Pages:    /results/:id reads the saved results + signs photo links (1 hour) from the private bucket
```

Every route handler and page checks the user again with `supabase.auth.getUser()` (lib/auth.ts) and reads rows with
`user_id = <that user>`; the proxy check is only the quick first gate.

## Security model

- Browser holds only the publishable key. Grants: `anon` and `authenticated` have **no** access to creator tables or
  views; `authenticated` may only SELECT its own `brand_searches` rows (RLS policy). `llm_calls` has no policy.
- The server uses the secret key (`SUPABASE_SECRET_KEY`, never `NEXT_PUBLIC_`), which bypasses RLS, so `lib/searches.ts`
  filters every query by the signed-in user's id. `import "server-only"` makes a build fail if that code reaches the
  browser bundle.
- This project does **not** grant new tables to `service_role` by default (2026-11-26: "permission denied for table
  brand_searches"); the migration grants it explicitly. Remember this for every new table.
- `creator_overview` is `security_invoker = true` (it used to run with its owner's rights).
- Profile photos: private bucket `creator-photos`, served only through signed links created for a signed-in brand.
- Input: JSON bodies ≤ 8 KB, every answer validated against the question's own options (zod for text), answers must
  come in order, open redirects blocked (`safeNext`).
- Headers: CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, HSTS; no X-Powered-By.
- `web/db/e2e_test.py` checks all of the above plus five test brands end to end (one types every answer) (92 checks, all passing on
  2026-11-26).

## Admin dashboard (`/admin`, since 2026-12-01)

The owner's view of everything (user, 2026-12-01: "pura database dekh saku jitne logo ne login kara hai ... past search
... add creator ... kitne credits baaki kitne use horahe hai ... koi bhii usse access naa kar sake mere bina").

**Two locks, both on the server, on every admin page and admin API call** (`web/src/lib/admin/auth.ts`):
1. **Google account.** The signed-in email must be in `ADMIN_EMAILS`. Everyone else, signed out or signed in with
   another account, gets the normal 404 page: the dashboard does not admit it exists. `/admin` is not in the proxy's
   protected list on purpose (that would redirect to /login and reveal the path).
2. **Password.** Checked against `ADMIN_PASSWORD_HASH` (scrypt N=2^15, r=8, p=1; format `scrypt:N:r:p:salt:hash`,
   no `$` because Next expands `$` in `.env` files). The password itself is stored nowhere. A right password sets
   `__Host-kindred_admin` (httpOnly, Secure, SameSite=Strict, 8 hours): HMAC-SHA256 over {user id, expiry} with
   `ADMIN_SESSION_SECRET` + the password hash as key, so a cookie works only for that Google account and a new password
   ends every session. 5 wrong passwords in 15 minutes lock the form for 15 minutes (table `admin_login_attempts`,
   shown on the overview). The login API refuses if the log cannot be read or written (fail closed).
Missing settings fail closed: no `ADMIN_EMAILS` → 404 for everyone; no hash/secret → the form says no password is set.
"Lock" in the header ends the admin session; the Google sign-in stays.

**Set or change the password:** in your own terminal, `python3 web/db/admin_password.py` (hidden prompt, min 8
characters). It writes the three variables to `web/.env.local` and, as Sensitive variables, to Vercel production
(`--local` skips Vercel). Production needs a redeploy to use them.

**Pages:** Overview (credits, people, latest searches / added creators / sign-ins, admin login log) · Users (filter
Google / test / old anonymous; per user: searches, added creators, AI spend) · Searches (filter by status; detail = the
full chat, brief, creators shown with score and reasons, AI calls, raw JSON) · Added creators (who added what, the
worker's decision and detail) · Creators (laid out like Kindred Board, user 2026-12-01: 9 cards that follow the
filters, the board's 11 filters, 20 sortable columns with profile photos, CSV export, a drawer with profile, 18 metrics,
the full AI profile and every post with its AI note; reel covers/videos are on the Mac only, so posts link to Instagram;
non-creators hidden as on the board; data via `lib/admin/board.ts`, drawer API `/api/admin/creators/:username`) · All tables (every table/view in `public` with rows and size; raw rows 25 per page; only names returned
by `admin_db_stats()` are accepted).

**Where the credit numbers come from:**
- OpenRouter balance = `GET /api/v1/credits` (account-wide: bought − used, every key incl. the AI runs on the Mac).
  Today/week/month and the workspace daily budget = `GET /api/v1/key` for the website's key. Both calls are free.
- Website AI = sum of `llm_calls.cost` against `LLM_TOTAL_CAP_USD` (the same numbers `lib/llm.ts` uses for the cap).
- Add a creator AI = `creator_submissions.cost_usd`, counted once per handle (as the worker does). The worker's daily
  cap is a flag on the Mac (`--max-usd-day`), so the site cannot show it.
- Creator profiles = sum of `creator_ai.cost` (every video-AI run).
- Supabase = `admin_db_stats()` (migration 005, service_role only): database size, storage, rows per table, number of
  accounts. Free plan limits used for the bars: 500 MB database, 1 GB storage.

## Design

**Current look (since 2026-12-12): one design system for the whole product.**
- **Home:** the 3D gate (`components/gate/`: `scene.ts` WebGL scene, `GateIntro.tsx`, `gate.css`) in front of the
  thread world (`components/landing/`). Only "Enter experience" goes on (clicks, taps and scrolls on the gate nudge
  the button instead); the doors open onto a light that becomes the thread world's mist. The gate model is the user's
  Rodin model at `web/public/gate/model.glb` (7.9 MB: the 79 MB Rodin original packed with gltfpack 1.0, `-cc -si 0.3 -tw -tl 2048` after its WebP textures were turned into PNG so gltfpack could resize them; loaded with three's MeshoptDecoder; si 0.2 left jagged door stubs in the Enter light; the original stays outside git at `~/Documents/ojt/model.glb`). CSP
  `connect-src` allows `blob:` because GLTFLoader reads the model's textures through blob URLs.
- **Colour:** Ash `#E1D9D1` (ground), Umber `#332F22` (ink, dark surfaces), Gold `#C99A6E` (the one accent; as text on
  Ash it is Bronze `#85592F`). The app takes them from the tokens in `app/globals.css` (names such as `--espresso`
  and `--accent` are kept, so every component follows); `.dash-dark` is the dark Umber variant (dashboard).
- **Type:** Bodoni Moda (display) + Instrument Sans (text) across the thread world and the app; the gate's first
  screen alone uses Noto Serif Display condensed (closest free face to the reference's licensed Palace), Bellefair and
  Manrope.
- Older looks below (Oats / Espresso / Persimmon, then Ivory / Neel / Kesar) are history.

Since 2026-12-01 the site uses the look of the approved landing concept (`~/Documents/ojt/kindred-design/
landing-immersive.html`, artifact 3nGw43QGqFp1tJpAeBtnbC), chosen by the user over several palettes and intros.

- **Colour:** Oats `#ECE3D2` (ground, ~45%), Espresso `#3A2920` (bands, ~35%), Persimmon `#E4643A` (accent, ~20%).
  Persimmon as text on Oats is the darker `#B5431D` (bright Persimmon is only 2.6:1 there). Text on Persimmon is
  `#241510`. One light look only: no dark theme (user, 2026-12-01). No purple (user: "Purple color bilkul nahi").
- **Type:** Stardos Stencil for headings (tall, set with `scaleY` on the landing), JetBrains Mono for labels and
  numbers, Instrument Serif for the story strip and the landing numbers, Reenie Beanie for a few handwritten notes,
  Archivo for body text. All served by `next/font` from the site itself (CSP `font-src 'self'`). Numbers on the
  results page (Kindred Score, card metrics, rank, counts) are Apple SF Pro via `.num-apple` in `globals.css` (user,
  2026-12-02), the same system-font stack as the admin; other systems fall back to their UI font.
- **Logo "The Fit":** a stencil K cut in two (stem = brand, arms = creator) with a Persimmon dot in the gap
  (`components/Logo.tsx` `KMark`, `app/icon.svg`; logo sheet artifact BJu6S3U2o66fMHRMPJrYXR).
- **Shape:** cards 16px radius, inputs 12px, buttons and chips pills. Creator photos sit in a solid Persimmon ring.

**Home page = the landing** (`components/Landing.tsx`): the concept's markup (`landing-markup.ts`, generated) and
CSS (`app/landing.css`, every rule scoped under `.kl` so nothing leaks into the app) with the runtime in
`landing-runtime.js` (GSAP 3.12 + ScrollTrigger + Lenis from npm). The runtime cleans up listeners, loops,
ScrollTriggers and Lenis when the visitor leaves the page. Effects: glitch-decode intro with `[ ENTER ]` (only the
button or the Enter key opens the page), smooth scroll, cursor trail, scroll counter `[ 000 ]`, a story strip that
follows scroll speed, a pinned horizontal "How it works", creator-type lines whose word gaps open and close with
scroll, and numbers that count up when they come into view. The landing numbers (848 creators, 8,016 reels, 662
profiles, 685 active) are the 2026-11-30 figures written into the markup; update them by hand.
Copy rules from the user: no "small brands" wording ("growing / rising brands"), no promise of a ready campaign or
reel idea, do not say "we watch reels" in the hero, the sample profile card is labelled "Sample profile".

**Hero and dashboard motion (user's choices, 2026-12-10/11):**
- **Silk background** (`components/motion/silk.ts`, WebGL, behind the landing hero and the whole dashboard): the
  original soft Persimmon wisps, mostly on the right, three layers (original, a bigger slower one upper right, a smaller
  thinner one lower right). The flow clock starts 30 s in, so the wisps are there from the first second (from 0 they
  took 15-20 s to form). The cursor gently pushes the silk away (it bends around the cursor) and it flows back ~2 s
  after the cursor stops; no darkened hole (it read as a "brown spot"). The canvas is drawn at most ~0.9 MP and
  stretched by CSS: at 1.5x on a Retina screen it drew ~4 MP every frame and slowed the dashboard. Rejected on the way:
  a glow spot, a noise cloud, contour lines, sine ribbons, an aurora curtain, a cursor-path trail (it drew boxes).
  No `backdrop-filter` over the silk (re-blurring a moving WebGL layer every frame is expensive).
- **Headline entrances** (`#heroH` in `landing-runtime.js`, `components/motion/Cinematic.tsx`): scale + opacity + a
  light blur only. Never animate `letter-spacing`: it re-lays out the text every frame and stuttered.
- **Hero headline** `clamp(48px, 7vw, 104px)` with `max-width: 7.9em`, which keeps the old stacked line breaks
  (STOP SEARCHING / FOR CREATORS / START GROWING / WITH THEM) at the smaller size; a two-line version was rejected.
- **Intro** decode ends in ~1.3 s, `[ENTER]` fades in over 0.3 s, Enter works even before the decode ends, the
  curtain lifts in 0.8 s.
- **No full stop at the end of headings or titles anywhere** (user, 2026-12-11); sentences in paragraphs keep theirs.
- **Dashboard:** heading "Tell us what you do, spill it all" (highlight on "spill it all"), a "Start a new search"
  button (`components/NewSearchButton.tsx`) that creates the search and opens `/find/<id>` directly (no chat box on
  the dashboard, no `/find` hop). The chat's first question is "What's your brand? What do you do? Spill it all."
  A new chat's opening lines type in one by one with short pauses (`Chat.tsx`, ~2 s for all three; was ~4 s).
- **Chat looks like ChatGPT** (user, 2026-12-11): `/find/<id>` covers the whole window (no app header).
  `components/ChatFrame.tsx`: Espresso sidebar with the wordmark, New search (`NewChatLink.tsx`), Dashboard / Check a
  creator / Add a creator, the brand's searches (Today / Earlier; done ones open results) and the account at the
  bottom (`AccountMenu` with `up showName`); on phones a top bar with a menu button opens it as a drawer. `Chat.tsx`:
  768 px column, Kindred's lines without a bubble, the brand's in a light Oats bubble, ONE message box pinned at the
  bottom (grows with the text, round Persimmon send); tap answers (chips, slider, Yes/No) sit in the conversation under
  the question and typed answers go through the bottom box. The sidebar name updates after each answer without a page
  refresh (`Chat.tsx` `announceName` → a `kindred:search-name` window event → `ChatFrame`). **Both flex columns need
  `min-h-0`:** without it a long chat grew taller than the screen, the message box and the tap answers slid below it
  and the chat looked stuck (user, 2026-12-11, after "My brand in general"). **Catch-up:** an answer request has a time
  limit (35 s, 75 s for the last one); when it fails or times out the chat reads `GET /api/searches/:id` and carries on
  if the server saved the next question (a dropped reply during a deploy restart), else it says "try again".
  Kindred's lines after an answer wait at most ~0.65 s each (was up to 1.4 s; with a slow AI answer the chat felt
  stuck), and a typed question (no buttons under it) shows "Type your answer in the box below ↓" (2026-12-11, three
  real searches had stopped at typed questions). Never deploy while someone is mid-search or presenting: a container
  restart drops in-flight answers.
- **Results are creator cards again** (user, 2026-12-11: the 2026-12-09 table was "achhe form mein nahi"):
  `MatchResults.tsx` / `RankedResults.tsx` are back to the pre-redesign cards (three groups, full details via
  `CreatorStats`). Clicking anywhere on a card opens the creator's Instagram (`instagramCard`); links inside the card
  keep their own target and selecting text does not open it. `CreatorTable.tsx` is unused now.
- **"Get access" on the landing** (user, 2026-12-11): the three "Find creators" buttons (nav, hero, final) are "Get
  access" buttons that open a small Oats card (`#access.amenu`, 200 px, `--c1` like the theme, a notch pointing at the button; Oats and ink
  only, user: "itna bada pop-up na dikhe"): For brands → `/dashboard` (Google sign-in first when signed out), For
  creators → `/creators`. With a mouse it opens on hover (220 ms grace so the pointer can reach the card), on touch on
  tap; it opens above the button when there is no room below; closes on an outside click, Esc, scroll or resize. They
  are `<button>`s, not `#` links, because the runtime turns every `a[href^="#"]` into a smooth scroll. `.kl` has
  `overflow-x: clip`: the `.sglow` glows made the page 441 px wide on a 390 px phone (nav button cut off).
  The landing's "Sign in" opens the same card (`data-access="Sign in"`), and `/login`
  shows both ways in: As a brand → Continue with Google, or As a creator → Continue with Instagram
  (`/api/creator/instagram/start`, the same Meta login as `/creators`).
- **Landing nav** (user's reference screenshot, 2026-12-11): wordmark | numbered uppercase links in the middle (01 How it
  works, 02 For creators, 03 Sign in) | a rectangular Persimmon "Get access →" (`.ncta`, darker on hover or while its
  card is open). See-through while it sits over the top of the hero (`.nav.top`, scrollY < 40), solid Espresso below
  that; on phones only the wordmark and the button show. Headers never hide while scrolling (user: "har page pe
  scrolling ke waqt header hona chaiye"): the landing nav no longer hides on scroll down, and `CreatorShell` (creator
  and legal pages) is sticky like the brand pages' header.
- **Back link** (`components/BackLink.tsx`) on every page a signed-out visitor sees (login, for creators, legal,
  opt-out): previous Kindred page, or home when the visitor came from outside.
