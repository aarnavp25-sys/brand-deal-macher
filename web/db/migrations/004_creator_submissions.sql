-- "Add a creator" (user, 2026-11-30): anyone signed in can suggest an Instagram handle. A worker on the Mac scrapes it,
-- the video AI profiles it, and it is listed only if it passes the rules:
--   real creator account (not a shop, page or personal account), public, 5K to 100K followers (user: "5K se neeche
--   nahi"), a reel in the last 45 days, and India-based (user: "sirf Indian"; AI field in_india = 'yes').
-- in_india = 'unclear' goes to 'review' (checked by hand on Kindred Board); review/rejected creators are kept out of
-- brand searches. Idempotent: safe to run again. Apply with: python3 web/db/migrate.py

create table if not exists public.creator_submissions (
  id            uuid primary key default gen_random_uuid(),
  submitted_by  uuid not null references auth.users(id) on delete cascade,
  username      text not null check (username ~ '^[a-z0-9._]{1,30}$'),
  status        text not null default 'queued'
                check (status in ('queued', 'scraping', 'profiling', 'listed', 'review', 'rejected', 'already_listed')),
  reason        text,                                  -- shown to the person who added it
  detail        jsonb,                                 -- worker facts: followers, in_india, account_type, flags ...
  attempts      integer not null default 0,
  cost_usd      numeric not null default 0,            -- AI cost of this creator (OpenRouter), 0 when no AI ran
  claimed_at    timestamptz,
  decided_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (submitted_by, username)
);
create index if not exists creator_submissions_user_idx on public.creator_submissions (submitted_by, created_at desc);
create index if not exists creator_submissions_queue_idx on public.creator_submissions (status, created_at);
create index if not exists creator_submissions_username_idx on public.creator_submissions (username);

alter table public.creator_submissions enable row level security;
revoke all on table public.creator_submissions from anon, authenticated;
grant select on table public.creator_submissions to authenticated;
grant select, insert, update, delete on table public.creator_submissions to service_role;

drop policy if exists "user reads own submissions" on public.creator_submissions;
create policy "user reads own submissions" on public.creator_submissions
  for select to authenticated using (submitted_by = (select auth.uid()));

-- The worker takes up to n queued handles at once. Several people may have added the same handle: all their rows move
-- together. SKIP LOCKED keeps two workers from taking the same handle.
create or replace function public.claim_creator_submissions(n integer)
returns setof text
language plpgsql
security definer
set search_path = public
as $$
declare
  picked text[];
begin
  select array_agg(u) into picked
    from (select s.username as u
            from (select username, created_at
                    from public.creator_submissions
                   where status = 'queued'
                   for update skip locked) s
           group by s.username
           order by min(s.created_at)
           limit n) q;
  if picked is null then
    return;
  end if;
  update public.creator_submissions
     set status = 'scraping', claimed_at = now(), attempts = attempts + 1, updated_at = now()
   where username = any(picked) and status = 'queued';
  return query select unnest(picked);
end;
$$;
revoke all on function public.claim_creator_submissions(integer) from public, anon, authenticated;
grant execute on function public.claim_creator_submissions(integer) to service_role;

notify pgrst, 'reload schema';
