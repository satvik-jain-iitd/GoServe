-- Story F1-S17: keep the lesson of a ride and of an order when positions and accounts are deleted.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- WAITS FOR THE LAWYER (F6-S13). Do not apply until keep list v2 marks K01, K03, K24 and K25 "yes" or "changed".
-- Today every rule below is lawyer "open" in KEEP_LIST_V1 (packages/brain/src/keepList.ts). If v2 changes a rule, change this file first.
-- What it does, in 3 parts:
--   1. ride_summaries: one line per delivered order: path_m, ride_sec, pings, longest_gap_sec. No lat, no lng, no rider id, no name.
--   2. fill_ride_summaries(): each night at 20:00 UTC, before the 30-day ping delete at 20:30 UTC, it sums the pings of each new ride.
--   3. orders_name_off(user): takes the name off a customer's orders and keeps the rest. Used only if v2 says K01 is "name_off".
-- Keep rules and the F6 decision each one follows:
--   K25 (ride_summaries, keep 365 days, kept on account delete): part 1 and 2. If v2 says K25 may not stay, do not apply this file.
--   K03 (rider_pings, delete at 30 days): untouched. The web's pilot_prune still deletes them. The summary is made before.
--   K01 (orders) onAccountDelete "delete" (v1): the web delete_my_account deletes the order. ride_summaries and shown_times (K24) go
--     with it by on delete cascade. Nothing more is needed.
--   K01 onAccountDelete "name_off" (if v2 says so): one web change, not in this file: in delete_my_account,
--     "delete from orders where session_id = v_me::text" becomes "perform orders_name_off(v_me)". Then the order stays with
--     kitchen_id, created_at, updated_at, status, items and total_paise; shown_times and ride_summaries stay with it.
--   K24 (shown_times, delete with the order): already true by 002_shown_times.sql (on delete cascade).
-- Who may call: fill_ride_summaries: the server role and pg_cron only. orders_name_off: the server role, or the customer's own
--   delete_my_account (it runs as the owner, so no grant to authenticated is needed). Not public, not anon, not authenticated.
-- Who reads: ride_summaries: admins only. Who writes: only fill_ride_summaries.
-- Personal data (F6): the fill joins rider_pings (lat, lng) to orders.rider_id. Only sums leave the join: no position, no rider id,
--   no name, no phone is copied. Personal data: F6 must agree to this join before apply.
-- Names changed from the story: "notes" is the web column instructions, plus money_due_note (added 1 Dec). address is not null on
--   the web, so it is set to '[deleted]', as the web purge does. rideSummaryOf is rideSummary in packages/brain/src/rideSummary.ts,
--   whose earth radius is 6371000 m; this file uses the same.
-- Partner files: 002_shown_times.sql (shown_times), packages/brain/src/rideSummary.ts (the maths, F1-S09),
--   packages/brain/src/deletePlan.ts and keepList.ts (F6-S06, the K rules).
-- Web refs (origin/main d7bd1305):
--   rider_pings (user_id, at, lat, lng), no order id: app/supabase/migrations/0024_pilot_numbers.sql:6-10.
--   pick-up and delivery times from order_events: app/supabase/migrations/0024_pilot_numbers.sql:107-110.
--   pilot_prune deletes pings over 30 days: app/supabase/migrations/0024_pilot_numbers.sql:188-196.
--   the nightly job at 20:30 UTC: app/supabase/migrations/0040_prune_rider_pings.sql:7.
--   orders.rider_id: app/supabase/migrations/0013_city_model.sql:42. orders columns: app/supabase/migrations/0001_schema.sql:19-32.
--   delete_my_account deletes orders: supabase/migrations/20261116110000_delete_clears_requests_codes.sql:30.
--   the name-off columns: purge_deleted_accounts_v2, supabase/migrations/20261201190000_purge_money_note.sql:34-35.
--   the server-role check: supabase/migrations/20261108200000_decide_rules.sql:14.

-- 1. One summary per ride. No position column on purpose (K25).
create table if not exists ride_summaries (
  order_id uuid primary key references orders (id) on delete cascade,
  path_m integer,
  ride_sec integer not null,
  pings integer not null,
  longest_gap_sec integer,
  made_at timestamptz not null default now()
);

