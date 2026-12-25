-- Epic A5, story A5-S23: read my stars and my tags back in one call.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- It makes one new function, my_order_rating_v2. It adds no table and changes no row.
-- It gives the same food, rider and has_rider as my_order_rating_v1, plus food_tags and rider_tags.
-- The tags are the newest 'picked' row of each field in order_rating_tags.
-- No tag row means an empty list, never null.
-- Who may call: a signed-in caller (authenticated), for their own order only.
--   The where clause is v1's: o.session_id = auth.uid()::text. Another caller's order gives null.
--   Who writes: nobody; it only reads.
-- my_order_rating_v1 is not changed. It stays live beside v2.
-- Personal data: it sends back only stars and tag codes of the caller's own order. No name, phone
--   or address. F6 owns how long order_rating_tags rows are kept (see 001).
-- Partner files: 001_rating_tags.sql (order_rating_tags, must be applied first).
-- Web refs (origin/main d7bd1305):
--   my_order_rating_v1, supabase/migrations/20261207130000_rate_my_order.sql:17-25.
--   orders (id, session_id), app/supabase/migrations/0001_schema.sql:19-22.
--   orders.rider_id, app/supabase/migrations/0013_city_model.sql:39-42.
--   order_ratings (order_id, food_score, rider_score), supabase/migrations/20261028020000_order_ratings.sql:4-10.
--   The name my_order_rating_v2 is not used on the web.

create or replace function my_order_rating_v2(p_order uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'food', r.food_score,
    'rider', r.rider_score,
    'has_rider', o.rider_id is not null,
    'food_tags', coalesce((select t.tags from order_rating_tags t
                           where t.order_id = o.id and t.field = 'food' and t.source = 'picked'
                           order by t.at desc, t.id desc limit 1), '{}'),
    'rider_tags', coalesce((select t.tags from order_rating_tags t
                            where t.order_id = o.id and t.field = 'rider' and t.source = 'picked'
                            order by t.at desc, t.id desc limit 1), '{}'))
  from orders o left join order_ratings r on r.order_id = o.id
  where o.id = p_order and auth.uid() is not null and o.session_id = auth.uid()::text
$$;
revoke all on function my_order_rating_v2(uuid) from public, anon, authenticated;
grant execute on function my_order_rating_v2(uuid) to authenticated;

-- undo: drop function if exists my_order_rating_v2(uuid);
