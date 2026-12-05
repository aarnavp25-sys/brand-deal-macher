-- "Check any creator" (user, 2026-12-06: "agar koi bhii aaye aur creator ka user name daale toh usse uske engagment aur
-- saari cheeze dikh jaaye past collab aur sab aur sath mai usko fake followers aur woh sab bhii dikhe").
-- A brand types a handle on /check; a handle Kindred doesn't have yet goes through the same worker as "Add a creator"
-- (scrape -> numbers -> video AI), so the row is a normal creator_submissions row with source = 'lookup'.
alter table public.creator_submissions drop constraint if exists creator_submissions_source_check;
alter table public.creator_submissions add constraint creator_submissions_source_check
  check (source in ('brand', 'creator_login', 'lookup'));

comment on column public.creator_submissions.source is
  'Where the row came from: brand (Add a creator), creator_login (a creator signed in with Instagram), lookup (Check any creator).';

notify pgrst, 'reload schema';
