-- The AI profile's category is the only creator category (user, 2026-12-01: "apify ne jo tag diye hai usse mat rakh
-- apne ai profile jo tag diya hai usse hii final rakh"). Apify's index tags only say where a username was found (one
-- paid index search); 42% of them disagreed with what the creator actually posts (e.g. a fashion/lifestyle creator
-- tagged "Biking" -> Automobile).
--
-- Before: nine views cat_* listed creators by the Apify tag (index_creator_categories -> index_category_groups).
-- After:  creator_categories = one row per creator per AI category (primary + secondary), and one cat_<slug> view
--         for each of the 18 AI categories (the website's category list, web/src/lib/brief.ts CATEGORIES).
-- The raw index tables (index_creators, index_creator_categories, ...) are kept unchanged as the record of how each
-- username was found; nothing reads them as a category any more.
-- Server only, like every creator view: no grants to anon/authenticated. Idempotent: python3 web/db/migrate.py

-- old Apify-tag views
drop view if exists public.cat_automobile, public.cat_beauty_skincare, public.cat_fashion_clothing,
  public.cat_fitness_wellness, public.cat_food_beverages, public.cat_jewelry_accessories, public.cat_parenting_kids,
  public.cat_tech_gadgets, public.cat_travel_explore;

-- one row per creator per AI category; only finished AI profiles (status done)
create or replace view public.creator_categories with (security_invoker = true) as
select a.username, a.category, 'primary'::text as rank
  from public.creator_ai a
 where a.status = 'done' and a.category is not null
union all
select a.username, a.secondary_category, 'secondary'::text
  from public.creator_ai a
 where a.status = 'done' and a.secondary_category is not null and a.secondary_category is distinct from a.category;

revoke all on table public.creator_categories from anon, authenticated;
grant select on table public.creator_categories to service_role;

-- one view per AI category: primary creators first, then secondary, biggest first
do $$
declare
  cats text[] := array[
    'Beauty & Skincare', 'Fashion & Clothing', 'Jewelry & Accessories', 'Food & Beverages', 'Fitness & Wellness',
    'Home Decor & Handmade', 'Home & Household', 'Parenting & Kids', 'Tech & Gadgets', 'Travel & Explore',
    'Lifestyle & Daily Vlog', 'Entertainment & Comedy', 'Music & Dance', 'Automobile', 'Gaming', 'Sports', 'Pets',
    'Education & Finance'];
  c text;
  v text;
begin
  foreach c in array cats loop
    v := 'cat_' || trim(both '_' from regexp_replace(lower(c), '[^a-z0-9]+', '_', 'g'));
    execute format('drop view if exists public.%I', v);
    execute format($v$
      create view public.%I with (security_invoker = true) as
      select cc.rank,
             o.username,
             'https://www.instagram.com/' || o.username || '/' as instagram_url,
             o.followers,
             o.niche,
             o.category as primary_category,
             o.secondary_category,
             o.activity,
             o.last_reel_at,
             o.median_views,
             o.engagement_rate,
             o.quality,
             o.in_india,
             o.needs_review
        from public.creator_categories cc
        join public.creator_overview o using (username)
       where cc.category = %L
       order by (cc.rank = 'primary') desc, o.followers desc nulls last
    $v$, v, c);
    execute format('revoke all on table public.%I from anon, authenticated', v);
    execute format('grant select on table public.%I to service_role', v);
  end loop;
end;
$$;

comment on table public.index_creator_categories is
  'Apify index tags: where a username was found. NOT the creator''s category. The category is creator_ai.category / secondary_category (view creator_categories, views cat_*), user 2026-12-01.';
comment on view public.index_progress is
  'Usernames found per Apify index tag (collection history only). Creator categories come from the AI profile (creator_categories).';

notify pgrst, 'reload schema';
