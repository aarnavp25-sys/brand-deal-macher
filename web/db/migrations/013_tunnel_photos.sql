-- Search-loading photo tunnel (user, 2026-12-07: "photo tunnel ... searching time mein"; photos from Unsplash, chosen by
-- the user). Unsplash API answers are cached per search words for 24 hours so the demo key (50 requests an hour) lasts;
-- the images themselves are always loaded from images.unsplash.com (Unsplash requires hotlinking).
-- Server only; RLS on with no policies. Idempotent. Apply: python3 web/db/migrate.py
create table if not exists public.tunnel_photo_cache (
  query       text primary key check (length(query) <= 120),
  photos      jsonb not null default '[]'::jsonb,   -- [{id, raw, color, by, by_url, link}]
  fetched_at  timestamptz not null default now()
);
alter table public.tunnel_photo_cache enable row level security;
revoke all on table public.tunnel_photo_cache from anon, authenticated;
grant select, insert, update, delete on table public.tunnel_photo_cache to service_role;
comment on table public.tunnel_photo_cache is '[Website] Unsplash search answers for the search-loading photo tunnel, cached 24 h per query.';
notify pgrst, 'reload schema';
