-- Agent harness, step 1 (2026-12-09; user: "agent harness banana shuru kar"). The chat can be driven by an AI agent
-- that calls Kindred's own code as tools (lib/agent). Two changes:
--   1. llm_calls.kind "agent": every agent model call is logged with its real cost and counts toward the site's total
--      AI cap like every other call.
--   2. brand_searches.agent: the agent's side of one chat (model messages with tool calls and tool results, the
--      creator handles the tools returned, counters). Server-only: the browser never gets this column (chatView).
-- Idempotent. Apply: python3 web/db/migrate.py --from 015
alter table public.llm_calls drop constraint if exists llm_calls_kind_check;
alter table public.llm_calls add constraint llm_calls_kind_check check (kind in ('chat', 'product', 'review', 'voice', 'agent'));
alter table public.brand_searches add column if not exists agent jsonb;
comment on column public.brand_searches.agent is
  'Agent harness state for this chat (lib/agent): model messages incl. tool calls/results, handles returned by tools, counters. Server-only.';
-- The browser key never reads brand_searches (every read goes through the server), but `authenticated` had a
-- table-wide SELECT on its own rows. Narrow it to the old columns so the agent log is never readable from a browser.
revoke select on public.brand_searches from authenticated;
grant select (id, user_id, title, status, messages, brief, results, error, ai_cost, created_at, updated_at)
  on public.brand_searches to authenticated;
notify pgrst, 'reload schema';
