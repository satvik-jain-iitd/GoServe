-- Story F3-S16 (epic F3): the step rules as a server function, over the orders of one India day.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: two functions. data_health_rules() gives the numbers of the rules.
-- data_health_steps_v1(day) writes the step findings of that day into data_health_findings (001).
-- The rules: missing_step, out_of_order, ready_at_pickup, arriving_at_door, cook_too_short, closed_without_code.
-- Each rule is the same line as its TypeScript file in packages/brain/src (named at each rule below).
-- A day is the India day (Asia/Kolkata) of the order's end: its first delivered row, else its first cancelled row.
-- An order of a synthetic kitchen is skipped: no row, not counted.
-- The numbers come from params (key data_health, session global, newest version), over the defaults of data_health@1.
-- A run twice writes each finding once (the unique index of 001, on conflict do nothing).
-- Who may call: the server only (service role, or the database timer of 004). Not admins, not apps.
-- Who reads: data_health_findings is read by admins only (001). Nobody writes it straight.
-- Personal data (F6): reads order_events (order id, kitchen id, event name, time) and kitchens.synthetic.
--   It reads no actor, reason or by_user column, and no rider position. It writes ids, step names and seconds only.
-- Partner files: docs/ai-plan/sql/F3/001_health_tables.sql (the tables this writes),
--   docs/ai-plan/sql/F3/004_health_night.sql (F3-S18, the night run that calls data_health_steps_v1).
-- Web refs (origin/main d7bd1305):
--   order_events (order_id, kitchen_id, event, created_at), app/supabase/migrations/0001_schema.sql:34-42;
--   params (session_id, key, value, version), app/supabase/migrations/0001_schema.sql:65-74;
--   params.kitchen_id may be null (global rows), app/supabase/migrations/0024_pilot_numbers.sql:89;
--   newest params row by version, app/supabase/migrations/0025_health_numbers.sql:17;
--   first row of each event per order, supabase/migrations/20261124100000_order_stage_minutes.sql:9-17;
--   order.accepted, preparing, ready, picked_up, delivered, app/supabase/migrations/0003_order_functions.sql:67-73;
--   order.arriving, app/supabase/migrations/0005_rider_event.sql:9;
--   order.cancelled, app/supabase/migrations/0013_city_model.sql:89;
--   order.delivered_without_code, supabase/migrations/20261124270000_admin_not_collected_mark.sql:38;
--   kitchens.synthetic, app/supabase/migrations/0028_synthetic_city.sql:5;
--   server role check, supabase/migrations/20261108200000_decide_rules.sql:14;
--   grant to service_role only, app/supabase/migrations/0024_pilot_numbers.sql:195-196.

-- The numbers of the rules. Same eight numbers and the same defaults as HEALTH_PARAMS (packages/brain/src/health.params.ts).
-- The newest params row (key data_health, session global) is laid over the defaults. version is 'data_health@' || its version.
-- No params row: the defaults, version 'data_health@1'.
create or replace function data_health_rules() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_row params;
begin
  if coalesce(auth.role(), '') not in ('service_role', '') and not coalesce(is_admin(), false) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_row from params where session_id = 'global' and key = 'data_health' order by version desc limit 1;
  return jsonb_build_object(
      'readyToPickupMinS', 30, 'arrivingToDeliveredMinS', 30, 'minCookS', 60, 'pingGapMaxS', 90,
      'accuracyMaxM', 50, 'weakShareMax', 0.3, 'speedMaxKmh', 80, 'outcomeMaxH', 24)
    || coalesce(v_row.value, '{}'::jsonb)
    || jsonb_build_object('version', 'data_health@' || coalesce(v_row.version, 1));
end $$;

-- The step rules over one India day. Returns the number of new finding rows.
create or replace function data_health_steps_v1(p_day date) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_rules jsonb;
  v_from timestamptz;
  v_to timestamptz;
  v_n int;
