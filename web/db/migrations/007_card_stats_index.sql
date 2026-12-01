-- Speed up view creator_card_stats (migration 003), read by every search when the creator pool loads.
-- Found 2026-12-01 in the 50-search stress test: the view took 4.6 s alone (avg comments of each creator's latest 12
-- reels, read row by row from the wide scrape_reels table), so 5 searches at once passed the 8 s statement timeout
-- and brands saw "Something went wrong" (43 of 50 searches failed at the categories step).
-- A covering index answers that subquery from the index alone (index-only scan): 4.6 s -> about 10 ms, measured
-- 2026-12-01 after a one-time `vacuum (analyze) public.scrape_reels` run by hand (VACUUM cannot run inside the
-- migration's transaction; autovacuum keeps the visibility map current after that). Adds an index only.
-- Idempotent: python3 web/db/migrate.py

create index if not exists scrape_reels_card_stats_idx
  on public.scrape_reels (username, reel_rank) include (comments)
  where reel_rank between 1 and 12;

