-- Epic 7, story 7-S30: a rush read that works in per_order dispatch mode.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Why: web writes zone_state only in batch mode (dispatch_tick, 0032:241-243 and 271-276). The test server runs per_order
--   (0032:30), so zone_state has no rows and the nudge rule always reads the rush as unknown.
-- What it adds: one read-only function zone_rush_v1(p_kitchen uuid).
--   It returns one row with the same columns readZoneState reads from zone_state: kitchen_id, state, waiting, riders, updated_at.
--   updated_at is now(), because the counts are made at the moment of the call.
--   It changes no table and no web function. It writes nothing.
-- waiting: this kitchen's orders with no rider yet, in web's own words for "waits for a rider": rider_id is null and
--   status in ('accepted', 'preparing', 'ready') (dispatch_tick, 0032:260). 'placed' is left out, as on web: the kitchen has
--   not taken it yet. 'out_for_delivery', 'delivered' and 'cancelled' never wait.
-- riders: riders who are online, free, and allowed to take this kitchen's orders, by web's per_order rules (dispatch_candidates):
--   online = riders.online (0035:59). free = no order of theirs in status 'ready' or 'out_for_delivery' (0035:55).
--   allowed = sim_rider_ok(rider.synthetic, kitchen.synthetic) (0035:15-18, used at 0035:59).
-- state: web's batch zone rule (dispatch_match, 0032:169-170). ratio = waiting / riders. Over close_ratio: closed.
--   Over slow_ratio: slow. Else open. The two numbers are read from web's params row dispatch_rules (0032:10), with web's own
--   defaults 2 and 3 when a key is missing (0032:107-108), so a change made on web is seen here too.
--   The case of 0 free riders, as on web: no order waits, ratio 0, open. One order or more waits, ratio 999, closed.
-- Two places where this read differs from batch on purpose, because per_order mode has none of them:
--   1 waiting counts every order with no rider, with no horizon_min window (0032:162), since per_order has no planned ready time.
--   2 riders counts every free online rider allowed for the kitchen, with no ping age and no zone_reach_min (0032:164-165),
--     the same as dispatch_candidates, which also offers riders at any distance (0035:59).
-- Who may call: anon and authenticated, the same people who may read zone_state today (policy zone_read, 0032:24-26).
--   public loses the default grant. Who reads: the customer app (nudge rule, story 7-S11 readZoneState), once a story moves the read
--   here. Who writes: nobody.
-- Personal data: none. It returns two counts and a word. No order id, no rider id, no name, no phone, no place.
--   It is security definer so a caller can count orders and riders it may not read itself, and see nothing else of them.
-- Web refs (origin/main d7bd1305):
--   orders.status words: app/supabase/migrations/0013_city_model.sql:44-45. orders.rider_id: 0013_city_model.sql:42.
--   riders (user_id, online): 0013_city_model.sql:17-18. kitchens.synthetic and riders.synthetic: 0028_synthetic_city.sql:5-6.
--   zone_state and policy zone_read: app/supabase/migrations/0032_dispatch_batch.sql:16-26.
--   dispatch_rules (slow_ratio 2, close_ratio 3): 0032_dispatch_batch.sql:10, read at 107-108, used at 169-170.
--   dispatch_candidates (online, free, sim_rider_ok): app/supabase/migrations/0035_sim_riders_serve_all.sql:32-59.
--   zone_rush_v1 does not exist on the web.

create or replace function zone_rush_v1(p_kitchen uuid)
returns table (kitchen_id uuid, state text, waiting integer, riders integer, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_rules jsonb := coalesce((select p.value from params p where p.session_id = 'global' and p.key = 'dispatch_rules' order by p.version desc limit 1), '{}'::jsonb);
  v_slow double precision := coalesce((v_rules ->> 'slow_ratio')::double precision, 2);
  v_close double precision := coalesce((v_rules ->> 'close_ratio')::double precision, 3);
  v_kitchen kitchens;
  v_waiting integer;
  v_riders integer;
  v_ratio double precision;
begin
  select * into v_kitchen from kitchens k where k.id = p_kitchen;
  if v_kitchen.id is null then
    return;   -- no such kitchen: no row, which the app reads as unknown
  end if;
  select count(*)::integer into v_waiting
    from orders o
   where o.kitchen_id = p_kitchen and o.rider_id is null and o.status in ('accepted', 'preparing', 'ready');
  select count(*)::integer into v_riders
    from riders r
   where r.online and sim_rider_ok(r.synthetic, v_kitchen.synthetic)
     and not exists (select 1 from orders b where b.rider_id = r.user_id and b.status in ('ready', 'out_for_delivery'));
  v_ratio := case when v_waiting = 0 then 0 when v_riders = 0 then 999 else v_waiting::double precision / v_riders end;
  return query select p_kitchen,
    case when v_ratio > v_close then 'closed' when v_ratio > v_slow then 'slow' else 'open' end,
    v_waiting, v_riders, now();
end $$;
revoke all on function zone_rush_v1(uuid) from public;
grant execute on function zone_rush_v1(uuid) to anon, authenticated;

-- undo:
-- drop function if exists zone_rush_v1(uuid);
