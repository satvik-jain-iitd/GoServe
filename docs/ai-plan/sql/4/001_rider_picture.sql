-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Story 4-S20 (epic 4): rider_picture_v1, the full picture the rider rule saw, to save with each rider choice.
-- What it does: given an order and why the rule ran, it answers one jsonb picture with the keys of RiderPicture
--   (packages/brain/src/riderPicture.ts, 4-S01): now, orderId, kitchenId, readyAt, waitedS, why, mode, bandM,
--   freshPingS, ridersOnline, riders. Each rider has the six keys of RiderEntry: id, free, metres, tripsToday, pingAgeS, rank.
-- It only reads. It writes no row and changes no web function.
-- The riders, their order, free, tripsToday and rank come from dispatch_candidates(p_order), so the picture lists
--   the same 10 riders the rule saw. metres and pingAgeS are read again here, so a missing place stays null, not 0 or 999999.
-- readyAt: the newest order.ready event of the order (null when there is none). waitedS: now minus readyAt, in whole seconds.
-- mode, bandM, freshPingS: the per_order_rules param, read as dispatch_candidates reads it (defaults fewest_trips, 500, 90).
-- ridersOnline: riders online who may serve this kitchen (the same online and sim_rider_ok filter as dispatch_candidates).
-- pingAgeS: seconds since riders.located_at, not riders.updated_at as the story said. updated_at also moves when a rider
--   goes online, and is never null; located_at is set only by rider_ping, so "never sent a place" stays null.
-- pingAgeS is null when the rider has no place (riders.lat or located_at is null). metres is null when riders.lat or kitchens.lat is null.
-- A wrong why ('ready', 'retry' or 'stack' only) or a missing order answers null: there is no picture.
-- Who may call: the server role only (auth.role() = 'service_role'). Anyone else gets the error not_allowed.
--   dispatch_order_db sets that role before it asks the rule (web dispatch_stack.sql:54-56); the call below sits there too.
-- Who reads / writes tables: nothing new. It reads orders, order_events, riders, kitchens and params as its owner.
-- Personal data: F6 must agree to this join before apply.
-- Personal data (F6): it joins riders (lat, lng from rider_ping). No lat, lng, name or phone leaves this function.
--   A rider is named only by a who code: the first 12 signs of md5(user id), the same shape as `who` in
--   docs/ai-plan/sql/A1/003_lost_demand_day_v1.sql. Only metres and seconds are kept.
--   So the pick saved in chose must use the same code: left(md5(<rider user id as text>), 12).
-- Partner files: docs/ai-plan/sql/F2/001_decision_lines.sql (decision_lines.seen keeps this picture, F2-S16);
--   docs/ai-plan/sql/4/002_no_rider_line.sql (4-S21, next) calls this function for its no-rider and stacked lines.
-- Web refs (origin/main d7bd1305):
--   dispatch_candidates, app/supabase/migrations/0035_sim_riders_serve_all.sql:32-86 (per_order_rules at 37-40, 0 m at 56, 999999 m at 75);
--   sim_rider_ok, app/supabase/migrations/0035_sim_riders_serve_all.sql:15-18;
--   distance_m, app/supabase/migrations/0018_dispatch.sql:5;
--   riders (user_id, lat, lng, online, updated_at), app/supabase/migrations/0013_city_model.sql:17-20;
--   riders.located_at, supabase/migrations/20261114150000_tracking_from_the_order.sql:4,8,25;
--   order_events (order_id, event, created_at), app/supabase/migrations/0001_schema.sql:34-42;
--   order.ready read, app/supabase/migrations/0032_dispatch_batch.sql:79;
--   dispatch_order_db, supabase/migrations/20261124260000_dispatch_stack.sql:8-68 (not changed here);
--   the service role check, supabase/migrations/20261108200000_decide_rules.sql:14.

