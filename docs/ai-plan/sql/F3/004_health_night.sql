-- Story F3-S18 (epic F3): the night run and its timer.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: data_health_night_v1(day), and a timer that calls it each night at 03:30 India time.
-- The day it checks is yesterday in India (Asia/Kolkata), so the 03:30 run on 11 Dec checks 10 Dec.
-- It calls data_health_steps_v1 (002), and data_health_pings_v1 (003) only when to_regprocedure finds it (003 waits for F6).
-- Then it writes one summary row in data_health_runs (001): one row per day, a second run replaces it.
-- orders_checked: the real orders that ended in the day. It repeats 002's day window (cand, t, o), because
--   clean orders leave no finding, so the count cannot come from data_health_findings.
-- orders_clean: those orders with no finding of the day whose spoils is not empty (healthSummary.ts).
-- per_check and kitchens: the same shape as HealthSummary (packages/brain/src/healthSummary.ts).
--   Only findings of this day and this check version are counted, so a run after a params change does not count twice.
-- On any error it writes status 'failed' and the error text, and does not raise. The findings of a failed run are undone.
-- Who may call: the server only (service role, or the timer, which has no user token). Not admins, not apps.
-- Who reads: data_health_runs is read by admins only (001). Nobody writes it straight.
-- Personal data (F6): reads order_events (order id, event name, time), orders.kitchen_id, kitchens.synthetic
--   and data_health_findings. It writes counts and kitchen ids only. No rider position, no name, no phone.
-- Partner files: 001_health_tables.sql (the tables), 002_health_steps.sql (data_health_rules, data_health_steps_v1),
--   003_health_pings.sql (data_health_pings_v1).
-- Web refs (origin/main d7bd1305):
--   pg_cron and a named daily job, app/supabase/migrations/0040_prune_rider_pings.sql:3-7;
--   a named job is replaced, supabase/migrations/20261201140000_order_watch.sql:115;
--   order_events (order_id, event, created_at), app/supabase/migrations/0001_schema.sql:34-42;
--   order.delivered, app/supabase/migrations/0003_order_functions.sql:72; order.cancelled, 0013_city_model.sql:89;
--   kitchens.synthetic, app/supabase/migrations/0028_synthetic_city.sql:5;
--   server role check, supabase/migrations/20261108200000_decide_rules.sql:14;
--   grant to service_role only, app/supabase/migrations/0024_pilot_numbers.sql:195-196.

create extension if not exists pg_cron;

create or replace function data_health_night_v1(p_day date default ((now() at time zone 'Asia/Kolkata')::date - 1))
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_started timestamptz := clock_timestamp();
  v_version text;
  v_from timestamptz;
  v_to timestamptz;
  v_checked int;
  v_clean int;
  v_per_check jsonb;
  v_kitchens jsonb;
begin
  -- Only the server: the service role, or the database itself (the timer has no user token).
  if coalesce(auth.role(), '') not in ('service_role', '') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_day is null then raise exception 'day_missing'; end if;
  v_from := p_day::timestamp at time zone 'Asia/Kolkata';
  v_to := v_from + interval '1 day';

  begin
    v_version := data_health_rules() ->> 'version';
    perform data_health_steps_v1(p_day);
    if to_regprocedure('public.data_health_pings_v1(date)') is not null then
      perform data_health_pings_v1(p_day);
    end if;

    with
    -- The same day window as 002: orders whose first end row falls in the day, real kitchens only.
    cand as (
      select distinct e.order_id from order_events e
       where e.event in ('order.delivered', 'order.cancelled') and e.created_at >= v_from and e.created_at < v_to),
    t as (
      select e.order_id as oid,
             min(e.created_at) filter (where e.event = 'order.delivered') as delivered,
             min(e.created_at) filter (where e.event = 'order.cancelled') as cancelled
        from order_events e join cand c on c.order_id = e.order_id
       group by e.order_id),
    o as (
      select t.oid, r.kitchen_id as kid
        from t join orders r on r.id = t.oid join kitchens k on k.id = r.kitchen_id
       where not k.synthetic and coalesce(t.delivered, t.cancelled) >= v_from and coalesce(t.delivered, t.cancelled) < v_to),
    -- An order is spoiled when one finding of the day spoils a use. A note (empty spoils) spoils nothing.
    spoiled as (
      select distinct f.order_id from data_health_findings f
       where f.day = p_day and f.check_version = v_version and f.spoils <> '{}'),
    k as (
      select o.kid, count(*)::int as checked, count(*) filter (where s.order_id is null)::int as clean
        from o left join spoiled s on s.order_id = o.oid
       group by o.kid)
    select coalesce(sum(k.checked), 0)::int, coalesce(sum(k.clean), 0)::int,
           coalesce(jsonb_agg(jsonb_build_object(
             'kitchenId', k.kid, 'ordersChecked', k.checked, 'ordersClean', k.clean,
             'cleanShare', round(k.clean::numeric / k.checked, 3)) order by k.kid::text), '[]'::jsonb)
      into v_checked, v_clean, v_kitchens
      from k;

    select coalesce(jsonb_object_agg(c.check_name, c.n), '{}'::jsonb) into v_per_check
      from (select f.check_name, count(*)::int as n from data_health_findings f
             where f.day = p_day and f.check_version = v_version group by f.check_name) c;

    insert into data_health_runs (day, status, check_version, orders_checked, orders_clean, per_check, kitchens, error, started_at, ended_at)
    values (p_day, 'ok', v_version, v_checked, v_clean, v_per_check, v_kitchens, null, v_started, clock_timestamp())
    on conflict (day) do update set
      status = excluded.status, check_version = excluded.check_version, orders_checked = excluded.orders_checked,
      orders_clean = excluded.orders_clean, per_check = excluded.per_check, kitchens = excluded.kitchens,
      error = null, started_at = excluded.started_at, ended_at = excluded.ended_at;
  exception when others then
    -- The run row is still written, so a night that did not run is seen. No counts: HealthRun.summary is null.
    insert into data_health_runs (day, status, check_version, orders_checked, orders_clean, per_check, kitchens, error, started_at, ended_at)
    values (p_day, 'failed', coalesce(v_version, 'unknown'), null, null, '{}', '[]', sqlerrm, v_started, clock_timestamp())
    on conflict (day) do update set
      status = excluded.status, check_version = excluded.check_version, orders_checked = null, orders_clean = null,
      per_check = excluded.per_check, kitchens = excluded.kitchens, error = excluded.error,
      started_at = excluded.started_at, ended_at = excluded.ended_at;
  end;
end $$;

revoke all on function data_health_night_v1(date) from public, anon, authenticated;
grant execute on function data_health_night_v1(date) to service_role;

-- 22:00 UTC is 03:30 in India; a named job is replaced, so this file can run twice.
-- It runs after the 30-day delete of rider pings (02:00 India time, 0040_prune_rider_pings.sql).
select cron.schedule('goserve-data-health', '0 22 * * *', 'select public.data_health_night_v1()');

-- undo: select cron.unschedule('goserve-data-health'); drop function data_health_night_v1(date);
