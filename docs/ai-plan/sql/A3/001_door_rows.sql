-- Story A3-S02 (epic A3): keep one door row for each delivered order.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Apply it together with 002_door_rows_keep.sql and 003_door_rows_v1.sql.
-- What it keeps: one row per delivered order. The pin the customer's phone gave (pin_lat, pin_lng),
-- the rider's pings from 45 s before the first order.delivered event to 5 s after (fixes),
-- the first order.arriving time and the first order.delivered time.
-- Why: rider_pings is deleted after 30 days. This row joins the pin and the stop before that.
-- Personal data (F6): the pin and the pings are places, so this is personal data. F6 decides how long rows stay.
-- There is no rider id, no customer id, no session_id, no name, phone or address column.
-- Who writes: nobody directly. Only door_rows_fill_v1(), run by pg_cron every 15 minutes.
-- Who reads: nobody directly. RLS is on and there is no policy. 003_door_rows_v1.sql gives the read.
-- Skipped: orders of a synthetic kitchen or a synthetic rider.
-- The window comes from params key door_rules (session_id 'global', newest version), fields before_s and after_s.
-- Missing row or field: 45 and 5. The story calls them windowBeforeS and windowAfterS.
-- Names from the web: the event table is order_events (event, created_at); the ping table is
-- rider_pings (user_id, at, lat, lng), and its user_id is orders.rider_id. Global params rows use session_id 'global'.
-- Web refs (origin/main d7bd1305):
--   orders id, kitchen_id: app/supabase/migrations/0001_schema.sql:19-21.
--   orders.rider_id (references riders.user_id): app/supabase/migrations/0013_city_model.sql:42.
--   orders.drop_lat, drop_lng: supabase/migrations/20261106120000_kitchen_location_drop_point.sql:5-6.
--   order_events (order_id, event, created_at): app/supabase/migrations/0001_schema.sql:34-42.
--   first event by min() filter: supabase/migrations/20261124100000_order_stage_minutes.sql:9-16.
--   rider_pings, RLS on, no policy: app/supabase/migrations/0024_pilot_numbers.sql:6-10.
--   params (key, value, version): app/supabase/migrations/0001_schema.sql:65-72; global read: 0024_pilot_numbers.sql:103.
--   kitchens.synthetic, riders.synthetic: app/supabase/migrations/0028_synthetic_city.sql:5-6.
--   cron.schedule by name: app/supabase/migrations/0040_prune_rider_pings.sql:5-7.

create table if not exists door_rows (
  order_id uuid primary key references orders (id) on delete cascade,
  pin_lat double precision,
  pin_lng double precision,
  fixes jsonb not null default '[]',   -- list of {at, lat, lng}, oldest first
  arriving_at timestamptz,
  delivered_at timestamptz not null,
  made_at timestamptz not null default now()
);

-- Locked like rider_pings: RLS on, no policy, no grant.
alter table door_rows enable row level security;
revoke all on door_rows from public, anon, authenticated;

-- Adds a row for each order delivered 1 minute to 2 days ago that has none yet. Returns the rows added.
create or replace function door_rows_fill_v1() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_rules jsonb;
  v_before interval;
  v_after interval;
  v_added integer;
begin
  select value into v_rules from params
   where session_id = 'global' and key = 'door_rules' order by version desc limit 1;
  v_before := make_interval(secs => coalesce((v_rules->>'before_s')::numeric, 45));
  v_after := make_interval(secs => coalesce((v_rules->>'after_s')::numeric, 5));

  with recent as (
    select distinct e.order_id from order_events e
     where e.event = 'order.delivered'
       and e.created_at > now() - interval '2 days'),
  t as (
    select e.order_id as oid,
           min(e.created_at) filter (where e.event = 'order.arriving') as arriving,
           min(e.created_at) filter (where e.event = 'order.delivered') as delivered
      from order_events e
      join recent r on r.order_id = e.order_id
     where e.event in ('order.arriving', 'order.delivered')
     group by e.order_id)
  insert into door_rows (order_id, pin_lat, pin_lng, fixes, arriving_at, delivered_at)
  select o.id, o.drop_lat, o.drop_lng,
         (select coalesce(jsonb_agg(jsonb_build_object('at', p.at, 'lat', p.lat, 'lng', p.lng) order by p.at), '[]')
            from rider_pings p
           where p.user_id = o.rider_id
             and p.at between t.delivered - v_before and t.delivered + v_after),
         t.arriving, t.delivered
    from t
    join orders o on o.id = t.oid
    join kitchens k on k.id = o.kitchen_id
    left join riders rd on rd.user_id = o.rider_id
   where t.delivered < now() - interval '1 minute'
     and t.delivered > now() - interval '2 days'
     and k.synthetic = false
     and coalesce(rd.synthetic, false) = false
  on conflict (order_id) do nothing;
  get diagnostics v_added = row_count;
  return v_added;
end $$;
revoke execute on function door_rows_fill_v1() from public, anon, authenticated;

-- Every 15 minutes. cron.schedule with a name replaces the job of that name, so this runs twice safely.
create extension if not exists pg_cron;
select cron.schedule('goserve-door-rows-fill', '*/15 * * * *', 'select public.door_rows_fill_v1()');

-- undo: select cron.unschedule('goserve-door-rows-fill');
-- undo: drop function if exists door_rows_fill_v1();
-- undo: drop table if exists door_rows;
