-- Creator login (user, 2026-12-04: "sirf instagram se, code shuru kar"). A creator signs in with Instagram through
-- Meta's Unified login (Facebook Login for Business configuration, system-user token, permissions instagram_basic +
-- instagram_manage_insights). Only professional (Creator/Business) Instagram accounts can sign in; the bio-code
-- method was refused by the user. Everything here is read and written by the server only (service role); RLS is on
-- with no policies. Idempotent: safe to run again. Apply with: python3 web/db/migrate.py

create table if not exists public.creator_accounts (
  id                 uuid primary key default gen_random_uuid(),
  ig_id              text not null unique,                 -- Instagram professional account id (Graph API)
  username           text not null check (username ~ '^[a-z0-9._]{1,30}$'),
  name               text,
  profile_picture_url text,                                -- Meta CDN link, expires; refreshed on every sync
  followers          integer,
  media_count        integer,
  business_id        text,                                 -- the creator's business portfolio (client_business_id)
  app_user_id        text,                                 -- app-scoped id of the system user (/me id); Meta's
                                                           -- data-deletion and deauthorize calls send this id
  token_enc          text,                                 -- AES-256-GCM, key CREATOR_TOKEN_KEY; null = disconnected
  status             text not null default 'active' check (status in ('active', 'disconnected')),
  show_audience      boolean not null default false,       -- creator's consent to show Instagram audience to brands
  offers_opt_in      boolean not null default false,       -- creator's consent to receive brand offers by email
  offers_opt_in_at   timestamptz,
  contact_email      text check (contact_email is null or length(contact_email) <= 200),
  contact_whatsapp   text check (contact_whatsapp is null or length(contact_whatsapp) <= 30),
  prefs              jsonb not null default '{}'::jsonb,   -- "creator says": {content: [...], languages: [...]}
  paused             boolean not null default false,       -- hidden from brand results while true
  connected_at       timestamptz not null default now(),
  last_login_at      timestamptz not null default now(),
  last_sync_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists creator_accounts_username_idx on public.creator_accounts (username);
create index if not exists creator_accounts_app_user_idx on public.creator_accounts (app_user_id);

-- Audience snapshots from Instagram (follower_demographics, last 30 days). One row per sync.
create table if not exists public.creator_insights (
  id          bigint generated always as identity primary key,
  account_id  uuid not null references public.creator_accounts(id) on delete cascade,
  taken_at    timestamptz not null default now(),
  followers   integer,
  audience    jsonb not null default '{}'::jsonb          -- {age: [[label, n]], gender: [...], city: [...], country: [...]}
);
create index if not exists creator_insights_account_idx on public.creator_insights (account_id, taken_at desc);

-- Data deletion requests (from Meta's callback or the creator's own "Delete my data"), so the status page can answer.
create table if not exists public.creator_deletions (
  code          text primary key,
  username      text,
  source        text not null check (source in ('meta', 'creator')),
  requested_at  timestamptz not null default now(),
  done_at       timestamptz
);

do $$
declare t text;
begin
  foreach t in array array['creator_accounts', 'creator_insights', 'creator_deletions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on sequence public.creator_insights_id_seq to service_role;

-- A creator who signs in but is not in the database yet goes through the same "Add a creator" pipeline. Such rows have
-- no Google user behind them, so submitted_by may be empty and `source` says where the row came from.
alter table public.creator_submissions alter column submitted_by drop not null;
alter table public.creator_submissions add column if not exists source text not null default 'brand';
do $$ begin
  alter table public.creator_submissions add constraint creator_submissions_source_check
    check (source in ('brand', 'creator_login'));
exception when duplicate_object then null; end $$;

comment on table public.creator_accounts is '[Website] Creators who signed in with Instagram (Meta Unified login): encrypted token, consents, contact, pause.';
comment on table public.creator_insights is '[Website] Instagram audience snapshots (follower_demographics) of signed-in creators.';
comment on table public.creator_deletions is '[Website] Data deletion requests of signed-in creators (Meta callback or the creator).';

notify pgrst, 'reload schema';