alter table ride_summaries enable row level security;
revoke all on ride_summaries from public, anon, authenticated;
grant select on ride_summaries to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'ride_summaries' and policyname = 'ride_summaries_admin_read') then
    create policy ride_summaries_admin_read on ride_summaries for select to authenticated using (is_admin());
  end if;
end $$;

-- 2. The nightly fill. Same maths as rideSummary (F1-S09): pings from pick-up to delivery, both included, sorted by time;
-- path by haversine, rounded to whole metres; 0 or 1 ping gives a null path and a null gap.
-- Only rides delivered in the last 30 days: older ones have no pings left to sum.
create or replace function fill_ride_summaries() returns integer
language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  -- pg_cron runs with no login, so auth.role() is null there. A signed-in app user is refused.
  if auth.uid() is not null or coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'not_allowed';
  end if;
  insert into ride_summaries (order_id, path_m, ride_sec, pings, longest_gap_sec)
  select r.order_id,
         case when s.n >= 2 then round(s.metres)::integer end,
         round(extract(epoch from r.delivered_at - r.picked_at))::integer,
         s.n,
         case when s.n >= 2 then round(s.gap_sec)::integer end
  from (
    select o.id as order_id, o.rider_id,
           min(e.created_at) filter (where e.event = 'order.picked_up') as picked_at,
           min(e.created_at) filter (where e.event = 'order.delivered') as delivered_at
    from orders o join order_events e on e.order_id = o.id
    where o.status = 'delivered' and o.rider_id is not null
      and not exists (select 1 from ride_summaries x where x.order_id = o.id)
    group by o.id, o.rider_id
  ) r
  cross join lateral (
    select count(*)::integer as n,
           coalesce(sum(2 * 6371000 * asin(sqrt(
             power(sin(radians(p.lat - p.plat) / 2), 2)
             + cos(radians(p.plat)) * cos(radians(p.lat)) * power(sin(radians(p.lng - p.plng) / 2), 2)))), 0) as metres,
           max(extract(epoch from p.at - p.pat)) as gap_sec
    from (
      select k.at, k.lat, k.lng,
             lag(k.at) over w as pat, lag(k.lat) over w as plat, lag(k.lng) over w as plng
      from rider_pings k
      where k.user_id = r.rider_id and k.at >= r.picked_at and k.at <= r.delivered_at
      window w as (order by k.at)
    ) p
  ) s
  where r.picked_at is not null and r.delivered_at is not null
    and r.delivered_at > now() - interval '30 days';
  get diagnostics c = row_count;
  return c;
end $$;
revoke all on function fill_ride_summaries() from public, anon, authenticated;
grant execute on function fill_ride_summaries() to service_role;

-- 20:00 UTC, before the web's prune at 20:30 UTC. A ride is summed the first night after delivery, 29 nights before its pings go.
-- cron.schedule with a name replaces the job of that name, so this line can run twice.
select cron.schedule('goserve-fill-ride-summaries', '0 20 * * *', 'select public.fill_ride_summaries()');

-- 3. Name off, keep the order (K01 "name_off" only). Same columns and values as the web purge_deleted_accounts_v2.
-- Keeps kitchen_id, created_at, updated_at, status, items and total_paise.
create or replace function orders_name_off(p_user uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  if p_user is null then raise exception 'invalid_request'; end if;
  if coalesce(auth.role(), '') <> 'service_role' and auth.uid() is distinct from p_user then
    raise exception 'not_allowed';
  end if;
  update orders set customer_name = null, customer_phone = null, address = '[deleted]', drop_lat = null, drop_lng = null,
                    instructions = null, pin_code = null, money_due_note = null
    where session_id = p_user::text;
  get diagnostics c = row_count;
  return c;
end $$;
revoke all on function orders_name_off(uuid) from public, anon, authenticated;
grant execute on function orders_name_off(uuid) to service_role;

-- undo: select cron.unschedule('goserve-fill-ride-summaries');
-- undo: drop function if exists orders_name_off(uuid); drop function if exists fill_ride_summaries();
-- undo: drop table if exists ride_summaries;
