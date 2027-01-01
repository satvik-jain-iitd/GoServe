-- Story 11-S11 (epic 11): an admin read of food scores by dish.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. It makes one function, menu_ratings_read_v1. It adds no table and changes no row.
-- What it gives: one row per rated order of one kitchen, in a time window.
-- Each row has the order id, the kitchen id, when it was rated, the food score, the comment
-- and the list of dish ids on that order. Only rows with a food score come back.
-- Rated at is the last change of the row (updated_at), or the first save if that is empty.
-- The window is p_from up to, not including, p_to.
-- Who reads: an admin only. Anyone else gets 0 rows. Who writes: nobody; it only reads.
-- No customer id, name, phone, address or place is sent back (no session_id, customer_name,
-- customer_phone, address, drop_lat, drop_lng).
-- The comment is free text a customer typed. It may hold a name or a phone number.
-- F6 (the consent and data-keeping list) decides how long it is kept and who may see it.
-- The app cleans digits out of it before any adviser sees it (epic 11 risks).
-- Web refs (platform_backend origin/main d7bd1305):
--   order_ratings: order_id, food_score, comment, created_at, supabase/migrations/20261028020000_order_ratings.sql:4-10;
--   food_score may be empty, supabase/migrations/20261207120000_order_rating_change.sql:24;
--   order_ratings.updated_at, supabase/migrations/20261207120000_order_rating_change.sql:27;
--   orders.id, orders.kitchen_id, orders.items, app/supabase/migrations/0001_schema.sql:20-21,26;
--   items lines carry 'menu_item_id', supabase/migrations/20261109110000_kitchen_serves.sql:94;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21-25.

create or replace function menu_ratings_read_v1(p_kitchen uuid, p_from timestamptz, p_to timestamptz)
returns table (order_id uuid, kitchen_id uuid, rated_at timestamptz, food_score int, comment text, dish_ids uuid[])
language sql stable security definer set search_path = public as $$
  select o.id,
         o.kitchen_id,
         coalesce(r.updated_at, r.created_at),
         r.food_score,
         r.comment,
         array(select distinct (x->>'menu_item_id')::uuid
               from jsonb_array_elements(o.items) x
               where x->>'menu_item_id' is not null)
  from order_ratings r
  join orders o on o.id = r.order_id
  where is_admin()
    and o.kitchen_id = p_kitchen
    and r.food_score is not null
    and coalesce(r.updated_at, r.created_at) >= p_from
    and coalesce(r.updated_at, r.created_at) < p_to
$$;
revoke all on function menu_ratings_read_v1(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function menu_ratings_read_v1(uuid, timestamptz, timestamptz) to authenticated;

-- undo:
-- drop function if exists menu_ratings_read_v1(uuid, timestamptz, timestamptz);
