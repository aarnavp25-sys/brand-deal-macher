-- Every table and view in the "database" project says what it is for (user, 2026-12-02: organise Supabase).
-- Shown in the Supabase dashboard next to each name. Prefix = the part of the system that owns it:
-- [Scraper] instagram-scraper repo · [AI] ai/ here · [Website] web/ · [Index] Apify username index (input list).
-- Names are unchanged, so no code changes. Idempotent: comments are simply set again.

-- Scraper (written by ../instagram-scraper, logged out, no AI)
comment on table public.scrape_profiles is '[Scraper] One row per creator: exact followers, following, bio, bio links, verified, private. From the logged-out profile page.';
comment on table public.scrape_reels is '[Scraper] One row per reel or post, key (username, shortcode): views, likes (null when hidden), comments, date, music, collabs, tags, location, media file paths.';
comment on table public.scrape_status is '[Scraper] Final outcome per username: done, private, not_found, over_100k, under_min, restricted, not_creator. A username with a status is never scraped again.';
comment on table public.scrape_runs is '[Scraper] One row per scraper run: arguments, lanes and their IPs, totals.';
comment on table public.scrape_log is '[Scraper] One row per Instagram request: lane, kind, HTTP status, bytes, time. Rows before 2026-11-26 (the first full scrape) are archived in instagram-scraper/state/backups/2026-12-02_supabase_cleanup/.';
comment on table public.creator_metrics is '[Scraper] Numbers per creator from the latest 12 non-pinned reels: median views, reach, engagement, reels per week, activity. Made by scrape.py metrics (checked against SQL).';

-- AI profiles (ai/gemini_run.py, Gemini via OpenRouter)
comment on table public.creator_ai is '[AI] One AI profile per active creator, from 12 reels (video + audio): category, niche, language, audience (estimated), brand collabs.';
comment on table public.reel_ai is '[AI] One AI note per reel: topic, products seen, format, on camera, speaks.';

-- Website (web/)
comment on table public.brand_searches is '[Website] One row per brand search: chat messages, brief, frozen results, AI cost.';
comment on table public.llm_calls is '[Website] Every AI call the website made, with its cost. The $1 total AI cap is checked against this table.';
comment on table public.creator_submissions is '[Website] Add a creator queue: handles suggested on the site, processed by worker/creator_worker.py on the Mac.';
comment on table public.admin_login_attempts is '[Website] Admin password attempts, used for the lockout.';

-- Username index (Apify India index: only the usernames are used; it is the scraper's input list)
comment on table public.index_creators is '[Index] Usernames from the Apify India creator index (category, 10K-100K followers): the scraper''s input list. Its numbers are not used.';
comment on table public.index_removed is '[Index] Usernames taken out of the index (shops, foreign, not found, over 100K, not creators), full rows kept.';
comment on table public.index_review is '[Index] Manual review notes on index usernames.';
comment on table public.index_runs is '[Index] One row per Apify index run: category, rows, cost.';
comment on table public.index_creator_categories is '[Index] Apify category tags per username. Not a creator''s category: Kindred uses the AI profile.';
comment on table public.index_category_groups is '[Index] Apify categories mapped to the 9 collected category groups.';

-- Views (read-only shortcuts)
comment on view public.creator_overview is '[View · AI] Scraper profile + metrics + AI profile, one row per creator: the website''s main read.';
comment on view public.creator_card_stats is '[View · Website] The numbers on a creator card: average views, reach, engagement, comments.';
comment on view public.creator_categories is '[View · AI] Each creator with its AI category (main and secondary).';
comment on view public.index_progress is '[View · Index] Usernames collected vs planned, per category.';
do $$
declare v text;
begin
  for v in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'v' and c.relname like 'cat\_%'
  loop
    execute format('comment on view public.%I is %L', v,
      '[View · AI] Creators in the AI category ' || initcap(replace(substr(v, 5), '_', ' ')) || ' (one view per category).');
  end loop;
end $$;

-- Storage: one private bucket, creator-photos/<username>.jpg (profile pictures for the website, signed links only).
