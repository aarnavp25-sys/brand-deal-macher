-- Creators whose Instagram page no longer opens (account renamed, deactivated or deleted after it was scraped).
-- User, 2026-12-12: a judge who clicks such a creator lands on "Sorry, this page isn't available". Rows come from a
-- read-only check of every searchable creator's profile page through the scraper lanes (not found on two lanes).
-- Searches skip these creators and saved results hide them (lib/matching, lib/creator/accounts brandView).
-- Delete a row to bring a creator back.
create table if not exists public.creator_gone (
  username    text primary key,
  checked_at  timestamptz not null default now(),
  state       text not null default 'not_found'
);

alter table public.creator_gone enable row level security;
revoke all on table public.creator_gone from anon, authenticated;
grant select, insert, update, delete on table public.creator_gone to service_role;

comment on table public.creator_gone is '[Website] Creators whose Instagram page no longer opens; hidden from searches and saved results.';

notify pgrst, 'reload schema';
