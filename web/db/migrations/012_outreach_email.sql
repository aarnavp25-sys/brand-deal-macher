-- Email outreach from the brand's own Gmail (user, 2026-12-07: "email wala banao"; plan in
-- docs/outreach-and-meta-apis.md, phase 1). A brand connects its Gmail (Google OAuth, scope gmail.send only), writes
-- one offer from a results page, checks one email per creator, and Kindred sends them from the brand's Gmail, paced.
-- One follow-up after 3 days unless the brand marks the creator as replied. Every email carries an opt-out link;
-- opted-out addresses never get an email through Kindred again. Budget text lives only inside the offer message; it is
-- never a matching filter or a stored price for ranking (S-001 refusal stands).
-- Server only (service role); RLS on with no policies. Idempotent: safe to run again. Apply: python3 web/db/migrate.py

-- The brand's connected Gmail. token_enc = Google refresh token, AES-256-GCM with GMAIL_TOKEN_KEY.
create table if not exists public.brand_gmail (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  email         text not null check (length(email) <= 200),
  token_enc     text not null,
  connected_at  timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- One offer (written once on a results page) sent to several creators.
create table if not exists public.outreach_campaigns (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  search_id   uuid references public.brand_searches(id) on delete set null,
  offer       jsonb not null,        -- {brand, sender, website, product, kind: paid|barter|both, budget, deliverables, timeline}
  subject     text not null check (length(subject) <= 200),
  created_at  timestamptz not null default now()
);
create index if not exists outreach_campaigns_user_idx on public.outreach_campaigns (user_id, created_at desc);
create index if not exists outreach_campaigns_search_idx on public.outreach_campaigns (search_id);

-- One message per brand per creator, ever (unique user_id + username): a brand cannot email the same creator twice.
create table if not exists public.outreach_messages (
  id               uuid primary key default gen_random_uuid(),
  campaign_id      uuid not null references public.outreach_campaigns(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  username         text not null check (username ~ '^[a-z0-9._]{1,30}$'),
  channel          text not null check (channel in ('email', 'instagram')),
  to_email         text check (to_email is null or length(to_email) <= 200),
  subject          text not null check (length(subject) <= 200),
  body             text not null check (length(body) <= 4000),
  status           text not null default 'queued'
                     check (status in ('queued', 'sending', 'sent', 'failed', 'replied', 'opted_out', 'copied')),
  error            text,
  gmail_id         text,
  thread_id        text,
  message_id       text,                -- our own Message-ID header, so the follow-up threads for the creator too
  sent_at          timestamptz,
  followup_due_at  timestamptz,         -- sent_at + 3 days; null = no follow-up (instagram, replied, cancelled)
  followup_sent_at timestamptz,
  replied_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, username)
);
create index if not exists outreach_messages_campaign_idx on public.outreach_messages (campaign_id);
create index if not exists outreach_messages_queue_idx on public.outreach_messages (status, created_at) where status = 'queued';
create index if not exists outreach_messages_followup_idx on public.outreach_messages (followup_due_at)
  where followup_due_at is not null and followup_sent_at is null;
create index if not exists outreach_messages_sent_idx on public.outreach_messages (user_id, sent_at);

-- Addresses that said "no more brand offers by email" (Kindred-wide, every brand).
create table if not exists public.outreach_optout (
  email       text primary key check (length(email) <= 200),
  at          timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['brand_gmail', 'outreach_campaigns', 'outreach_messages', 'outreach_optout'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;

comment on table public.brand_gmail is '[Website] A brand''s connected Gmail for outreach (Google refresh token, encrypted; scope gmail.send).';
comment on table public.outreach_campaigns is '[Website] Outreach offers written by brands on a results page.';
comment on table public.outreach_messages is '[Website] One outreach message per brand per creator: email (sent from the brand''s Gmail) or Instagram (copied by hand).';
comment on table public.outreach_optout is '[Website] Email addresses that opted out of brand offers through Kindred.';

notify pgrst, 'reload schema';
