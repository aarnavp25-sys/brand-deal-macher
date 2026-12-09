-- llm_calls.kind "voice" (user, 2026-12-09: "openrouter wala hii daalde"): the chat's mic turns the brand's voice into
-- text with Gemini through OpenRouter. Every voice call is logged with its real cost and counts toward the site's
-- total AI cap like every other call. Idempotent. Apply: python3 web/db/migrate.py
alter table public.llm_calls drop constraint if exists llm_calls_kind_check;
alter table public.llm_calls add constraint llm_calls_kind_check check (kind in ('chat', 'product', 'review', 'voice'));
notify pgrst, 'reload schema';
