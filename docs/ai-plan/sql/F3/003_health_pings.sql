-- Story F3-S17 (epic F3): data_health_pings_v1, the weak GPS rules as a server function.
-- Not applied. Needs the owner's yes, after F6. Test server only. Safe to run twice.
-- Personal data: F6 must agree to this join before apply. It joins rider positions (rider_pings) to orders.
-- What it does: for one India day, it checks each ride and writes no_pings, ping_gap, weak_accuracy,
-- accuracy_missing and ping_jump rows into data_health_findings. It returns how many rows it wrote.
-- A ride is a delivered order of a real kitchen with a rider_id, from its first order.picked_up event to its first
-- order.delivered event. The order.delivered event falls on p_day in Asia/Kolkata. Its pings are the rider_pings
-- of orders.rider_id inside the ride, both ends in.
-- The rules are the lines of packages/brain/src/healthPingGap.ts, healthAccuracy.ts and healthPingJump.ts.
-- The numbers come from params (key data_health, session global, newest version) over the data_health@1 defaults,
-- the same read as data_health_rules() of 002, so this file does not wait for 002.
-- rider_pings has no accuracy_m column today (F3-S22 adds it). Until then each ride with pings gets accuracy_missing.
-- Who may call: the night timer (no login, F3-S18) and the server role. Not public, not anon, not authenticated.
-- Who reads the rows: admins, through the policy of 001. Who writes: only this function (security definer).
-- Personal data (F6): lat, lng and rider_id are read inside the function and never leave it.
-- No person is named, not even by a who code: a row names only its order and kitchen.
-- detail holds only longestGapS, pings, weakShare, metres, seconds, kmh and jumps. The 001 check refuses lat, lng, rider_id.
-- The rows outlive the 30-day delete of rider_pings (02:00 India time); this runs at 03:30 (F3-S18).
-- Partner files: 001_health_tables.sql (the tables), 002_health_steps.sql (data_health_rules), 004_health_night.sql
-- (calls this when to_regprocedure finds it), 005_ping_accuracy.sql (adds rider_pings.accuracy_m).
-- Web refs (origin/main d7bd1305):
--   rider_pings (user_id, at, lat, lng), app/supabase/migrations/0024_pilot_numbers.sql:6-10;
--   the same ride join of pings, 0024_pilot_numbers.sql:108-110 and 119-122;
--   order.picked_up and order.delivered events, app/supabase/migrations/0003_order_functions.sql:71-72;
--   orders, order_events, params, app/supabase/migrations/0001_schema.sql:19-31, 34-42, 65-74;
--   orders.rider_id, app/supabase/migrations/0013_city_model.sql:42; kitchens.synthetic, 0028_synthetic_city.sql:5;
--   the 30-day delete, app/supabase/migrations/0040_prune_rider_pings.sql:3-7 and 0024_pilot_numbers.sql:187-196;
--   the server role check, supabase/migrations/20261108200000_decide_rules.sql:14.

create or replace function data_health_pings_v1(p_day date) returns int
language plpgsql security definer set search_path = public as $$
declare
  -- The data_health@1 defaults of HEALTH_PARAMS (packages/brain/src/health.params.ts) for the ping rules.
  v_rules jsonb := '{"pingGapMaxS": 90, "accuracyMaxM": 50, "weakShareMax": 0.3, "speedMaxKmh": 80}';
  v_val jsonb;
  v_ver int;
  v_check_version text;
  v_from timestamptz;
  v_to timestamptz;
  v_has_acc boolean;
  n int;
