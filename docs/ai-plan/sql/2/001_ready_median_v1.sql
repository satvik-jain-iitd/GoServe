-- Epic 2, story 2-S18: the trusted 14-day median of a kitchen's cook time, as a server function.
-- Story 2-S18. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: ready_median_v1(p_kitchen, p_at, p_rules) answers jsonb { minutes, from, n }, from = hour | kitchen | default.
-- It is the SQL copy of packages/brain/src/readyTimeMedian.ts (2-S05): the same answers as the golden set (2-S13).
-- Shape copied from the web's hour median function (app/supabase/migrations/0032_dispatch_batch.sql:54-72, d7bd1305).
-- The old function is left as it is. Ours adds:
--   * the trust filter: a cook time from 60 to 5400 seconds (1 to 90 minutes), both ends kept;
--   * the no-peek rule: Accept before p_at, Ready at or before p_at, Accept inside the window before p_at (not now());
--   * the first Accept and the first Ready of each order only, as readReadyTimeHistory (2-S03) does.
-- Numbers come from p_rules, with the defaults of READY_TIME_PARAMS (ready_median@1).

create or replace function ready_median_v1(p_kitchen uuid, p_at timestamptz, p_rules jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_days integer := coalesce((p_rules ->> 'prep_window_days')::integer, 14);
        v_min integer := coalesce((p_rules ->> 'prep_min_orders')::integer, 30);
        v_def double precision := coalesce((p_rules ->> 'prep_default_min')::double precision, 15);
        v_lo double precision := coalesce((p_rules ->> 'prep_min_s')::double precision, 60);
        v_hi double precision := coalesce((p_rules ->> 'prep_max_s')::double precision, 5400);
        v_hour integer := extract(hour from p_at at time zone 'Asia/Kolkata');
        v_n integer; v_med double precision; v_kn integer; v_kmed double precision;
begin
  with acc as (
    select order_id, min(created_at) as at from order_events
    where kitchen_id = p_kitchen and event = 'order.accepted' group by order_id
  ), rdy as (
    select order_id, min(created_at) as at from order_events
    where kitchen_id = p_kitchen and event = 'order.ready' group by order_id
  ), cooked as (
    select extract(epoch from (r.at - a.at)) as secs,
           extract(hour from a.at at time zone 'Asia/Kolkata') = v_hour as same_hour
    from acc a join rdy r on r.order_id = a.order_id
    where a.at > p_at - make_interval(days => v_days)
      and a.at < p_at
      and r.at <= p_at
      and extract(epoch from (r.at - a.at)) between v_lo and v_hi
  )
  select count(*) filter (where same_hour),
         percentile_cont(0.5) within group (order by secs) filter (where same_hour),
         count(*),
         percentile_cont(0.5) within group (order by secs)
    into v_n, v_med, v_kn, v_kmed
  from cooked;

  if v_n >= v_min then return jsonb_build_object('minutes', v_med / 60, 'from', 'hour', 'n', v_n); end if;
  if v_kn >= v_min then return jsonb_build_object('minutes', v_kmed / 60, 'from', 'kitchen', 'n', v_kn); end if;
  return jsonb_build_object('minutes', v_def, 'from', 'default', 'n', v_kn);
end $$;

revoke execute on function ready_median_v1(uuid, timestamptz, jsonb) from public, anon, authenticated;

-- undo: drop function if exists ready_median_v1(uuid, timestamptz, jsonb);
