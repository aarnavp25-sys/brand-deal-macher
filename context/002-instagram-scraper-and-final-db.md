# Context journal 002 — own Instagram scraper, final creator DB

Continues 001 (which reached 919 lines at S-022). Same entry format as CLAUDE.md.

---

## S-023 · 2026-11-24 → 2026-11-25 · Own scraper built in a separate repo; all 961 scraped; 848 final creators; metrics + dashboard; Supabase reorganised

Asked:
- Plan: "haa ba mujhe bata ki final scrapper kaise banayege saari requirement ke hissab se"; speed: "jo bhi APIFY hai ya jitne
  bhi git pe scraper pade hain, wo bhi kitna time lete hain? ... apan kya-kya kar sakte hain kam time lene ke liye".
- IPs: "Koi to tareeka rahega ... multiple IPs free mein la sakte hain"; "mobile ke hotspot wala bata, ghar ke wi-fi wala
  bata, ... app wala bata, aur docker wala bata"; "Us din maine Docker par sign in kar diya hai. Abhi to apne hisaab se kar
  lein"; "docker pe hi aur rap badha dena" → "Docker mein WRAP ki koi limit hoti hai? ... 20, 25, 30, 40 bana dena";
  "Mac abhi mere hostel ke Wi-Fi se connect hai, to iski IP bhi to use kar sakte hain".
- Repo: "Git pe ek alag se project bana de, repo karke scraper ka, Instagram scraper karke ... Scraper baad mein apan isko
  ismein integrate kar denge"; "haan banana shuru karo ... SUBXVoice mein saari cheezein barabar honi chahiye. Har ek
  cheez accurate honi chahiye"; "haan step 2 chala do"; "haan step 3 chala do"; "jo bhii hota rehega woh batate rehna";
  "aur chaiye toh hostel lane use karna ho toh karna kya hi hojayega block hoke bhi".
- Cleanup/audit: "haan brand deal matcher wala bhi commit kar de ... jo creators ka ab kaam nhii hai unhe database mai se
  nikal de ... aisa naa ho baadmai ki tu kehe ki ye expire hogya"; "ye 31 account ko wapis check kar ... agar woh inactive
  ya creators nhii hai woh toh unhe db se hata de"; "piche 6 mahine mai post na dekh pichle 120 din ke dekh aur agar koi
  post naa ho toh unhe inactive mai daal de ek aur category banake aur aur creator hii nab ho toh unhe db se hata de";
  later "jo bhii creators ki last reels 45 days se phele ki hai unhe inactive wale mai daal de".
- Credits: "mujhe sirf vultr ke credits mil rahe hai toh ye bata kitne lene chaiye aur resaon ktya dena chaiye" → "dollars".
- Metrics: "abhii sirf decide karte hai ki kaise calcutate karega ... kuch bhii karna mat"; then "12 se kam hai toh batao
  ... content type bhii ek colum rakhna aur sath mai ek naya admin dashboard bana de ... last time jaisa fuck up matr karna".
- Final DB: "ye jo purana dashboard tha na 8k kuch wala usse mand karde aur isse hi final db samaj"; "final ye 848 creators
  wala rakhna naaki purane wale"; "jo ye database naam ko project hai usme kya kya hai"; "haa toh isse hi thik kar ye 848
  humare final creators hai isse acche se thik kar aur organise kar".

Done:
- Research: our own Apify runs read back over the API (free): instagram-profile-scraper 400 profiles in 47 s, reel-scraper
  618 reels in 86 s — speed comes from residential IP pools, not code. Free IP options researched (phones as SOCKS5 via
  F-Droid "5G Proxy Pro", USB hotspot, hostel Wi-Fi, Docker WARP, trials); GitHub Actions ruled out (GitHub terms).
- Docker (user installed Docker Desktop): `warp-docker/docker-compose.yml` with `caomingjun/warp`, first 3 then 10
  containers (127.0.0.1:1081–1090), each its own WARP registration (`data1..10/`, gitignored). Distinct IPv6 /64s reached
  by restarting duplicates; 20 restarts of one container showed the BLR WARP pool has only ~12 /64s → ~11–12 useful exits.
- Hostel IP 203.92.58.30 tested direct (WARP app in proxy mode): Instagram 200 with data.
- New repo `~/Documents/ojt/instagram-scraper/` (GitHub aarnavp25-sys/instagram-scraper, PRIVATE): scraper/ moved out of
  this repo (docker data kept, venv recreated with curl_cffi 0.17.0 + imageio-ffmpeg = ffmpeg 9.0); README, docs moved
  ("Own scraper" sections of docs/data-and-matching.md → instagram-scraper/docs/instagram-notes.md; pointer left here);
  git hooks copied (no Claude credit). User chose: private repo, move scraper/, latest 12 = non-pinned, photos grid-only,
  audio + 360p video with ffmpeg.