begin
  -- The night timer has no login (role null); the server key is service_role. Anyone else is refused.
  if coalesce(auth.role(), '') not in ('', 'service_role') then raise exception 'not_allowed'; end if;
  if p_day is null then raise exception 'invalid_day'; end if;

  select p.value, p.version into v_val, v_ver
    from params p where p.session_id = 'global' and p.key = 'data_health'
   order by p.version desc limit 1;
  v_rules := v_rules || coalesce(v_val, '{}');
  v_check_version := 'data_health@' || coalesce(v_ver, 1);

  v_from := p_day::timestamp at time zone 'Asia/Kolkata';
  v_to := (p_day + 1)::timestamp at time zone 'Asia/Kolkata';

  -- accuracy_m comes with F3-S22. Read through to_jsonb, so this body works with or without the column.
  v_has_acc := to_regclass('public.rider_pings') is not null and exists (
    select 1 from pg_attribute
     where attrelid = 'public.rider_pings'::regclass and attname = 'accuracy_m' and not attisdropped);

  with rides as (
    select o.id as order_id, o.kitchen_id, o.rider_id, ev.picked_at, ev.delivered_at
      from (select e.order_id,
                   min(e.created_at) filter (where e.event = 'order.picked_up') as picked_at,
                   min(e.created_at) filter (where e.event = 'order.delivered') as delivered_at
              from order_events e
             where e.event in ('order.picked_up', 'order.delivered')
               and e.order_id in (select d.order_id from order_events d
                                   where d.event = 'order.delivered' and d.created_at >= v_from and d.created_at < v_to)
             group by e.order_id) ev
      join orders o on o.id = ev.order_id
      join kitchens k on k.id = o.kitchen_id
     where not k.synthetic and o.status = 'delivered' and o.rider_id is not null
       and ev.picked_at is not null and ev.delivered_at >= v_from and ev.delivered_at < v_to
  ), pings as (
    select r.order_id, p.at, p.lat, p.lng,
           case when v_has_acc then (to_jsonb(p) ->> 'accuracy_m')::double precision end as acc,
           lag(p.at) over w as prev_at, lag(p.lat) over w as prev_lat, lag(p.lng) over w as prev_lng
      from rides r
      join rider_pings p on p.user_id = r.rider_id and p.at >= r.picked_at and p.at <= r.delivered_at
    window w as (partition by r.order_id order by p.at)
  ), counts as (
    -- healthAccuracy.ts: only finite numbers count; weak is above accuracyMaxM.
    select r.order_id, r.kitchen_id,
           count(p.at) as pings,
           count(p.acc) filter (where p.acc not in ('NaN', 'Infinity', '-Infinity')) as sure,
           count(p.acc) filter (where p.acc not in ('NaN', 'Infinity', '-Infinity')
                                  and p.acc > (v_rules ->> 'accuracyMaxM')::double precision) as weak
      from rides r left join pings p on p.order_id = r.order_id
     group by r.order_id, r.kitchen_id
  ), times as (
    -- healthPingGap.ts: pick-up, every ping, delivery; the longest step between two, in whole seconds.
    select order_id, picked_at as t from rides
    union all select order_id, delivered_at from rides
    union all select order_id, at from pings
  ), gaps as (
    select order_id, max(s) as longest_gap_s
      from (select order_id, round(extract(epoch from t - lag(t) over (partition by order_id order by t)))::int as s
              from times) x
     group by order_id
  ), pairs as (
    -- healthPingJump.ts: haversine with 6371000; speed uses max(seconds, 1). 1 - h is kept at 0 or more (sqrt fails below 0).
    select order_id, at, metres, seconds, metres / greatest(seconds, 1) * 3.6 as kmh
      from (select order_id, at, round(extract(epoch from at - prev_at))::int as seconds,
                   2 * 6371000 * atan2(sqrt(h), sqrt(greatest(1 - h, 0))) as metres
              from (select order_id, at, prev_at,
                           sin(radians(lat - prev_lat) / 2) ^ 2
                             + cos(radians(prev_lat)) * cos(radians(lat)) * sin(radians(lng - prev_lng) / 2) ^ 2 as h
                      from pings where prev_at is not null) a) b
  ), jumps as (
    select distinct on (order_id) order_id, metres, seconds, kmh,
           count(*) over (partition by order_id) as jumps
      from pairs where kmh > (v_rules ->> 'speedMaxKmh')::double precision
     order by order_id, kmh desc, at
  ), found as (
    select c.order_id, c.kitchen_id, 'no_pings' as check_name, '{}'::jsonb as detail
      from counts c where c.pings = 0
    union all
    select c.order_id, c.kitchen_id, 'ping_gap', jsonb_build_object('longestGapS', g.longest_gap_s)
      from counts c join gaps g using (order_id)
     where c.pings > 0 and g.longest_gap_s > (v_rules ->> 'pingGapMaxS')::int
    union all
    select c.order_id, c.kitchen_id, 'accuracy_missing', jsonb_build_object('pings', c.pings)
      from counts c where c.pings > 0 and c.sure = 0
    union all
    select c.order_id, c.kitchen_id, 'weak_accuracy',
           jsonb_build_object('weakShare', round(c.weak::numeric / c.sure, 3)::float8, 'pings', c.sure)
      from counts c
     where c.sure > 0 and round(c.weak::numeric / c.sure, 3) > (v_rules ->> 'weakShareMax')::numeric
    union all
    select c.order_id, c.kitchen_id, 'ping_jump',
           jsonb_build_object('metres', round(j.metres::numeric)::int, 'seconds', j.seconds,
                              'kmh', round(j.kmh::numeric)::int, 'jumps', j.jumps)
      from counts c join jumps j using (order_id)
  )
  insert into data_health_findings (day, order_id, kitchen_id, check_name, part, spoils, detail, check_version)
  select p_day, f.order_id, f.kitchen_id, f.check_name, '',
         case when f.check_name = 'accuracy_missing' then '{}'::text[] else array['rider_track'] end,
         f.detail, v_check_version
    from found f
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function data_health_pings_v1(date) from public, anon, authenticated;
grant execute on function data_health_pings_v1(date) to service_role;

-- undo: drop function data_health_pings_v1(date);
