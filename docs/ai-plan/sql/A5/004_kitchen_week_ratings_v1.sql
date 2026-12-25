-- Story A5-S24 (epic A5): one kitchen's rated orders for a time window, for the week summary.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- It makes one function, kitchen_week_ratings_v1. It adds no table and changes no row.
-- What it gives: one row per delivered order of one kitchen with delivered_at in the window,
-- rated or not. Each row has the order id, delivered_at, the food and rider stars (empty if not
-- rated), and the food and rider tags. The window is p_from up to, not including, p_to.
-- Tags: the newest 'picked' row of that order and field, else the newest 'rule' row, else an empty list.
-- Newest means order by at desc, id desc.
-- Who may call: an admin only. Anyone else gets the error not_admin, as order_stage_minutes_v1 does.
-- Who writes: nobody; it only reads.
-- Personal data: no customer id, name, phone or address, no session_id, comment, drop_lat, drop_lng
-- or rider position in the answer. Only stars and tag codes. F6 owns how long order_rating_tags
-- rows are kept (see 001).
-- Partner files: 001_rating_tags.sql (order_rating_tags, must be applied first),
--   002_rate_my_order_tags_v1.sql (writes the 'picked' rows), 003_my_order_rating_v2.sql (same tag read).
-- Web refs (origin/main d7bd1305):
--   admin check and style, supabase/migrations/20261124100000_order_stage_minutes.sql:1-8.
--   orders.delivered_at, supabase/migrations/20261114090000_rider_change_paid.sql:3.
--   orders (id, kitchen_id, status 'delivered'), app/supabase/migrations/0001_schema.sql:20-21,24-25.
--   order_ratings (order_id, food_score, rider_score), supabase/migrations/20261028020000_order_ratings.sql:4-7.
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21-25.
--   The name kitchen_week_ratings_v1 is not used on the web.

create or replace function kitchen_week_ratings_v1(p_kitchen uuid, p_from timestamptz, p_to timestamptz)
returns table (order_id uuid, delivered_at timestamptz, food_score int, rider_score int, food_tags text[], rider_tags text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
  select o.id,
         o.delivered_at,
         r.food_score,
         r.rider_score,
         coalesce((select t.tags from order_rating_tags t
                   where t.order_id = o.id and t.field = 'food'
                   order by (t.source = 'picked') desc, t.at desc, t.id desc limit 1), '{}'::text[]),
         coalesce((select t.tags from order_rating_tags t
                   where t.order_id = o.id and t.field = 'rider'
                   order by (t.source = 'picked') desc, t.at desc, t.id desc limit 1), '{}'::text[])
    from orders o
    left join order_ratings r on r.order_id = o.id
   where o.kitchen_id = p_kitchen
     and o.status = 'delivered'
     and o.delivered_at >= p_from and o.delivered_at < p_to;
end $$;
revoke all on function kitchen_week_ratings_v1(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function kitchen_week_ratings_v1(uuid, timestamptz, timestamptz) to authenticated;

-- undo: drop function if exists kitchen_week_ratings_v1(uuid, timestamptz, timestamptz);