begin
  -- Only the server: the service role, or the database itself (the timer has no user token).
  if coalesce(auth.role(), '') not in ('service_role', '') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_day is null then raise exception 'day_missing'; end if;
  v_rules := data_health_rules();
  v_from := p_day::timestamp at time zone 'Asia/Kolkata';
  v_to := v_from + interval '1 day';

  with
  -- Orders with an end row in the day. Their end is checked again below, on their first end row.
  cand as (
    select distinct e.order_id from order_events e
     where e.event in ('order.delivered', 'order.cancelled') and e.created_at >= v_from and e.created_at < v_to),
  -- The first row of each step (healthOrders.ts: the earliest row of a step wins).
  t as (
    select e.order_id as oid,
           min(e.created_at) filter (where e.event = 'order.placed') as placed,
           min(e.created_at) filter (where e.event = 'order.accepted') as accepted,
           min(e.created_at) filter (where e.event = 'order.preparing') as preparing,
           min(e.created_at) filter (where e.event = 'order.ready') as ready,
           min(e.created_at) filter (where e.event = 'order.picked_up') as picked_up,
           min(e.created_at) filter (where e.event = 'order.arriving') as arriving,
           min(e.created_at) filter (where e.event = 'order.delivered') as delivered,
           min(e.created_at) filter (where e.event = 'order.cancelled') as cancelled,
           bool_or(e.event = 'order.delivered_without_code') as no_code
      from order_events e join cand c on c.order_id = e.order_id
     group by e.order_id),
  -- The orders that ended in the day, real kitchens only.
  o as (
    select t.*, r.kitchen_id as kid, case when t.delivered is not null then 'delivered' else 'cancelled' end as status
      from t join orders r on r.id = t.oid join kitchens k on k.id = r.kitchen_id
     where not k.synthetic and coalesce(t.delivered, t.cancelled) >= v_from and coalesce(t.delivered, t.cancelled) < v_to),
  -- One row per step, in HEALTH_STEPS order, with the uses of that step (health.ts healthUsesOfStep).
  st as (
    select o.oid, o.kid, o.status, v.ord, v.step, v.uses, v.at
      from o cross join lateral (values
        (1, 'placed', array['total_time'], o.placed),
        (2, 'accepted', array['cook_time'], o.accepted),
        (3, 'preparing', array[]::text[], o.preparing),
        (4, 'ready', array['cook_time'], o.ready),
        (5, 'picked_up', array['ride_time'], o.picked_up),
        (6, 'arriving', array['ride_time', 'door_time'], o.arriving),
        (7, 'delivered', array['door_time', 'total_time'], o.delivered)) v(ord, step, uses, at)),
  -- Each step that has a time, with the step that has a time before it.
  kept as (
    select st.*, lag(st.step) over w as prev_step, lag(st.uses) over w as prev_uses, lag(st.at) over w as prev_at
      from st where st.at is not null
    window w as (partition by st.oid order by st.ord)),
  f as (
    -- healthMissingStep.ts: delivered orders only; one per missing step; spoils the uses of that step.
    select oid, kid, 'missing_step' as check_name, step as part, uses as spoils, jsonb_build_object('step', step) as detail
      from st where status = 'delivered' and at is null
    union all
    -- healthOutOfOrder.ts: delivered and cancelled; seconds < 0 to the step before; spoils the uses of both, in HEALTH_USES order.
    select oid, kid, 'out_of_order', prev_step || '>' || step,
           array(select x.u from unnest(array['cook_time', 'ride_time', 'door_time', 'total_time']) with ordinality x(u, n)
                  where x.u = any(prev_uses || uses) order by x.n),
           jsonb_build_object('from', prev_step, 'to', step, 'seconds', extract(epoch from at - prev_at)::float8)
      from kept where prev_at is not null and at < prev_at
    union all
    -- healthLateTaps.ts: both times exist and 0 <= seconds < the params number. Below 0 is out_of_order's job.
    select o.oid, o.kid, l.check_name, '', l.spoils, jsonb_build_object('seconds', l.seconds)
      from o cross join lateral (values
        ('ready_at_pickup', array['cook_time'], extract(epoch from o.picked_up - o.ready)::float8, (v_rules ->> 'readyToPickupMinS')::float8),
        ('arriving_at_door', array['ride_time', 'door_time'], extract(epoch from o.delivered - o.arriving)::float8, (v_rules ->> 'arrivingToDeliveredMinS')::float8),
        ('cook_too_short', array['cook_time'], extract(epoch from o.ready - o.accepted)::float8, (v_rules ->> 'minCookS')::float8)
      ) l(check_name, spoils, seconds, min_s)
     where l.seconds is not null and l.seconds >= 0 and l.seconds < l.min_s
    union all
    -- healthClosedWithoutCode.ts: a delivered order closed without the door code.
    select oid, kid, 'closed_without_code', '', array['door_time', 'total_time'], '{}'::jsonb
      from o where status = 'delivered' and no_code)
  insert into data_health_findings (day, order_id, kitchen_id, check_name, part, spoils, detail, check_version)
  select p_day, f.oid, f.kid, f.check_name, f.part, f.spoils, f.detail, v_rules ->> 'version' from f
  on conflict do nothing;

  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function data_health_rules() from public, anon, authenticated;
revoke all on function data_health_steps_v1(date) from public, anon, authenticated;
grant execute on function data_health_rules() to service_role;
grant execute on function data_health_steps_v1(date) to service_role;

-- undo: drop function data_health_steps_v1(date); drop function data_health_rules();