- Built (user's "haan banana shuru karo"): igs/parse.py, net.py (lanes, adaptive gap, block → docker restart/new IP),
  runner.py (thread per lane, queue, Supabase writes, media queue), media.py (size-checked CDN download + ffmpeg),
  images.py, store.py, metrics.py, scrape.py CLI (migrate/parse-test/lanes/run/media/images/metrics/status), lanes.json,
  schema.sql. Step 0 PASS on saved pages; step 1: 10 creators, 136 requests, 3 min, 0 blocks; step 2: 100 creators,
  1,318 requests, 22 min, 0 blocks; step 3: 851 creators ~3.5 h, 20 login-wall blocks handled; resume run for 31 left.
  Result of 961: 864 done, 57 not found, 28 now >100K, 7 private, 5 restricted.
- Audit: thumbnails + profile pictures downloaded before URL expiry (15,929 + 864); every mp4/m4a probed (10,158 OK);
  raw-vs-DB offline check of all creators (0 differences).
- Committed this repo (f1cacf2: index/, S-021/S-022 docs + journal); `index/review-*.csv` gitignored (real people's
  usernames with judgments; repo is public).
- Removed from work.index_creators into index_removed (with JSON backups in index/backups/): 97 (not found / >100K /
  private / restricted), then 16 "not a creator" after a manual read of the 31 creators with <12 reels (personal accounts,
  a repost page, a meme page, a photo studio, an empty account); their media moved to instagram-scraper/media_removed/.
  scrape_status keeps them (new status not_creator) so they are never scraped again.
- Activity: first a 120-days-any-post rule, then the user's 45-day rule: inactive = newest non-pinned reel older than 45
  days or none (scrape_profiles.last_reel_at, last_post_at, activity). Result 685 active / 163 inactive.
- Vultr: recommended $200 (min $150); user filled the OJT portal form with $215 + the justification text written here
  (GPU for Whisper + Qwen-VL ~$60, Serverless Inference $40, Archival Object Storage $36, VPS $42, buffer $37).
- Metrics: public.creator_metrics (definitions in instagram-scraper/docs/metrics.md) — median views, reach, engagement
  (visible-like reels, `est.` flag), comment rate, reels/week, gaps, viral, collab/tagged share, original-audio share,
  content_format (own_audio/music/mixed), content_topic empty (AI later), fewer_than_12 flag. Python and an independent
  SQL computation must agree before writing (0 differences on 848); hand-computed unit tests in tests/.
- Admin dashboard `instagram-scraper/dashboard/` (stdlib server + one HTML page) on 127.0.0.1:8791: cards, filters,
  sortable table, creator drawer with covers and playable reels, CSV export; checked in Playwright (0 console errors).
- Stopped the old dashboards: admin 8787 (old main DB) and index 8789. Demo 8788 and render 8790 left running.
- "database" Supabase project reorganised in one transaction: old `public` (6 tables + 10 views) → new read-only schema
  `legacy`; `work` (12 tables + 10 views) → `public`; `work` dropped; PostgREST db_schema = "public, graphql_public";
  .env SUPABASE_SCHEMA=public; JSON backup of all 18 tables first (instagram-scraper/state/backups/2026-11-25_before_reorg/).

Did not work:
- `web_profile_info` with `x-ig-app-id` (i.instagram.com and www): still 404 logged out → no one-request profile+posts.
- GraphQL POST to `/graphql/query` returned `"xig_user_by_username": null`; `/api/graphql` works.
- Port 8790 was taken by this repo's `render/server.py` (running since 2026-11-22) → dashboard on 8791.
- macOS bash 3.2 has no associative arrays (dedupe script) → rewritten in Python. `curl --interface en0` could not reach
  the internet while the WARP app ran in full-device mode.
- First SIGINT went to the zsh wrapper, not the Python run; the Python PID had to be signalled.
- Mac WARP app lane (warp0) was skipped in steps 2 and 3 (its /64 equalled a Docker exit's after reconnect tries).
- Bugs found and fixed during the build/audit: Hindi hashtags cut at matras and emoji kept in tags; empty song record
  (title '', id 0) stored as music; reels tab is not newest-first (choose by media-id date, rank by taken_at); collab
  reels shared by two creators overwrote each other (key now username+shortcode; foodwokate re-scraped);
  Store.select paged without ORDER BY and skipped/duplicated rows (552 covers missed; all checks re-run after the fix);
  restricted accounts were treated as blocks and slowed lanes; 3 reels without DASH had no media (progressive mp4
  fallback); a cooling hostel lane kept a finished run waiting 30 min; `status` showed "not yet: −113".
- 06:30 on 2026-11-25: 35 "not_found" confirmations in 3 minutes looked like a soft block, so the run was stopped; it
  was a queue artifact (rechecks go to the end of the queue). Hostel IP confirmed 3 of them.
- An AskUserQuestion about which project to merge into was rejected; the user first wanted to see the project contents.

Established (durable details are in instagram-scraper/docs/instagram-notes.md and docs/metrics.md):
- Logged-out not-found page = HTTP 200, `PolarisErrorRoot` + `"name":"httpErrorPage"`; restricted = real profile title
  but `"xig_user_by_username": null` on any IP.
- Per creator ~14–15 requests; CDN media URLs expire ~35 h–4 days; DASH audio can be shorter than the video (84 reels).
- 57 of 961 index usernames (6%) no longer exist; 28 grew past 100K.

User decided:
- Separate private repo for the scraper, merged into Brand Deal Matcher later.
- Hostel lane may be used even if it gets blocked (pause 30 min instead of stopping).
- Remove unusable creators (97) and non-creators (16) from the DB; inactive = no non-pinned reel in 45 days (kept, marked).
- Final creator DB = the 848 creators (the "database" project, now schema `public`), not the old 3,229 DB; old
  dashboards stopped. Only Vultr credits are available; request $215.
- Content type: format now (own_audio / music / mixed), topic later by AI.

Open:
- Vultr credits approval; then a 50-reel test (Whisper large-v3 + Qwen-VL) on gold creators before any full run.
- fareeha.ganie: active creator but all collabs South African — keep or remove (user to decide).
- Offered: review the other ~817 creators for personal accounts the same way.
- Integrate the final DB into this repo/site (live site still reads old DB yqaducvspzrqokcqwlga).
- Back up instagram-scraper/media (20 GB, single copy on the Mac). Supabase free projects pause after a week idle.
- Docker: 10 WARP containers still running (`cd warp-docker && docker compose stop`). Phones lane never set up.
- Reminders unchanged: rotate Render API key, Apify keys acc14–19, Supabase token; demo video due 2026-11-28.

---

## S-024 · 2026-11-25 → 2026-11-26 · Name Kindred; AI creator profiles from reel videos (Gemini) for all 685 active creators; Kindred Board; AI moved into this repo

Asked:
- "abhii mujhe ye project ke liye naam suggest kar" → "nhii kuch acche naam bata jo sunn ke premium lage" → "tk h kindred final karte hai".
- Website plan only: landing page, Google sign-in, "Find Creators" with question-answer that adapts, then creators ("abhi sirf apan baat kar rahe hain ... kuch bhi karna nahi hai").
- Vultr: "achhe se research kar aur bata ki vulture mein apan kya-kya kar sakte hain, kya nahi"; Haiku: "kya-kya support karta hai aur kya nahi"; cost of frames + transcript for 848 ("captions nahi dekhna hai, hashtag nahi dekhna hai").
- A credits request mail "human ne likha ho waisa".
- "mujhe bata apne pass ek creators ki kyaa kya details hai ... mai last time jaisa fuck up nhii chahta ke tu kahe ye aise ai ne isko aise samaja".
- "open router pe konse konse model hai direct video aur audio lete hai ... best konsa hai"; "gemini 3.1 flash lite kaise rehega sach sach batana haiku ya ye"; dry-run script; "sirf active creators pe kitna aayega"; "batching chal raha hai ya nhi".
- Requirements: category "ekdam perfect ... 12 reels dekhne ke baad hii decision le", male/female/couple, audience for fashion/beauty, "creatory hai ya nhii ya fir random shop hai ya personal account", creator role, "saari language pata honi chaiye"; "ek bubble mat bana dena ki sirf vo yahi karti hai ... agar koi sirf ek hi cheez ke baare mein baat kar raha hai, to usko niche mein daalna"; "main kuchh bhi hardcoded nahi keh raha hoon ... thoda apna dimaag laga ke"; "tere hisaab se set kar de ... baad mein mat kehna ya fuck up hogya".
- Tests: "5 alag-alag creator ka ... poori 12 reels de ... cap 0.2 dollars"; "language jo bhi ho ... identify honi chahiye"; "poora shehar hata de"; "Kam se kam ka matlab yeh nahin ki accuracy ... jahan cost cutting ho paaye"; "12 ke badle 10 kar de ... 5 plus 5, 6 plus 6 ... 4 plus 4 ... last 6 tak aa ja"; "12 vaale ko base kaise le raha hai? Tere ko shor hai tu ki 12 wala sahi hai?" → "haan dono kar, sach wali sheet bana".
- Rules: "caption aur hashtag mat dekha kar" (also for checking); "Fitness Naseem fitness aur comedy dono aana chahiye"; "paanch cheezon se zyada ... Lifestyle ek cheez rakh de"; "expert ya educator tabhi daalna jab uske paas koi degree ho"; "ye cheezein chord bhool ja, tu pehle barabar likh raha tha".
- Matching: "ye score har ek brand ke requirements ke liye alag-alag banni chahiye ... chhanne ke liye tu kaun sa model use karega"; perfume brand vs fashion creator who never promoted perfume, "possibilities ... solutions"; audience-based matching for multi-topic creators ("sirf suggestion hai").
- Run: early stop "jab tak tere ko high confidence na ho, utni reels chalana"; key limit $17 ("Iska matlab ye nahin ki 17 dollar tak poora jaana hai. Ek cap rakh dena"); "ek monitor lagana hai ... Kal subah mera ek iska demo hai live, to please sab kuch sahi karna".
- DB/dashboard: "database pe bhi update karte rahna ... purani cheezein hataana mat, chahe to extra columns"; dashboard name "kind red board" (Kindred Board); "dashboard mein jo-jo creators nahi hain na, unko hata dein".
- Repos: "Scraper mein sirf scraper ... Brand deal matcher mein ye sab daal de"; "haan commit kar de".

Done:
- Name: suggested desi then premium names; the user chose **Kindred** (memory deploy-site-name updated; live URLs not renamed).
- Research (no build): website flow (Next.js + Supabase Auth Google + mostly fixed Q&A with AI follow-ups); Vultr products (Serverless Inference has whisper-large-v3-turbo $0.0000111/s, qwen3-embedding, rerank; object storage, VPS; GPU only if needed; no scraping from Vultr IPs); Haiku 5.5 = text/image/PDF only (docs + OpenRouter list); OpenRouter models with video+audio input: 41 of 472 (35 Gemini), list in scratchpad CSV; credits mail drafted (Vultr $215 follow-up).
- Built `ai/gemini_dryrun.py` (first in the scraper repo as tools/gemini_dryrun.py): prompts, schemas, code counting rules (`aggregate`, `finalize`), 18 self-tests; `docs/ai-profile-spec.md`. Design: per-reel facts by the AI, creator facts counted by code, creator step for judgements.
- Paid tests (Gemini 3.1 Flash Lite, flex, cap each time): interrupted 5-reel test $0.0044; v2 pilot 5 creators × 12 reels $0.068 (8 errors found by checking frames: makeup artist filed Fashion, trainer+client "couple", mother's cooking → "homemaker", Ariel "Other", Vicks Beauty, "fair skin" in looks, confidence always "high"); v3 fixes (bio context per reel, people with roles, owner-only gender, Home & Household, own products vs services, all Indian languages, no city, appearance words stripped) → v3 pilot $0.075 (4 creators; 5th blocked by key limit).
- Method comparison `ai/gemini_compare.py` (5 creators; 1x12, 10in1, 5+5, 6+6, 4x3, 8in1, 4+4, 6in1, 1x10/1x8/1x6): $0.34. Noise run (fresh 1x12 + 4x3) $0.108 (stopped at 3 creators, see below). Hand-checked truth sheet of 60 reels (`ai/state/ai_truth/truth_v1.json`) scored by `ai/gemini_truth.py`: creator level 4x3 46/46 and 27/27, 1x12 45/46 and 27/27, 6+6 44/46, 10in1/1x10/1x8 43/46, 5+5/1x6 42/46, 4+4 41/46, 6in1 39/46; reel level 96–99% for all; self-agreement 1x12 97–99%, 4x3 97–100%. Chosen: 12 reels as 4+4+4.
- Rule changes after the user's corrections (v3.1→v3.4): niche/near_niche/not_niche; Hindi family; low-confidence languages flagged; collabs decided by code from promoted non-own brands; expert shown only with a credential quoted from bio/speech and matching a credential regex (8 creators have one; all checked in their bios); category = subject, comedy/dance style as the reel's secondary_category; main category counted from reel main categories only; Lifestyle when > 5 real (≥2-reel) categories or no leader; 7-creator v3.4 test incl. 2 pure-comedy controls (no Fitness added) $0.088.
- `ai/gemini_run.py`: groups ≤ 18 MB, 180 s trim, early stop after each group, single-reel fallback, resume, spend cap, writes `creator_ai` (json + flat columns), `reel_ai`, view `creator_overview` (`--migrate`, `--flatten`). 12-creator test $0.27. Full run 2026-11-26 01:35–03:05 (three parts: 10 workers, then 20, then resumed after the workspace budget): **685/685 active creators: 662 done, 23 stopped_non_creator (salons, nail studios, shops, brands, restaurant, agency, repost pages), 0 failed, $8.80 stored cost**; 139 need review; categories Lifestyle 133, Beauty 102, Food 100, Fashion 73, Travel 64, Comedy 59, Fitness 46; female 380 / male 242 / unclear 40; main language Hindi family 390, none 93, English 62, Malayalam 21.
- Dashboard → **Kindred Board** (`kindred_board/`, 8791): AI columns, filters, AI profile + per-reel notes in the drawer, CSV AI fields; active by default; the 23 non-creators hidden (kept in DB).
- Moved everything AI out of the scraper repo into this repo: `ai/`, `kindred_board/`, `docs/ai-profile-spec.md`; AI data `ai/state/` (372 MB, gitignored); scripts read the scraper's `igs/store.py`, `.env`, `media/` via `../instagram-scraper` (run with its `.venv`). Verified from the new place (self-test, dry run, truth scoring, resume skip, board + video). Commits: scraper 50b6d6e then 1257bfe (removal, README); this repo 0f67cc3, 0a5f6a3 (not pushed). Memories: examples-mean-principles, no-captions-hashtags.

Did not work:
- My first "$6.5 for 685" was a guess for one request per creator; after switching to one reel per request the estimate rose to $12–13 and I did not say clearly why; the user asked and I explained (instructions repeated per request).
- 12 reels in one request is impossible: Gemini takes ≤ 10 videos per request.
- v3 pilot: @iamasish_tripura 12/12 reels HTTP 402 "requires at least $1.00 in balance for video" (key limit $5, $0.80 left).
- Method test: two flex requests hung ~15 min (one video group, one text-only creator step) → 900 s timeout; later 240 s + retry.
- Noise run stopped instantly then after 3 creators: per-call reserve × parallel calls exceeded the small cap (8×$0.05 > $0.25; later 0.02). Same cause stopped the 12-creator script test at $0.11 (cap $0.30).
- Full-run script first version failed creators that have fewer than 6 reels in total ("only 5 reel notes") → fixed to accept all available reels.
- v3.4 first versions: one-off categories made a Marathi comedy creator "Lifestyle"; counting secondary categories equally made a makeup artist "Fashion" main → both fixed and self-tested.
- I misread the user twice (proposed tips_howto/skill_showcase roles and "creator title"; the user wanted the original roles plus two category rules) and built a truth sheet using captions (user: never use captions).
- Full run: 10 workers ≈ 5 h projected → restarted with 20; **OpenRouter workspace daily budget $5 → HTTP 403 for every request at creator 279/648** (separate from the key limit; S-016 had noted it, I did not check before starting); stopped, user raised it to $12, resumed. One request of 29.2 MB → HTTP 413 "exceeds the 20000000 byte limit for Google AI Studio" (@trivago_expedition_ kept 11/12 reels). PROGRESS lines show a wrong denominator (skipped subtracted twice).
- Prompt caching via cache_control: 25% then 7% cached.

Established:
- Durable details are in `docs/ai-profile-spec.md` (rules, method, run, platform limits).
- Gemini through OpenRouter bills ~66–70 tokens per video second and ~20–25 per audio second; flex endpoints are half price and synchronous; `:batch` (Vertex) may take up to 96 h.
- After the run the OpenRouter key showed no limit (`limit_remaining` null); the run's own cap protected spend.
- INDEX had said the OpenRouter key had ~$0.95; it actually had $14.44 (account $18.50 credits).

User decided:
- Product name Kindred. Model Gemini 3.1 Flash Lite (flex), 12 reels as 4+4+4, accuracy before cost ("jahan cost cutting ho paaye" only).
- Never captions/hashtags, not even when checking; no city/location at all; every spoken language identified.
- Category = what the creator makes content about (gym comedy = Fitness + Comedy); > 5 different things = Lifestyle; niche only for one-topic creators; expert only with a stated degree/certificate; roles stay expert_educator/reviewer/entertainer/lifestyle.
- Early stop for clear non-creators only at high confidence; cap below the key limit.
- AI work and the dashboard live in Brand Deal Matcher; the scraper repo holds only the scraper. Dashboard named Kindred Board, non-creators hidden.

Open:
- Matching on the new data (score per brand, adjacency "never promoted but fits", embeddings, Haiku review; persona idea) is designed, not built; live site still reads the old DB.
- Push both repos (this one is PUBLIC; asked, not answered). Review the 139 flagged and 23 stopped creators (salons: creator or business?). 163 inactive not analysed. @trivago_expedition_ missing reel. User's language check of the 5 pilot creators pending. Fix the PROGRESS denominator.
- Set an OpenRouter key limit again; workspace budget now $12/day.

---

## S-025 · 2026-11-26 · Kindred website built in web/ (Next.js 16 + Supabase): conversational 5-question chat, no sign-in, top 20 by Kindred Score; AI matching built but off

Asked:
- "ab user dashboard banate hain, jahan pe user aaye, login kare, and then usko apne need ke hisaab se creators dekh paaye";
  "backend ka kya ha kuch"; "pheal muje stucture sama complete repo ha kha kya reha ga and request kha sa kasha".
- Wanted (pasted): landing → sign in → chatbot that asks questions → "model ke through database dekh ke ... sahi creators";
  "Purple color bilkul nahi ... AI-generated bilkul nahi"; full end-to-end test with 3-4 brands + security audit + "Ekdum
  complete visual diagram ... anpadh-champda aadmi bhi dekhe"; "Vercel pe frontend ho jaye, Render pe backend ... pehle mere
  ko bata hi de ki kya approach apne hisaab se sahi rahegi".
- "Git pe push karna. Vercel pe abhi deploy mat karna. main wahan se use deploy kar dunga"; "versal pe ek tha. Pehle se maine
  wo delete kar diya. Project naya project banana hai, kyunki purane wale creators nahi lene."
- "Abhi OpenRouter se kuch bhi credits use mat karna"; "abhi tu sirf pehle bana ke de mere ko ek website app ... LLM ko kya
  batana hai, kya nahi karna hai, wo saari cheezein apan baad mein main batata hoon".
- "category select karein ... to wo categories ke saare creators dikh jaayen. Abhi sirf wahi rakh."
- Questions: 1. "Tell me about your brand: What do you make? ... cool way mein", 2. product, 3. "Which creative would you
  like? ... category ke saare", 4. "Who buys it mostly?", 5. female/male creator "with 'Do you have any language
  preferences?'"; "Thoda cool way mein, fun Gen Z likho"; "yeh question-answer type nahi lagna chahiye. yeh conversation
  type lagna chahiye".
- "ek harness bhi daal dena" → "harness ki zarurat hai ya nahi hai?" → "Chal harness jaane de, wo baad mein dekhte hain."
- "Google se sign in ... wo poora option abhi hata de ... Abhi demo ke liye sign in mat rakh."
- LLM: "LLM ko kaise train karna hai"; "pehle bhi chats jab kiye the, tab kya decide kiya tha ... kaun sa model";
  "ye saari cheezein nahi dekhni ... kis umar ka hai ... faltu ka bigaad mat"; "Kaun kharid sakta hai, wo probably brand
  bata dega ... apne paas jo creators ki list hai, unmein se kaun bech sakta hai ... lifestyle creator ... fashion ki cheez
  bech sakta hai ya nahi"; "mere ko ek LLM dhoondh ke aur is pe daal, aur phir mere ko test karke bata".
- Then: "Abhi ke liye ... options se jo last ke creators bach rahe hain, un creators mein se best creators, top 20 ... LLM se
  ekdum hi zyada personalized mat karwa ... brand ke hisaab se candidate score banana hai ... sirf demo ke liye".
- Checks on localhost: a designer's showcase page "creator kam lag raha hai"; a nail-art account "isme yeh aana hi nahi
  chahiye"; "ye dono hi galtiyan thi. baaki saare creators sahi the ... jaldi theek kar de".

Done:
- Architecture (recommended, accepted): one Next.js 16 app on Vercel holds pages + API route handlers; Supabase "database"
  holds creators, website tables and sessions; Render not used (it only hid a key for the static demo/, and its free plan
  sleeps). Choices via AskUserQuestion: Next.js + Supabase, Google-only sign-in (later removed), paywall later, website first.
- web/ created (create-next-app 16.4.6, React 19.3, Tailwind 4); libraries approved by the user: @supabase/ssr,
  @supabase/supabase-js, zod. Read the bundled Next 16 docs first: middleware is now src/proxy.ts; cookies()/params are
  async; the starter's cacheComponents/partialPrefetching were removed (every page reads the session).
- DB (web/db/migrations/001_website.sql, 002_llm_kinds.sql, applied with web/db/migrate.py via the Management API):
  brand_searches (chat, brief, results; RLS: select own), llm_calls (no browser access), explicit service_role grants,
  creator_overview set security_invoker, stray anon TRUNCATE/TRIGGER grants on creator_ai/reel_ai revoked; private bucket
  creator-photos with 662 profile photos (web/db/upload_photos.py). ai/gemini_run.py now creates the view security_invoker.
- Design: Archivo (wide cut for headings), one coral accent #ff5a36 with dark ink text on it, no purple, Instagram
  story-ring around photos, light + dark; landing numbers come live from the DB (598 creators, 18 categories).
- Chat evolved in four steps on the user's orders: 10 fixed questions + brief card + "all creators of one category" →
  5 questions (casual Gen Z copy) with filters (lib/filters.ts, shared by results and a live "N creators fit" count) →
  conversation (lib/conversation.ts: reactions per category, product name echoed, 2-3 short bubbles with typing pauses,
  typed answers to choice questions read with keywords, errors as a Kindred bubble, no progress bar) → results = top 20 by
  Kindred Score (lib/rank.ts).
- No sign-in: login page, Google button and account menu removed; a private anonymous Supabase session is created when a
  chat starts (POST /api/searches in lib/api.ts), never on a page view; Supabase anonymous sign-ins on, 100 new anonymous
  users/hour/IP, email sign-up off, Google off.
- Explained the LLM plan several times; looked up the 2026-11-20 decisions (memory + docs/data-and-matching.md): Haiku 5.5
  via OpenRouter for text, Gemini only for video, embeddings never decided. Fetched OpenRouter prices (free call): Haiku
  5.5 $0.10/$0.50 per M, Gemini 3.1 Flash Lite $0.25/$1.50, GPT-5 mini $0.25/$2.00, Sonnet 5.5 $2/$10.
- AI matching built and left OFF (LLM_ENABLED=false, LLM_REVIEW=false): lib/llm.ts (Haiku 5.5, strict JSON, daily cap,
  every call logged), lib/product.ts (product type, words, same-shopping-world words, made_for, categories), lib/review.ts
  (40-creator shortlist, Haiku reads 12 reel notes per creator: strong/good/weak + why + idea + cited reels; code checks the
  citations; specialists/category/lifestyle groups), web/db/ai_check.py. One paid pilot (men's watch): 5 calls, $0.0055,
  9 s, automatic rules passed.
- Demo ranking lib/rank.ts (no LLM): product relevance 35 (product's own category x1, fixed close category x0.8, Lifestyle
  x0.5, + reels naming the product), audience 15, engagement 15, reach 10, on camera 10, language 5, regularity 4, brand
  ready 3, quality 3; no-relevance creators and portfolio pages never in the top 20. Durable description: docs/website.md.
- Tests: web/db/e2e_test.py (6 test brands incl. one typing every answer, anonymous visitors, security, bundle scan),
  92/92 passing at the end; web/db/test_login.py (one-time sign-in links via admin API for test users on
  kindred-test.example.com). Browser checks with Playwright (light/dark, mobile, console 0 errors).
- Visual diagram published as a private artifact (https://claude.ai/artifact/FNjYEvRJMr9BPb7fq5gvwL, version 3: big
  picture, 21 request steps, security locks, tests); it predates the top-20 ranking.
- Commits pushed to GitHub (public repo): 7e04453 (website; also pushed the S-024 commits 0f67cc3, 0a5f6a3, 54c4707),
  78b57c4 (5 questions), b20f712 (conversation), 1fdb0a2 (no sign-in), 9cf88f8 (top 20 + AI off), 8be9d22 (relevance fix).
  Memory added: deploy-via-github. CLAUDE.md (gitignored) build/run lines updated.

Did not work:
- PostgREST "permission denied for table brand_searches" for the secret key: this project does not grant new tables to
  service_role by default; fixed with explicit grants in the migration.
- Playwright profile locked by a stale Chrome from 2026-11-25 16:27; killed it.
- supabase-js client typed as never (ReturnType<typeof createClient>); fixed with SupabaseClient.
- Plain CSS component classes overrode Tailwind utilities (textarea border); moved them into @layer components.
- Bundle scan "secret key in browser JS" was a false alarm: supabase-js contains the literal prefix "sb_secret_".
- Build failed on stale .next/dev types for a deleted route; rm -rf .next.
- Anonymous session in proxy.ts created accounts on link prefetches: Next 16 strips next-router-prefetch and similar
  headers before the proxy (docs: skipProxyUrlNormalize); moved session creation to POST /api/searches.
- Playwright cannot open file:// pages, so the diagram was published without a local preview.
- Pre-push scan found 4 creator handles in pushed content from S-024 (journal 002, INDEX, ai/gemini_dryrun.py help text);
  the help text was changed to placeholders, the append-only journal was left (2 handles were already on GitHub from S-023).
- AI pilot: the review put outfit reels into "product seen" for a watch (two accounts with no watch in any reel note);
  prompt narrowed and code now verifies cited reels name the product. Not re-run after the fix.
- Ranking v1 rewarded the category label: "All categories" put automobile/dance creators first for a coffee brand, and
  product words like "starter"/"500g" counted; then a nail-art studio and a fashion designer's showcase page reached a
  watch brand's top 20 (user's check). Fixed with product relevance + portfolio exclusion (docs/website.md).
- In one LLM-plan answer I left out the 2026-11-20 decisions (field/account questions, three columns, "no AI = no unchecked
  results"); the user had to ask what was decided before.

Established:
- Supabase "database" project ref rhaqbnvmyjcwgeosltaf: keys default publishable/secret (sb_*) available via
  /api-keys?reveal=true; auth site_url http://localhost:3000, redirect list http://localhost:3000/**.
- Reel notes (reel_ai.note) carry products with item/type/for/brand/level, owner_on_screen, owner_speaks, format,
  sponsored_signs; e.g. "watch" appears in 14 creators' notes, "candle" 17, "protein" 29.
- 30 of 598 creators are portfolio pages (26 beauty/makeup studios).
- OpenRouter: $18.50 credits, $13.85 used before this session's $0.0055 pilot; key has no limit.

User decided:
- Next.js + Supabase on Vercel only; user deploys from GitHub (never CLI); old Vercel project deleted, old creators unused.
- No LLM and no credits until the user explains personalisation; demo = top 20 by candidate score from the chat choices.
- Five questions, casual Gen Z tone, must feel like a conversation; who buys comes from the brand; do not judge age,
  persona or mood; the AI's job later is "who among our creators can sell this product".
- No sign-in for the demo (Google later); harness later.
- A showcase/portfolio page and an unrelated nail-art studio are wrong results; the rest of that watch search was right.

Open:
- User to deploy web/ on Vercel (Root Directory web; NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY); then set Supabase site URL to the live domain.
- Personalisation/AI: user will explain; before switching on, re-run web/db/ai_check.py (the product_seen fix is untested).
- Decide: music-only creators pass every language filter (currently yes). Old Render API still serves the old DB.
- Diagram artifact does not show the top-20 ranking. Test users on kindred-test.example.com exist
  (python3 web/db/test_login.py --delete-all). Scraper repo still 2 commits ahead of origin (not pushed).

---

## S-026 · 2026-11-26 · Kindred live on Vercel (kindred-eta-black.vercel.app) with AI on and a $1 total cap; name question; Singapore region; deck and viva explanations

Asked:
- Deploy: "aap isko Vercel pe deploy karte ho. Mere ko final link de, jo main share kar paaun, to meri mam iska demo le
  paaye ... aur us pe $1 ka cap rakhna. Agar searches ki costing $1 se zyada ho rahi hai, to searches rok dena apne aap
  hi." Picked "AI ON + $1 cap (Recommended)" in a question. Then: "Git pe sab push karne ke baad Vercel pe deploy
  karna, samjha?"
- Presentation: "mujhebye project ka pos banake de abhii presentation hai"; "jaldi bana"; later "pos kya hota hai".
- Viva prep, each answered in chat only (no files): "apna scrapper kaise kaam kara raha hu ekdum details mai bata" →
  "english mai bata sab" → "short nhii ekdum detail"; "ye Instagram block kaise nahi kar raha hai?"; "wrap jo hai, wo
  IPv4 dete hain, aur uska IPv6 kaise ho raha hai?"; curl_cffi / "each request looks like real Chrome ... hinglish mai";
  "apne ko apna kuch ka scraper banane ki need kya padi?"; "website mein jo bhi buttons hain ... uska backend kya hai";
  "problem statement achhe se bata"; "how homegrown startups are there and how many creators are there"; "ai back and
  forth question kaise kar raha hai aur ai ye scroe kaise bana raha hai"; "mujhe apne database ka link de".
- "ek baar dekh aur bata ki website barbar kaam kar rahi hai na"; "find creators likhta hu tab itna time kyu lag raha
  hai load hone mai"; "isme google auth daalne mai kitna time lagega".
- "find creators click karne ke baad user ka naam puchna hai woh daal aur ye bata past hiostory kaise save ho rahi
  hai"; then "haa xhange karde" (push + Singapore region + deploy).

Done:
- /context-read: INDEX matched the code; noted CLAUDE.md said e2e "63 checks" while INDEX said 92.
- Spend cap (commit f520d1e): `web/src/lib/llm.ts` daily cap `LLM_DAILY_CAP_USD` replaced by a TOTAL cap
  `LLM_TOTAL_CAP_USD` (default 1) summed over all `llm_calls` rows, `budgetReached()` stops $0.01 early;
  `createSearch()` in `lib/searches.ts` refuses new chats with 503 when reached. Tested locally with cap 0.005 →
  POST /api/searches answered 503 with no AI call. e2e with AI off: 92/92.
- AI check (paid, approved ~$0.03): `python3 web/db/ai_check.py 1 2 3` with LLM on → 3/3 brands passed the rules,
  $0.0054–0.0055 per brand; the product_seen fix held (watch brand: 1 strong creator, real watch-unboxing reels; outfit
  reels no longer counted). Candle brand had 2–3 stretched picks (bridal makeup artists). One more search driven
  through the API with the rendered results page checked (charcoal face wash): page shows groups, score, why, idea.
- Pushed both repos (brand deal matcher; instagram-scraper's 2 pending commits). Vercel: `vercel project add kindred`
  (team dragon-44d8); root directory `web`, framework nextjs, node 22 set via the REST API (token read from
  ~/Library/Application Support/com.vercel.cli/auth.json, never printed); env vars set via API from web/.env.local:
  Supabase URL / publishable (plain), SUPABASE_SECRET_KEY (sensitive), OPENROUTER_API_KEY (sensitive, production only),
  LLM_ENABLED=true and LLM_REVIEW=true (production only), LLM_TOTAL_CAP_USD=1. Deployed with `vercel deploy --prod` from
  a `git archive HEAD` export in the scratchpad (so only committed files upload). Live:
  https://kindred-eta-black.vercel.app (public, 200, security headers present). Supabase Auth site_url set to it and
  `https://kindred-eta-black.vercel.app/**` added to the redirect list (localhost kept) via the Management API.
  One live AI search (pickle brand) worked. Memory `deploy-via-github` updated (deploy only when asked; push first).
- Deck: Slides artifact https://claude.ai/artifact/Wses6ZjK7eCxJSCZrtoKuV (private; 12 slides: cover, problem, idea,
  4-step flow, data, AI profiles, chat, score formula, real watch result, stack/security/cost, next, live demo;
  Hinglish speaker notes; no creator usernames). Not rendered or previewed by Claude. Slide 7's "212 creators" is a
  made-up example number (said so in its notes). "pos" was taken to mean PPT; the user later asked what POS means.
- Market research for the viva (web search, 2026-11-26): DPIIT-recognised startups ~1.98 lakh (Oct 2025), ~2.23 lakh
  (Mar 2026); ~800 funded D2C brands vs 50,000+ consumer brands (broad, Inc42); ~7.3 crore Udyam MSMEs; Indian
  Instagram creators 18–23 lakh (Kofluence 2025), ~18.9 lakh (HypeAuditor 2026). Vendor numbers are estimates.
- Live health check: pages 200, CSRF 403 for no/foreign Origin, one full live search 22 creators in ~47 s, 40 AI calls
  so far with 0 failures, total spend $0.0433 (≈$0.96 of the cap left); no Vercel error logs in the last 30 min.
- Slow "Find creators" diagnosed: Vercel functions ran in `iad1` (Washington, the default) while Supabase is
  ap-southeast-1 (Singapore); start chat 2.8–4.5 s + chat page 1.7–2.1 s (5–7 s total). Fixed later (below).
- Name question (commit 8b98edb): `lib/brief.ts` new first step `name` (text, max 40) with `TypedName` rule (letters,
  spaces, . ' - only) and `name` in `BriefSchema` (lenient); `lib/conversation.ts` asks it ("First things first, what
  should I call you?"), answers "Nice to meet you, <first name>!", greets a returning visitor "Hey <name>, good to see
  you again." and ends "Here are your top N, <name>."; `answer()` saves it to the Supabase user's
  `user_metadata.name`; `createSearch(userId, brand.name)` pre-fills it (account names, e.g. Google later, taken as
  they are); dashboard says "Hi <name>!". The name is never sent to the AI. e2e gained 7 name checks → 102/102 with
  LLM_ENABLED=false (env override on `npm run start`); `ai_check.py` answers the name first. docs/website.md updated.
- "haa xhange karde": pushed; Vercel `resourceConfig.functionDefaultRegions = ["sin1"]`; redeployed from a fresh
  `git archive` export. Live after: start chat 0.55–0.84 s, chat page 0.50–0.68 s (first request after idle ~2–3 s);
  name flow and "good to see you again" verified live. README (ba03ef4) and docs/website.md (d2bd5e9) record the
  region rule and the AI-on/$1-cap state.

Did not work:
- `vercel git connect` → "You need to add a Login Connection to your GitHub account first. (400)". The Vercel account
  has no GitHub login connection, so pushes do not auto-deploy; deploys are CLI from a git export until the user adds it.
- `vercel link` silently created `.env.local` (a VERCEL_OIDC_TOKEN) at the repo root and appended `.vercel` / `.env*`
  to the root .gitignore; both reverted, the `.vercel` link folder kept only in the scratchpad export.
- Playwright MCP: "Browser is already in use for .../mcp-chrome-..." (another session held it); UI checked by fetching
  the rendered HTML with the API-driven script instead.
- Vercel PATCH with both `serverlessFunctionRegion` and `resourceConfig.functionDefaultRegions` → 400 "Cannot specify
  both"; only `resourceConfig.functionDefaultRegions` worked.
- `vercel logs --since 6h` → Hobby plan keeps runtime logs only ~30 min.
- First e2e after the name step: 9 fails (409) because the test brands' account name "Test Brand 1" has a digit and
  failed the typed-name regex, so they were asked the name; after taking account names as they are: 5 fails (500,
  ZodError at the final `BriefSchema.parse`) because the regex was still in BriefSchema. Fixed by moving the strict rule
  to `TypedName` (typed answers only).

Established:
- Vercel creates new projects in `iad1`; with Supabase in Singapore each DB round trip cost ~250 ms. Region must be
  `sin1` (Project Settings → Functions).
- One AI search = 5 Haiku calls, ~$0.0055, ~45–47 s live; OpenRouter credits 18.5 total, 13.85 used (~$4.65 left) on
  2026-11-26 before the demo searches.
- Live search history is per browser (anonymous Supabase user in a cookie); clearing cookies / another device = a new
  user and the name is asked again. Google sign-in (linkIdentity) is the fix; estimate ~2.5–3 h incl. ~20–30 min of
  the user's Google Cloud Console work; `/auth/callback`, `/auth/signout`, `safeNext` already exist.

User decided:
- AI ON for the demo with a $1 TOTAL cap; searches must stop by themselves when it is reached.
- This time Claude deploys, but only after pushing everything to GitHub first.
- Ask the visitor's name after "Find creators"; move functions to Singapore.

Open:
- Vercel GitHub Login Connection (user, in Vercel → Account Settings → Authentication) to get auto-deploys on push.
- Google sign-in: not started; recommended after the 2026-11-28 demo.
- Deck: the user should page through it (not previewed), share it from the page's Share menu if others need it.
- Tell the demo audience a search takes ~45 s. Anonymous test users and abandoned chats accumulate in the
  "database" project (test_login.py --delete-all removes only the test brands).
- Personalisation of the AI still to be explained by the user. Old Render API still up. Earlier reminders unchanged.

---

## S-027 · 2026-11-27 · Google sign-in, dashboard + name pop-up, AI brand summary, follower slider, Let Kindred decide, richer creator cards; 20-brand stress test (fixes on hold); all live

Asked:
- Data questions: "apne pass kya koi niche creator hai jaise koi sirf watch pe bat karta ho"; "how many creators do we
  have more than 50k"; "apne db mai apne pass user ka kya kya hai".
- "google auth dalna hai google se sign in ke baad hi kuch bhii search kar sakta hai" (home page public; name still
  asked: "Naam phir bhi poochho").
- "Sign in karne ke baad jo ek chatbot aata hai, wo chatbot khulna nahi chahiye ... sirf 'What is your name?'
  poochega ... ek pop-up type ... Sign in ke baad ek user dashboard type bana de"; wording "thoda cool way mein",
  example "Aarnav".
- Account menu: "maine is pe click kara ... ye abhi hat nahi raha". Chat box: "jo chatbot pe box sa aa raha hai na,
  wo hata dein".
- First question: "what's your brand, what is its spirit" → then "What's your brand? What do you make? Spill it" →
  later "What's your vibe hata de question mein se".
- AI summary flow: "apna AI jo samajh raha hai, wo dikhna chahiye ... Is this what you mean?"; one re-explain only:
  "No dega to 'Could you explain it again?' ... pehli baar yahan pe hi samajh jaani hai"; product question only for a
  brand with several products ("resume bana ke deti hai ... usko thodi pooch sakta hai ... which product").
- Followers: "ek range dena hai ... dono side se scroll"; "Slider mein 5K mat rakh, 1K rakh".
- Categories: "hamesha tick hata de ... tu kuch bhi select mat karo ... ek aur option 'let Kindred decide'".
- AI agent search: "tech creators aa rahe the ... phone promote karte hain ya hardware ... check kar ki wo kyun ho raha
  tha" and "kuch bhi change karne se pehle poochna"; then a 20-question stress test and "ek proper report".
- Cards: "followers, average views, reach, engagement, comment ... brand collabs ... bio mein collab email ya number".
- "isko deploy kar de ... jo tu teen suggestions keh raha tha na, wo abhi hold pe rakh ... sakht banana ... ruk".

Done:
- Read-only answers: 167 of 611 active creators are "niche" (topics, not single products; no watch-only creator);
  247 of 848 creators have ≥50K followers (199 showable); auth users 50 (45 anonymous, 5 test), 80 searches, two real
  outside visitors who typed ideas/services rather than products.
- Google sign-in (12bdcbd): restored /login, GoogleButton, browser client from 1fdb0a2^; proxy protects /find,
  /dashboard, /results; anonymous sessions count as signed out; API 401 without Google. The user created the Google
  Cloud project "kindred" (OAuth consent External, published) and the Web client (origins live + localhost, redirect
  https://<ref>.supabase.co/auth/v1/callback) and pasted the id/secret in Supabase; Claude verified the provider via the
  Management API (enabled, id format ok). Deployed, then Supabase `external_anonymous_users_enabled=false`.
- Dashboard + name pop-up (4001473, 1f7a983): sign-in lands on /dashboard (from "Find creators" too); `NamePopup`
  ("Hey there! What should we call you?", placeholder "e.g. Aarnav") until `user_metadata.kindred_name` is set (kept
  apart from Google's `name`); `POST /api/profile/name`; `createSearch` refuses 409 without a name; the chat no longer
  asks it. Dashboard: "Hi <name>!", Start a new search card, 3 numbers, saved searches.
- Fixes: account menu became `AccountMenu` (closes on outside click / Escape / page change) (f05aab4); inner focus
  outline in the chat composer removed (`.composer-input`) (26772b8).
- Brand understanding (27fd584, f2044dc, 3eb1b32): `understandBrand()` in lib/product.ts (one Haiku call: summary,
  kind single|range, product words); steps confirm / more / focus in lib/brief.ts with a branching `nextStep`;
  `MAX_EXPLAINS` = 1 ("Could you explain it again?" then "Got it. This is what we have understood now:" and straight
  on); range brands get "Are you planning to promote a particular product, or your brand in general?"; prompt forbids
  internal words ("single"/"range") in the summary. First question: "What's your brand? What do you make? Spill it all."
- Follower range (4b413bc): step `followers` after buyers; `RangeAnswer` two-handle slider 10K–100K, 1K steps, live
  count; typed ranges ("20k to 50k", "under 30k", "50k+"); `followers_min/max` in `passes()`; ends = no limit.
- Categories (38da2bd): nothing pre-ticked (Lifestyle was always forced before); "Let Kindred decide" below the chips
  (AI main + close categories, said back as "Kindred picked … for you").
- AI agent investigation: both "AI agent" searches were understood correctly; only 7 showable Tech creators (mostly
  phones) and 1 finance creator exist; the localhost search had 10K–50K + Hindi/English, leaving 2 creators.
- Stress test: `scratchpad/hard.py` ran 20 brands through the local chat with AI (cost $0.068) → report doc
  "Kindred — Matching Stress Test (20 brands)" https://claude.ai/artifact/Mav7LbwJsy26j7GhNHXsb4 (verdict, table of 20,
  causes, coverage chart, 5 suggestions). Findings and the hold → docs/website.md "Known matching limits".
- Demo: headless Chrome screenshots of every screen (name pop-up → results) opened in Preview; found the categories
  screen heavy, a red "Nobody fits this combo yet" when nothing is ticked (bug from the no-pre-tick change), and a
  results header line contradicting the cards. Proposed 3 UX fixes — on hold.
- Creator cards (02dc661): migration 003 view `creator_card_stats` (mean_views, avg_comments over reel_rank 1–12,
  bio, bio_links; service_role only, ends with `notify pgrst, 'reload schema'`); `lib/contact.ts` (email, Indian
  mobile, wa.me link from the bio); `components/CreatorStats.tsx` on all three result layouts: Followers · Avg views ·
  Reach · Engagement (est.) · Avg comments · Speaks · Audience · all brand collabs · Contact (from their bio).
- e2e now 125 checks (AI off). Pushed and deployed four times; last deploy = 02dc661, verified live (cards, AI summary
  + Yes/No buttons). Spend: total ~$0.15 of the $1 cap.

Did not work:
- Google login first attempt → Supabase `{"code":400,"msg":"Unsupported provider: provider is not enabled"}`: the user
  had not yet enabled Google in Supabase (first opened the Email provider panel by mistake).
- e2e after Google: 9 then 5 failures — test brands' names "Test Brand 1" have digits (typed-name regex), and the
  regex sat in BriefSchema (500 ZodError at the final parse). Fixed with `TypedName` for typed names only and
  letter-only test names.
- `npx tsc` after restoring /login: TS2344 '"/login"' not in AppRoutes → `npx next typegen` regenerated route types.
- React lint `set-state-in-effect` on the account menu's close-on-route effect → keyed open state by pathname instead.
- Migration 003 applied but PostgREST answered 404 until `notify pgrst, 'reload schema'`.
- Demo run: final step 500 — Mac network blip ("LLM review failed: fetch failed" ×4, then Supabase fetch failed);
  retry succeeded. Not a code bug.
- Playwright MCP stayed locked by another session all day; screenshots via headless Chrome instead.
- A test brand ("brand1") showed the name pop-up live: it simply never had a name saved (e2e uses brands 2–7).

Established:
- Supabase Google provider and anonymous sign-ins are set in the dashboard / Management API; anon-off needs ~10 s to
  apply (one anonymous user slipped in and was deleted).
- Results are a snapshot: searches saved before 02dc661 show "-" for avg views, reach, avg comments, contact.
- Bios: 116 of 848 have an email, 91 an Indian mobile number, 42 a WhatsApp link.
- Showable creators by category (603): Lifestyle 126, Food 92, Beauty 87, Fashion 67, Comedy 58, Travel 58, Fitness
  41, Music 23, Automobile 17, Tech 7, Parenting 7, Gaming 6, Home & Household 5, Jewelry 3, Decor 2, Finance 1,
  Sports 1, Pets 1.

User decided:
- Google sign-in required for everything but the home page; the name is still asked once, in a pop-up after sign-in,
  never in the chat; after sign-in the dashboard, never the chat.
- AI summary + confirm, one re-explain only; product question only for brands with several products; nothing
  pre-ticked in categories, "Let Kindred decide" offered; follower slider in 1K steps.
- Cards show followers, avg views, reach, engagement, avg comments, languages, brand collabs and bio contact.
- ON HOLD (2026-11-27, "abhi hold pe rakh ... baad mein discuss"): the 3 UX fixes (categories screen, merging buyers +
  followers + gender/language, results header line) and making the AI stricter (stress-test suggestions).
- Ask before changing anything in matching ("kuch bhi change karne se pehle poochna").

Open:
- The hold list above; ask before starting any of it.
- Optional: overlay live card numbers on old saved searches (offered, not answered).
- Contact is free for every signed-in brand until a paywall exists.
- Old Render API, key rotations, scraper backups: unchanged reminders.

---

## S-028 · 2026-11-27 → 2026-12-01 · Demo video (Remotion + ElevenLabs voice); Gamma PPT prompt; creator sign-up, Meta API, Vultr and scaling plans; "Add a creator" built and live; landing-page concepts (Oats, glitch-decode intro)

Asked:
- Video: "mere ko 1-3 minute ke andar tak ka ek demo video type bana ke de ... 100 Mb ke andar ka ... premium-looking";
  "Motion designer graphic type wala banana"; on the first example (a home pickle kitchen): "waise examples bhi mat de.
  Aisa example deke tu shock kar raha hai ... startup start mein start kara"; "Ek achhe se script bana aur video bhi saath
  mein bana"; "ElevenLabs pe paste karne ke liye mujhe script de"; "downloads mein ElevenLabs se hai, to tu usse le le.
  ye aur kar bana ke de mere ko final video"; "kidhar hai video".
- PPT: "best ppt kaise bana sakte hai saare website check kar ... git pe bhii dekh"; then "gamma se ppt banani ...
  ekdum best prompt de ... interactive animation wali asthethic aur cool ppt".
- Creators: "agar kissi instagram creator ko mere platform mai sign up karna hoga toh woh kaise karega uska data apan kaise
  scrap karege phir uski ai profiling kaise karege"; "meta instagram api wala kaise kar sakte hai"; "zaroori nahi hai na ki
  agar koi creator apne account se sign in bina kare, bas apni creator ID daale"; agreed two paths: "Add a creator ...
  koi bhi aake ek creator add karke jayega" and "creator login ... analytics ... preference".
- Infra: "vultr ke 350$ credits mile hai ... jo abhii vercal pe deploy hai usse vultr pe karna chaiye ya nhii"; storage
  growth "step by step"; "jab hum data scrap karte hai toh kya hum usse direct mac ke badle vultr par daalde"; "exactly
  hum isse kaise rakhege jab isse scale karege ... saari possiblities dekh ke".
- Build: "minimum creators 5K se neeche nahi hona chahiye aur sirf Indian hona chahiye ... Pehle sirf ek 'Add a Creator'
  wala bana ... creator wala ... banane se pehle rukna"; "isse site pe live karde mai usme jaake creator daalte hu";
  "maine creator daala, dekh worker ne kya kiya"; then about one listed creator: "isko nikal de datbase se".
- Landing page: "landing page ... interactive ... color ka ratio ... 45%, 35%, aur 20% ... pehle template bana ke dikha";
  "premium color ... ye purple, orange, ye sab nahi, aur AI-generated nahi lagna chahiye"; then a reference site
  (an immersive studio's site with a name intro + "[Enter]"): "starting mai unki website ka naam aata hai ... enter dabane
  ... cursor kahi bhii jaaye uske piche ek trail ... colours 1. oats, expresso, persimmon 2.ink,lilac,cherry red ... trail
  uski honi chaiye jo sabse kaam use hua ho"; "oatmeal wala color finak kar ... kindred aise jackpot ki tarah reveal ho";
  sent a screen recording of the reference intro: "usme dekh starting kaise aararaha usme aisa dekh aur bana";
  "enter pe box mat rakh"; "enter ka color oat wala rakh jab woh cursor enter pe aaye ... dono mai bracket persimmon".

Done:
- /context-read (2026-11-27): INDEX matched the code (one file not named in INDEX: `web/src/lib/matching/index.ts`).
- **Demo video** (project `~/Documents/ojt/kindred-video/`, outside git, Remotion 4.0.547 + React 19, approved by the
  user with Remotion chosen over Playwright + ffmpeg). Choices asked (AskUserQuestion): Remotion, text + music, creator
  side shown WITHOUT a "coming soon" label, nothing blurred.
  - Example brand: one fictional startup "Glow Theory" (vitamin C serum), run as a real live search on
    kindred-eta-black.vercel.app as test brand 97 with `scripts/live_search.py`. The final step took 10 s and cost $0.0063.
    Results: 22 shown (6 specialists, top scores 85/81/79/78), 40 checked, 18 hidden.
  - Scenes, all motion graphics, recreated in React with the real data:
    - hook, problem, AI-era solopreneurs, pain, reveal
    - 4 demo steps in a browser frame with cursor
    - under the hood: 848 creators, 15,750 reels, 8,016 AI-watched reels, 662 profiles
    - creator side, outro
  - Music: Mixkit track 568 (4:46 deep house, Mixkit free licence, no credit needed).
  - Script files: `SCRIPT.md`, `kindred-video-script.txt`, `kindred-voiceover-elevenlabs.txt` (349 words).
  - The user's ElevenLabs mp3 (2:12.5, voice "Hope - upbeat and clear") went into `public/voice.mp3`. Paragraph starts
    were found from the pauses (ffmpeg silencedetect, cross-checked sentence by sentence). Each paragraph plays 12 frames
    after its scene starts. Scenes were lengthened where the voice was longer: problem, results, under the hood. Visuals
    were retimed to the words, for example the "Kindred Score" callout lands when it is spoken.
  - Final file: `out/Kindred-Demo-Video.mp4`, 2:25.6, 1080p30, 33.5 MB, normalised to -15 LUFS. Copied to
    `~/Downloads/Kindred-Demo-Video.mp4` for the OJT portal upload.
- **PPT:** researched Gamma, Canva, Beautiful.ai, Pitch, Copilot, reveal.js, Slidev, Marp and Presenton, and recommended a
  Claude-made deck. The user chose Gamma, so a 14-card "Paste in text" prompt was written (Kindred design direction,
  real numbers, creator side marked "next phase"), with Gamma settings and embed tips.
- **Plans only, nothing built:**
  - creator sign-up (bio code vs Meta Instagram Login)
  - the full Meta API flow (endpoints, token exchange and refresh, App Review)
  - Vultr use: keep Vercel; use Vultr for an Object Storage backup, an always-on worker VPS and embeddings; check the
    credit expiry first
  - storage measured and a step-by-step plan (below)
  - "scrape straight to Vultr": route A = Mac downloads and uploads to the bucket; route B = Vultr pulls from the CDN,
    untested
  - a staged scaling architecture (jobs table, Mac and Vultr workers, hot/warm/temp storage, pgvector, stages to 1 lakh+)
  - the code limits at scale went to docs/website.md
- Creator-side design agreed (two paths) → docs/product-design.md "Creator side"; memory `creator-side-two-paths` saved.
- **"Add a creator" built** (details in docs/website.md "Add a creator"). User rules: 5K–100K followers, India-based
  (`in_india = yes`; `unclear` goes to review).
  - Website:
    - migration `web/db/migrations/004_creator_submissions.sql`: table, RLS own rows, `claim_creator_submissions(n)`
      with SKIP LOCKED
    - `web/src/lib/creators.ts`: handle cleaning (profile links accepted), 5 a day, known accounts answered at once,
      in-flight handles ride along, `heldUsernames()`
    - `UserError` moved to `web/src/lib/errors.ts` to avoid an import cycle
    - `/api/creators` (GET, POST), page `/add-creator`, component `AddCreator.tsx`
    - header link, dashboard card, `proxy.ts` PROTECTED list
    - brand search (`pool()`) leaves out `review`/`rejected` handles
  - Worker `worker/creator_worker.py` (status|once|watch, `--no-ai`, `--lanes`, `--max-usd-day`).
  - Kindred Board: "Add a creator" panel with Approve/Reject (`POST /api/submissions/decide`; Origin + `X-Kindred-Board`
    header).
  - Scraper repo: `scrape.py run --min-followers N` adds the status `under_min` (never stored); schema check constraint
    updated with `scrape.py migrate`.
  - Tests:
    - the worker rules agreed with `isCreator` on all 848 creators (0 mismatches)
    - free real scrapes: a 100K+ account was rejected and nothing stored; a missing handle and an inactive creator were
      rejected; one listed creator passed up to AI with `--no-ai`
    - the e2e suite has 17 new checks, **142/142 pass**
  - Commits: `914bde2` (this repo, pushed) and `379f4f9` (scraper, pushed). Deployed with `vercel deploy --prod` from a
    `git archive` export (deployment kindred-px3fx5dou, Ready), and checked live signed out and signed in.
  - Worker started on the Mac: `watch --every 30 --max-usd-day 0.5 --lanes warp1..warp10`.
- Live test by the user (4 handles):
  - a dental-care educator (28.7K, Fitness & Wellness): listed, $0.0177
  - a cricket-history creator (14.1K, Sports, niche): listed, $0.0187. Before it the DB had 1 Sports creator.
  - a movie fan page: rejected, no reel in 45 days, no AI cost
  - a local dance/event creator (13.9K, Music & Dance): listed, $0.0146. The user then ordered it removed. Its rows were
    backed up to `instagram-scraper/state/backups/2026-11-30_removed_<handle>/rows.json` and deleted from `reel_ai`,
    `creator_ai`, `creator_metrics`, `scrape_reels` and `scrape_profiles`. Its bucket photo was deleted, its media moved
    to `media_removed/`, `scrape_status` set to `not_creator` and the submission set to `rejected`.
- **Landing-page concepts** (`~/Documents/ojt/kindred-design/`, outside git; the real site is untouched):
  1. `landing-concept.html` → artifact https://claude.ai/artifact/Qq7PtQYgiuo4V5RkSNGpJj (Spruce / Ultramarine / Oxblood
     palettes at 45/35/20, "Try it" demo, sticky how-it-works). Superseded.
  2. `landing-immersive.html` → artifact https://claude.ai/artifact/3nGw43QGqFp1tJpAeBtnbC (v6 published):
     - GSAP 3.12.5 + ScrollTrigger, Lenis 1.1.13
     - cursor trail on a canvas in the 20% colour
     - scroll effects: word reveals, parallax cards, scrubbed statement, counters, horizontal pinned "how it works",
       scaling accent block, scroll-velocity marquee, nav that hides on scroll down
     - intro history: counter + rising KINDRED → slot-machine reels ("jackpot") → finally a glitch decode copied from
       the user's recording of the reference intro (letters appear in random order as mirrored or shifted shards and
       symbols, lock in about 3 s; small 000→100 counter; then `[ ENTER _ ]`)
     - Oats palette made final
     - Enter: the box removed (it was the focus ring from auto-focus); now oats, with brackets turning persimmon on
       hover/click (saved locally as `preview.html`; NOT published, see below)

Did not work:
- Remotion's bundled chrome-headless-shell hung on "Waiting for root component to load" (even for an empty composition);
  `--gl=swangle|angle|swiftshader` did not help. Fix: `remotion.config.ts` → `setBrowserExecutable` = the installed
  Google Chrome.
- Headless-Chrome screenshots with `--virtual-time-budget` showed GSAP intros half-done (counter 100 but no letters);
  real-time checks over the DevTools protocol (Node 24 built-in WebSocket, `scratchpad/cdp*.mjs`) showed they worked.
  Playwright MCP was again "Browser is already in use" all session.
- FreePD (public-domain music) is closed. Mixkit list HTML put the mp3 links next to the wrong titles; durations were
  checked with ffmpeg instead.
- `brand_searches?select=…,chat` → HTTP 400 (no such column).
- The first claim-function draft locked rows after picking handles (could hand the same handle to two workers);
  rewritten with SKIP LOCKED inside the subquery.
- An e2e page check failed on "@instagram" because React renders `@<!-- -->instagram`.
- The first worker draft could have decided from an old `scrape_status` row when the scraper did not run (lanes down).
  Fixed: only rows with `finished_at` after the batch start count.
- Concept page: a `.why` class inside the demo card clashed with the `.why` section (big sage boxes); fixed.
  The first jackpot reel widths took the widest random letter; fixed with an absolutely positioned ghost measured after
  fonts load. At 1440 px "KINDRED" overflowed; size reduced.
- The reference site could not be read: WebFetch returned only text, and headless Chrome showed "Error creating WebGL
  context" (the site is Nuxt + Lenis + WebGL). The user's screen recording was used instead. The filename has a U+202F
  narrow no-break space before "PM", so plain paths failed; a glob worked.
- Artifact publish of `landing-immersive.html` v7 failed 3 times: "timeout of 15000ms exceeded" (artifact-type
  lookup). Stopped retrying; the user was told and a local `preview.html` was opened.
- `vercel link` in the export folder wrote `.env.local` (a token) and changed `.gitignore` there; deleted before deploy.

Established:
- Storage on 2026-11-30:
  - media 21.68 GB for 848 creators (25.6 MB each): mp4 18.38 GB, m4a 2.68 GB, jpg 0.62 GB
  - every `.mp4` already contains its audio, so `.m4a` is a duplicate (about 12%)
  - the Mac has 228 GB with only 43 GB free
  - the Supabase "database" DB is 108 MB of the 500 MB free plan (`scrape_reels` 61 MB; ~127 KB per creator, so ~4K
    creators fill the free DB)
  - creator photos 3.8 MB for 662
- Meta Instagram API (docs, 2026):
  - business login: short token 1 h, long token 60 days, refresh after 24 h
  - scopes `instagram_business_basic` and `instagram_business_manage_insights`
  - `follower_demographics` needs 100+ followers and lags up to 48 h
  - `views` replaced plays/impressions (Apr 2025)
  - `media_url` is omitted for reels with copyrighted/licensed audio (the docs' changelog dates the newer wording
    2026-07-30)
  - public use needs Business Verification, then App Review
- Vultr promo credits can expire (30 days to 12 months, depending on the offer); destroying a server stops billing,
  stopping it does not.
- Vercel Hobby is for non-commercial use (Pro is needed once Kindred charges).
- One "Add a creator" check takes ~4.5–6.5 min (scrape ~2 min on 10 Docker lanes, metrics ~30 s, AI ~2–3 min) and costs
  ~$0.015–0.019 when the AI runs.
- Starting Docker Desktop also brought up other projects' containers (35 running on 2026-12-01, incl. "frontend-proxy",
  "load-generator").

User decided:
- Video: Remotion; text + music, then the ElevenLabs voice added; creator side shown without a label; real creators
  unblurred; examples must be startup-type (no home-kitchen example).
- PPT: Gamma, from the prompt given.
- Keep the site on Vercel (no move to Vultr).
- Creator side: two paths. "Add a creator" now, open to anyone signed in. Creator login later, and the user wants to
  discuss it before it is built. Min **5K** followers, **India-based only**.
- "Add a creator" went live; the worker runs on the Mac.
- One listed creator removed by hand (no rule given yet).
- Landing: earlier "no purple/orange" was replaced by the user's own palettes. **Oats · Espresso · Persimmon final**;
  intro = glitch decode like the reference; Enter oats, brackets persimmon on hover/click.

Open:
- Publish `~/Documents/ojt/kindred-design/landing-immersive.html` as v7 of artifact 3nGw43QGqFp1tJpAeBtnbC (failed on
  timeouts). Then, only with the user's OK, port the landing to the real site. That also means re-colouring the app
  (logo, buttons, chat) to Oats.
- Offered: a design audit of the concept (padding findings) — not answered.
- Creator login (phase 2): talk to the user first.
- Running on the Mac:
  - worker (pid 65880 on 2026-12-01)
  - local LLM-off prod server on :3000 (an old 2026-11-27 server on :3000 was killed)
  - Kindred Board :8791 (restarted with the new code)
  - Docker WARP
- Not done (only planned):
  - Vultr: credit expiry check, Object Storage backup of the 20 GB media, worker VPS, WARP-on-VPS and CDN-download tests
  - drop the duplicate `.m4a`
  - move raw JSON out of Postgres
  - fix the `.limit(5000)` code limits
  - incremental refresh
  - Meta App Review
- Unchanged from S-027: the on-hold UX and matching fixes, the old Render API, key rotations.

---

## S-029 · 2026-12-01 · Landing finished (scroll effects, stencil type, sample profile, 6 sections); logo "The Fit"; landing ported to web/ as the home page; app restyled to Oats/Espresso/Persimmon; deployed; pitch decks; OJT logbook

Asked:
- Landing: "scrolling ke waqt ginne effect add kar de"; the user's 2026-12-01 desktop screen recording ("woh wala effect bhii
  add karde"); "pages thode kam karde"; a photo of tall stencil type ("waise add kar"); "first page pe instagram user hai
  woh hata de"; "handwritten font"; "intro mai jo kindred hai uska bhii font change karde"; "niche ready aaraha hai woh
  hat jana chaiye"; "ready pe click ... woh bhii click ho jata hai"; "100 hata de"; "2026 india bhii hata de".
- Copy: "for small indian brands ye cheap lag raha hai ... growing brands"; heading "difficult to find creators ... apne
  hisaab se soch"; "nahi followers count real reels ke badle ... every analytics ... side pe"; "ready campaign idea mat
  likh"; "brands ko actual mein need hai ... hassle".
- Layout: "fonts bahut chhote ... boxed kar"; "stop searching ek line mein for creators ek line mein"; "enter dabane ke
  badle cursor aa raha hai"; "instagram profile ... arrow dikha ke engagement real views"; marquee "everyone get started
  a startup ... so this is our website ... font mono ya classic"; "So we built Kindred ... sirf Kindred persimmon";
  "page 2 aur page 3 interchange"; "last mein ... anaya ke badle profile"; "top 20 creators"; "active creators";
  "what we do ke badle ... creator types ... same animation"; numbers "8016 reels deeply analysed by our system ... 12
  hata ... 100K hata"; "counting effect ... jab mai us page pe aau tab hi"; "mono mein kar"; "848 wala text change kar".
- Logo: "ek accha sa logo bata kindred ke liye" → "haa bana ke dikha".
- Real site: "jab koi sign in karega ... dashboard ... isske hisaab se set kar"; "abhi hii karde aur vercel pe deploy kar
  aur saari cheeze git pe push aur commit karde"; then "orange bahut zyada lag raha hai ... oat mil bhi to hona hi
  chahiye theme, bhool mat use baar baar"; "sign in kar dete to kindred ka logo kyu aa raha hai, woh logo hata de";
  "abhi bhi kindred ke bajoo mein logo dikh raha hai".
- Pitch: a 7-slide Gamma prompt ("teachers aur companies ... fund karega"), then "paid scraper costly bhi the aur exact
  ... de bhi nahi raha tha"; then "tu banake de saare animations ... static site naa ho"; then "ppt toh poori static hai
  aur ... site khol di ho ... site aur ppt alag honi chaiye".
- OJT logbook PDF: fill Day 1 from 2026-09-01 to 2026-12-02, 9:30 AM to 7:30 PM, department Computer Science
  Engineering, designation GenAI, Monday to Saturday; 1 Sep–15 Nov "research kari, alag alag cheeze try kari"; typed font.
- Git: "jitni bhi cheezein ... site pe changes ... check kar git pe push aur commit kar de".

Done:
- /context-read at the start: INDEX matched the code; S-028 context files were uncommitted (committed later as cea48a3).
- **Landing concept** (`~/Documents/ojt/kindred-design/landing-immersive.html`, artifact 3nGw43QGqFp1tJpAeBtnbC, v7 → v29;
  v6 backup `landing-immersive.v6-backup.html`):
  - From the user's screen recording: a creator-types section in big uppercase lines whose word gaps open and close with
    scroll (words are translated by weights driven by a smoothed scroll position; they stop when scrolling stops).
  - Fixed `[ 000 ]` scroll counter bottom right; numbers count up from 0 when the numbers row comes into view (GSAP
    `toggleActions: restart`), not tied to scroll.
  - 8 sections → 6: hero, story strip, How it works (pinned horizontal, 3 panels), Creator types + numbers, For
    creators, Start (Persimmon block, keeps the 45/35/20 ratio).
  - Type: Stardos Stencil (intro KINDRED, hero, creator-type lines, scaleY ≈1.2), Reenie Beanie handwritten notes,
    JetBrains Mono (How heading, tags, labels, creators section), Instrument Serif (story strip, numbers).
  - Hero: "001 — Built for India's rising brands", "STOP SEARCHING / FOR CREATORS. / START GROWING / WITH THEM." in four
    lines; a sample creator card ("Your next creator", Fit 84, avg views, engagement, brand deals, "Sample profile")
    with handwritten arrows "real views / true engagement / past collabs" in a side column.
  - Story strip: "Everyone's starting up. · You've built the product. · But which creator will sell it? · Scrolling
    won't tell you. · So we built *Kindred.*" (only "Kindred." Persimmon).
  - Pain row above How it works, struck through on scroll: "Hours of scrolling Instagram · Guessing from follower counts ·
    DMs that go nowhere".
  - Numbers: 848 creators, 8,016 reels deeply analysed, 662 profiles ready for brands, 685 active creators.
  - Intro: "Loading/Ready" label, 000→100 counter and "2026 · India" removed; only the [ENTER] button or the Enter key
    opens the page.
- **Logo "The Fit"**: stencil K in two parts (stem = brand, arms = creator) with a Persimmon dot in the gap; logo sheet
  artifact BJu6S3U2o66fMHRMPJrYXR (Design canvas). Later removed from every visible place except the favicon, by the user.
- **Port to the real site** (user approved via AskUserQuestion: landing as home page, Oats light only, GSAP + Lenis OK):
  - `npm install gsap@3.12.5 lenis@1.1.13` in web/.
  - `web/src/app/page.tsx` → `components/Landing.tsx` (client; markup from `landing-markup.ts`, CSS `app/landing.css`
    scoped under `.kl` by a generator script, runtime `landing-runtime.js` with full cleanup on leave).
  - `layout.tsx`: next/font for Archivo, JetBrains Mono (`--font-jbmono`), Stardos Stencil, Instrument Serif
    (`--font-kserif`), Reenie Beanie; `themeColor #ECE3D2`, light only.
  - `globals.css` tokens → Oats palette, dark theme removed, `.display` = stencil; `.btn-primary` Espresso,
    `.btn-accent` Persimmon; signed-in header an Espresso band; dashboard hero card Espresso.
  - Durable description → docs/website.md "Design" (rewritten).
  - Checks: `tsc` clean, `npm run build` ok, e2e 142/142 three times (AI off), screenshots signed in (test brand),
    real mouse clicks on [ENTER] at 1710/1440/390 on localhost and on the live site.
  - Commits pushed: cea48a3 (S-028 context), 35325f5 (new look), 3bd693a (Espresso back), 12fb074 (no K mark after
    sign-in), b4470f9 (no K mark in landing nav). Each deployed from a `git archive HEAD` export
    (`vercel link` → delete `.env.local` → `vercel deploy --prod`); last deployment kindred-izv9wuve2, Ready.
- **Pitch**: Gamma prompt `~/Documents/ojt/kindred-design/gamma-prompt-7-slides.md` (7 slides, site colours, real
  numbers, placeholders for market size/price/funding; slide 5 problem → fix table incl. paid-scraper gaps). Then a
  Slides-type deck artifact 4q4ZuszYy2PZ79at3GGpgj (superseded). Then an own interactive deck
  `~/Documents/ojt/kindred-design/kindred-pitch.html` → artifact Rkm1s5SHLZbWarR8KZLVsq: 1600×900 stage scaled to
  the window, ←/→/click navigation, per-slide drawn diagrams, counting numbers, score bars, presenter-stepped slide 5.
- **OJT logbook**: `~/Downloads/OJT Logbook - filled.pdf` from `~/Downloads/OJT Logbook.pdf` (90 pages, day pages
  8–83 = Day 1–76; supervisor pages untouched; learner details left blank). PyMuPDF + pypdf installed in the
  scratchpad venv (user approved). 76 days Mon–Sat, 2026-09-01 → 2026-12-02 with 4 holidays (2 Oct, 20 Oct, 9 and
  10 Nov) to fit 76 pages. 16 Nov onward from this journal; earlier days from the user's one-line summary. Every
  section 3–4 lines; date without weekday; model names only where an LLM ran in the project.
- Git check at the end: both repos clean and equal to origin/main.

Did not work:
- Mid-session the Mac had no internet (curl to google.com timed out, even unsandboxed); headless tests hung ~60 s on
  the Lenis CDN. Fixed in tests by blocking unreachable URLs over CDP; the Artifact tool still worked.
- First manifesto render: the global `.nums span` rule hit the word spans (tiny scattered words). Fixed: `.nums .n span`.
- After stretching KINDRED with `scaleY`, its box covered [ENTER]: text cursor, clicks never reached the button. Fixed with
  `pointer-events:none` on the word and `z-index` on the button.
- Remotion's bundled ffmpeg has no `fps`/`tile` filters; frames were taken one `-ss` at a time.
- A headless test script read `process.argv` heights as strings (`top + H` concatenated) and looped past the 300 s
  timeout; TaskStop also killed the shared test Chrome.
- First live Enter test "failed" at 1710: the test clicked before CSS/intro finished; waiting for the intro bar fixed it.
- Tailwind's `--font-mono`/`--font-serif` collided with next/font variable names; renamed to `--font-jbmono`/`--font-kserif`.
- The first app restyle made buttons and the dashboard card Persimmon; the user said Espresso had disappeared.
- The Slides-type deck: animations only play in Present mode and its cards looked like the website; the user rejected it.
- A bar-chart SVG path in kindred-pitch.html was generated with hundreds of repeated points; replaced with 4 bars.
- Write to the logbook entries file was refused once ("modified since read"); moved the old file aside and wrote anew.

Established:
- Persimmon #E4643A as text on Oats is 2.6:1; text uses #B5431D (~4.3:1).
- next/font serves all fonts from the site, so the CSP stays `font-src 'self'`; GSAP/Lenis from npm need no CSP change.
- The landing numbers (848 / 8,016 / 662 / 685) are hard-coded in `landing-markup.ts` (2026-11-30 figures).
- Screenshots with the test brand created 6 empty chats in that test account.

User decided:
- Palette rule for every screen: Oats 45 / Espresso 35 / Persimmon 20; Espresso visibly present, Persimmon small accents
  only ("bhool mat use baar baar"); memory `oats-espresso-persimmon-ratio` saved.
- No K mark anywhere visible (header, chat, landing nav); favicon still has it (not asked).
- No "small brands" wording, no ready campaign/reel idea, no "we watch reels" in the hero; sample card labelled.
- Pitch must look like a presentation, not the website, and must move.
- Logbook: Mon–Sat, no weekday names, no coding-assistant mentions; LLM names only where used in the project.

Open:
- Confirm the 4 logbook holidays and the research-phase wording with the user; 2 Dec entry was written a day ahead.
- Pitch placeholders: name, college, market size + source, price, target, funding, contact.
- Favicon still shows the K mark; Kindred Board/admin not restyled.
- Old items unchanged: creator login discussion, Vultr, `.m4a` cleanup, `.limit(5000)`, S-027 on-hold list.

---

## S-030 · 2026-12-01 · Admin dashboard (/admin, Google + password), AI category only, Kindred-Board-style Creators page, "fit only" matching with evidence cards, 50-search stress test (outage + 3 bugs fixed)

Asked:
- Admin: "abhii jo site hai na usme ek admindashboard daalde jo password ke bina nhii khulega aur usme mai pura
  database dekh saku jitne logo ne login kara hai woh dekh saku past search dekh saku aur sath kissi ne add creator
  kara hai woh bhii dekh saku mujhe exactly dikhe ki kitne credits baaki kitne use horahe hai sab ... dhyaan rakhna koi
  bhii usse access naa kar sake mere bina"; then "8 characters kar" (password minimum); "mujhe acche se bata mai
  terminal mai jaake kya karu".
- Fonts: "admin dashboard mai jitne bhii fonts hai usse mono mai karde aur numbers ko classic mai karde", then "font ko
  apple wale mai change kar de", then "numbers ko bhii same font mai karde".
- "creators mai tune jo purana local host pe admin dashboard tha uske jaisa karde" (= Kindred Board, 8791).
- "<creator> hai usse automobile mai kyu rakha hai" (a creator handle, removed: public repo), then "apify ne jo tag diye hai usse mat rakh apne ai profile jo
  tag diya hai usse hii final rakh aur db update karde sab kuch dekh ke".
- "agar mai koi tech creator search karta hu na tab 2 hii creators kyu dikhta hai ... top 10 creators ko rank karke
  dikha koi bhii aaye toh atleast thode bohot creators dikhe", then the correction: "10 creator ka matlab ye nhii hai
  ki tujhe 10 laane hi hai agar woh fit hai brand ke liye toh hi dikhana aur real idea hai na usse hata de bas reason
  de ki isne phele ye ye reels banayi hai aur ye ye colab hai ... aisa naa ho baadmai 10 creators ke chakkar mai tu
  kaam ke bina wale dikhaye".
- "50 search kar jo complicated searches ho skate hai ... field ke searches karna ki jisme creators kam ho ... acche se
  report bana"; then "haa bug fix kar de aur report poori kar"; "kya karna chaiye"; "kya aya report mai".
- Last: "tk tune jo kaha woh kar aur thin fiels wale ko rehne de jab results mai kam creators ho toh koi cools sa
  message aaye ki ye get this soons aisa aaye".

Done:
- /context-read at start: INDEX matched the code (S-029 state, repo clean, :3000/:8788/:8791 + worker running).
- **Admin dashboard** (durable description: docs/website.md "Admin dashboard"; commits 6bb177b, 5366647):
  - Lock = owner's Google account (`ADMIN_EMAILS`, everyone else 404, /admin deliberately not in proxy PROTECTED) +
    password (`ADMIN_PASSWORD_HASH` scrypt, `ADMIN_SESSION_SECRET`); cookie `__Host-kindred_admin` 8 h HMAC bound to user
    id; 5 wrong tries / 15 min lockout logged in new table `admin_login_attempts` (migration `005_admin.sql`, also
    function `admin_db_stats()` service_role only). Code: `web/src/lib/admin/{auth,data}.ts`, `app/admin/**`,
    `app/api/admin/{login,logout}`. Password script `web/db/admin_password.py` (getpass, writes `.env.local` + Vercel
    production Sensitive vars via `vercel env add --force --sensitive --project kindred --scope dragon-44d8`).
  - AskUserQuestion: user chose "Google + password" and "type the password myself in the terminal". User said "haa" to
    adding the second Google account; `ADMIN_EMAILS` = both of the user's Gmail accounts (in .env.local + Vercel only).
  - The user ran the script in the VS Code terminal (screenshot: 3 Vercel vars set). Live login confirmed by a "right"
    row from a Mac browser IP in the login log.
  - Pages: Overview (OpenRouter balance via `/api/v1/credits` + `/api/v1/key`, site AI vs $1 cap, Add-a-creator AI,
    video-AI cost, Supabase size meters), Users, Searches (+ full chat detail), Added creators, Creators, All tables.
  - Tests: scratchpad `admintest/check.py` 44 lock checks (signed out, other brand, wrong/right password, CSRF, forged and
    stolen cookie, lockout) pass in dev and production build; e2e gained an admin-lock section.
- **Admin fonts:** mono + Instrument Serif numbers (a19f531) → SF Pro text (a8fb1d1) → SF Pro numbers too (50dcf7b).
  `.admin-ui` rules in `web/src/app/globals.css`.
- **Creators page like Kindred Board** (d4ef8bc): `lib/admin/board.ts`, `app/admin/creators/{CreatorBoard,CreatorDetail}.tsx`,
  drawer API `/api/admin/creators/:username`, CSV `/api/admin/creators-export`. Reel covers/videos are Mac-only, so posts
  link to Instagram. Profile photos from the private bucket (664 creators have one).
- **AI category is the only category** (c17982e): the "Category" column came from Apify index tags
  (`index_creator_categories` → `index_category_groups`); 281 of 662 profiled creators (42%) had an Apify tag matching
  neither AI category (one creator: Apify "Biking" → Automobile; AI: Lifestyle + Fashion). Migration
  `006_ai_categories.sql`: dropped the 9 Apify `cat_*` views, created `creator_categories` + 18 `cat_<slug>` views on
  the AI categories (cat_automobile 21 rows, 19 primary). Admin board + Kindred Board (server.py, index.html; restarted
  with the scraper venv) now show AI category only. Raw index tables kept. Durable rule: docs/ai-profile-spec.md;
  memory `ai-category-final`.
- **Matching, step 1 ("at least 10")** (1d7690e): `MIN_SHOWN`, `widen()`, `unmet()` in `lib/matching`; weak AI fits
  filled a "More creators to consider" group. Replaced the same day after the user's correction.
- **Matching, step 2 ("fit only", evidence cards)** (c786bcb): weak never shown; review prompt no longer asks for a
  reel idea, `why` = past reels + brand work; cards list "Reels they already made" (topic + Instagram link, from
  `reel_ai.shortcode`) via `FitReel`/`FitReels`; code-only ranking shows only product-linked creators (rel ≥ 0.2);
  "Only N fit well right now" line; `cleanWhy()` strips "R3"-style reel ids. Memory `fit-only-no-filler`.
  Durable: docs/website.md 5d/5e.
- **50-search stress test** (report: private Claude Doc "Kindred — 50-search stress test",
  https://claude.ai/artifact/MRzr1VwXaXmGqcxqZmmHQi; runner + briefs + outputs in scratchpad `stress50/`): 50 briefs
  through the real chat with AI on (local dev server on :3100, code = live), thin fields first. Verdict 20 right, 20
  partly, 10 wrong. AI cost $0.16 (site total $0.34 of $1), 11.3 s per search.
  Fixes from it (19cfd5a, deployed): covering index `scrape_reels_card_stats_idx` (migration 007; view
  `creator_card_stats` 4.6 s → ~10 ms after a one-time manual `vacuum (analyze)`), `pool()` shares one in-flight load;
  `lib/product.ts` drops language-only product words; `widen()` no longer loosens language; widened creators only fill
  a list up to 10. Durable: docs/website.md 5f.
- Every change above: tsc + eslint clean, e2e (last run 171/172), pushed, deployed with `git archive HEAD` from the
  repo root → `vercel deploy --prod` (last deployment kindred-ivv7t396x, Ready, 2026-12-01).

Did not work:
- First Vercel deploy attempt archived only `web/`: "The specified Root Directory "web" does not exist". Deploy must
  archive the whole repo (Root Directory is `web`).
- Playwright MCP browser was "already in use" by another session; screenshots were taken with a small Node CDP script
  driving headless Chrome (`scratchpad/admintest/shot.mjs`), cookies supplied by the Python test client.
- First stress run: 43 of 50 searches failed with 500 at the categories step: `card stats: canceling statement due to
  statement timeout` (5 concurrent cold `pool()` loads, each running the 4.6 s view). Second and third runs: 22 then 8
  searches failed with 401 "Please sign in with Google": repeated magic-link sign-ins for test brands hit Supabase's
  auth rate limit; fixed in the runner by signing each test brand in once and running 1–2 at a time.
- The runner's `exec` of e2e_test.py overwrote `HERE`, so the first outputs landed in `web/db/out` (moved out, never
  committed).
- A migration file with `vacuum` cannot run through migrate.py (transaction); vacuum was run once by hand, file holds
  only the index. Splitting the SQL on ";" broke on a comment containing ";".
- The first "at least 10" design padded results with weak and loosely related creators; the user rejected it.
- A test search through the AI chat flow first stalled at the "confirm" step (AI flow asks confirm/focus); the runner
  now answers whatever step the chat asks.

Established:
- OpenRouter: `GET /api/v1/credits` (account: bought $18.50, used $14.24 on 2026-12-01) works with the normal key;
  `/api/v1/key` gives the key's daily/weekly/monthly use and the workspace daily budget ($12).
- Next expands `$` in `.env` files, so hash formats must avoid `$` (admin hash uses ":").
- Supabase role `authenticator` has statement_timeout 8 s; `anon` 3 s; `service_role` none set.
- Searchable pool on 2026-12-01: 600 creators; main-category counts Tech 7, Parenting 7, Gaming 6, Home 5, Jewelry 3,
  Home Decor 2, Sports 2, Education & Finance 1, Pets 1 (9 of 18 categories under 10).
- The AI review's "good" accepts any scene where the product "could fit" (gym reel for a pickleball paddle, family reels
  for funeral services): the main cause of wrong results in thin fields. Creators with no speech pass every language
  choice (Tamil saree brief got Manipuri lip-sync creators).
- The live Mac worker grabs e2e test handles within 30 s, so the e2e check "another user adding a handle ... rides
  along (queued)" fails now and then ("scraping" instead of "queued"); not a site bug.

User decided:
- Admin: two locks (Google + password), password typed only by the user; minimum 8 characters; both Gmail accounts
  are owners; admin text and numbers in Apple SF Pro.
- A creator's category is the AI profile only; Apify tags are never a category (memory `ai-category-final`).
- 10 is a target, not a quota; show only real fits; cards show past reels + collabs, never an invented reel idea
  (memory `fit-only-no-filler`).
- Thin-field creator collection: not now ("thin fiels wale ko rehne de").
- Go ahead with my recommendations 2–4: stricter "good fit" (needs evidence), music-only creators pass language only
  when the brand picks no language, and a friendly "coming soon" message when few creators fit ("koi cools sa message
  aaye ki ye get this soons").

Open:
- Implement the three approved changes in `web/src/lib/review.ts` (stricter good: product or shopping-world reel, or
  ≥25% reels in the product category; generic scenes not enough), `lib/filters.ts` (no-speech creators only when no
  language chosen; the chat's live count uses the same rule), and `components/MatchResults.tsx` / `RankedResults.tsx`
  (coming-soon message when 0–few fit). Re-run 8–10 stress briefs (~$0.05) from scratchpad `stress50/`, then e2e,
  push, deploy.
- Recommendation 6 (proof reels ordered so the first one makes the case) not done.
- Report comment in the doc asks the user to confirm the stricter rule (now approved in chat).
