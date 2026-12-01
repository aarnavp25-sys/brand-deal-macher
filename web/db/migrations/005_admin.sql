-- Admin dashboard (user, 2026-12-01: "admindashboard ... password ke bina nhii khulega ... koi bhii usse access naa kar
-- sake mere bina"). Two locks, both checked on the server: the owner's Google account (ADMIN_EMAILS) and a password
-- (ADMIN_PASSWORD_HASH). This file adds the login-attempt log used for the lockout, and one read-only stats function.
-- Neither is reachable from the browser: no grants to anon/authenticated, service_role only.
-- Idempotent: safe to run again. Apply with: python3 web/db/migrate.py

-- Every admin password attempt (right or wrong). 5 wrong in 15 minutes locks the password form for 15 minutes.
create table if not exists public.admin_login_attempts (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  ok          boolean not null,
  ip          text,
  user_agent  text
);
create index if not exists admin_login_attempts_at_idx on public.admin_login_attempts (at desc);

alter table public.admin_login_attempts enable row level security;
revoke all on table public.admin_login_attempts from anon, authenticated;
revoke all on sequence public.admin_login_attempts_id_seq from anon, authenticated;
grant select, insert, delete on table public.admin_login_attempts to service_role;
grant usage, select on sequence public.admin_login_attempts_id_seq to service_role;
-- no policy = no browser access at all

-- Database size, every public table/view with its row count and size, storage use and the number of accounts.
-- security definer so it can read pg_* sizes, storage.objects and auth.users; only service_role may call it.
create or replace function public.admin_db_stats()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  r record;
  n bigint;
  tables jsonb := '[]'::jsonb;
begin
  for r in
    select c.relname, c.relkind
      from pg_class c join pg_namespace s on s.oid = c.relnamespace
     where s.nspname = 'public' and c.relkind in ('r', 'v', 'm')
     order by c.relname
  loop
    begin
      execute format('select count(*) from public.%I', r.relname) into n;
    exception when others then
      n := null;
    end;
    tables := tables || jsonb_build_object(
      'name', r.relname,
      'kind', case r.relkind when 'r' then 'table' when 'v' then 'view' else 'matview' end,
      'rows', n,
      'bytes', case when r.relkind = 'v' then null else pg_total_relation_size(format('public.%I', r.relname)::regclass) end);
  end loop;
  return jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'tables', tables,
    'storage_bytes', (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o),
    'storage_objects', (select count(*) from storage.objects),
    'auth_users', (select count(*) from auth.users));
end;
$$;
revoke all on function public.admin_db_stats() from public, anon, authenticated;
grant execute on function public.admin_db_stats() to service_role;

notify pgrst, 'reload schema';