create or replace function rider_picture_v1(p_order uuid, p_why text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_order orders;
  v_kitchen kitchens;
  v_rules jsonb := coalesce((select value from params where session_id = 'global' and key = 'per_order_rules' order by version desc limit 1), '{}'::jsonb);
  v_ready timestamptz;
  v_riders jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not_allowed'; end if;
  if p_why is null or p_why not in ('ready', 'retry', 'stack') then return null; end if;
  select * into v_order from orders where id = p_order;
  if v_order.id is null then return null; end if;
  select * into v_kitchen from kitchens where id = v_order.kitchen_id;
  v_ready := (select max(e.created_at) from order_events e where e.order_id = p_order and e.event = 'order.ready');

  -- The riders the rule saw, in its order. id becomes a who code; lat and lng are used for metres only.
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', left(md5(c.value ->> 'id'), 12),
           'free', (c.value ->> 'free')::boolean,
           'metres', case when r.lat is null or v_kitchen.lat is null then null
                          else round(distance_m(v_kitchen.lat, v_kitchen.lng, r.lat, r.lng))::integer end,
           'tripsToday', coalesce((c.value ->> 'trips_done')::integer, 0),
           'pingAgeS', case when r.lat is null or r.located_at is null then null
                            else round(extract(epoch from now() - r.located_at))::integer end,
           'rank', (c.value ->> 'rank')::integer)
         order by c.ordinality), '[]'::jsonb)
    into v_riders
    from jsonb_array_elements(dispatch_candidates(p_order) -> 'riders') with ordinality c
    left join riders r on r.user_id::text = c.value ->> 'id';

  return jsonb_build_object(
    'now', now(),
    'orderId', v_order.id::text,
    'kitchenId', v_order.kitchen_id::text,
    'readyAt', v_ready,
    'waitedS', case when v_ready is null then null else round(extract(epoch from now() - v_ready))::integer end,
    'why', p_why,
    'mode', case when coalesce(v_rules ->> 'pick', 'fewest_trips') = 'nearest_band' then 'nearest_band' else 'fewest_trips' end,
    'bandM', coalesce((v_rules ->> 'near_band_m')::double precision, 500),
    'freshPingS', coalesce((v_rules ->> 'fresh_ping_s')::double precision, 90),
    'ridersOnline', (select count(*) from riders r where r.online and sim_rider_ok(r.synthetic, v_kitchen.synthetic))::integer,
    'riders', v_riders);
end $$;

revoke all on function rider_picture_v1(uuid, text) from public, anon, authenticated;
grant execute on function rider_picture_v1(uuid, text) to service_role;

-- For the web repo session (not part of this file's run). In dispatch_order_db
-- (supabase/migrations/20261124260000_dispatch_stack.sql), right after v_pick is read (line 57) and while the role is
-- still service_role (set at line 54, put back at line 56: move the put-back below this call), save one line.
-- save_decision_line_v1(p_line jsonb) is F2-S23 (docs/ai-plan/sql/F2/002_save_decision_line_v1.sql). It returns null for a bad line.
-- If F2-S23 is not applied yet, the same fields go straight into decision_lines (F2-S16) with one insert.
-- The picture goes into decision_lines.seen. The pick is saved as a who code, never the raw rider id.
-- WARNING (lead, 12 Dec): do NOT add the call below while F2-S17 (F2/003_rider_choice_version.sql) is applied.
-- Its trigger already saves one rider_choice line per pick, so this call would save a second line for the
-- same pick. Keep one line: put rider_picture_v1(order, 'ready') into the seen of F2-S17's line instead.
--
--   perform save_decision_line_v1(jsonb_build_object(
--     'id', 'rider_choice:' || v_order.id::text || ':' || extract(epoch from now())::bigint::text,
--     'kind', 'rider_choice', 'at', now(), 'order_id', v_order.id, 'kitchen_id', v_order.kitchen_id,
--     'seen', rider_picture_v1(v_order.id, 'ready'),
--     'rule_version', 'decide_rider_rules_v2',
--     'chose', jsonb_build_object('riderId', case when v_pick is null or v_pick = 'none' then 'none' else left(md5(v_pick), 12) end)));
--
-- Wrap it in its own begin ... exception when others then null; end; so a failed save never stops a dispatch.

-- undo:
-- drop function if exists rider_picture_v1(uuid, text);
