-- "Open to barter" (user, 2026-12-06: "created dashboard mein open to bahar hai, add kar do"): a signed-in creator says
-- they take collabs paid in products (gifting / barter). Off by default; brands see it only when the creator turns it on.
-- No price or budget is stored (budget features stay refused, S-001); it is display-only and never changes ranking.
alter table public.creator_accounts add column if not exists open_to_barter boolean not null default false;
comment on column public.creator_accounts.open_to_barter is 'Creator says they take barter / gifted-product collabs. Off by default; shown to brands only when on.';
notify pgrst, 'reload schema';
