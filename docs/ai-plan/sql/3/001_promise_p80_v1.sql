-- Epic 3, story 3-S12: the learned promise numbers and the p80 promise, as a server function.
-- Story 3-S12. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: a versioned params row `promise_rules` (mode shadow, the numbers of 3-S01), and
-- promise_p80_v1(p_kitchen, p_at) that answers jsonb { promisedMin, n, ruleVersion }.
-- It is the SQL copy of packages/brain/src/promiseP80Seen.ts (3-S15) and promiseP80.ts (3-S03): the same filters
-- (same kitchen, delivered before p_at, placed in the last 14 days, the same India hour), percentile_cont(0.8),
-- rounded up to 5, floor 25, cap 60. Fewer than 20 past orders: the fixed 45 and ruleVersion promise_p80_fallback@1.
-- Shape copied from on_time_promise_rules() and its params insert (web supabase/migrations/20261028030000_on_time_promise.sql:4-17, d7bd1305).
-- It does not touch on_time_promise or orders_set_promise. Mode shadow: nothing reads it to set a promise.

insert into params (session_id, key, value, version)
select 'global', 'promise_rules',
  '{"mode": "shadow", "fixed_min": 45, "percentile": 80, "min_orders": 20, "lookback_days": 14, "round_to": 5, "floor_min": 25, "cap_min": 60}'::jsonb, 1
where not exists (select 1 from params where session_id = 'global' and key = 'promise_rules');

create or replace function promise_p80_v1(p_kitchen uuid, p_at timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_rules jsonb := coalesce(
    (select value from params where session_id = 'global' and key = 'promise_rules' and kitchen_id is null order by version desc limit 1),
    '{"fixed_min": 45, "percentile": 80, "min_orders": 20, "lookback_days": 14, "round_to": 5, "floor_min": 25, "cap_min": 60}'::jsonb);
  v_version integer := coalesce(
    (select version from params where session_id = 'global' and key = 'promise_rules' and kitchen_id is null order by version desc limit 1), 1);
  v_fixed integer := (v_rules ->> 'fixed_min')::integer;
  v_round integer := (v_rules ->> 'round_to')::integer;
  v_n integer;
  v_p numeric;
begin
  select count(*), percentile_cont((v_rules ->> 'percentile')::numeric / 100) within group (order by extract(epoch from (o.delivered_at - o.created_at)) / 60)
    into v_n, v_p
  from orders o
  where o.kitchen_id = p_kitchen
    and o.status = 'delivered'
    and o.delivered_at is not null
    and o.delivered_at < p_at
    and o.created_at >= p_at - make_interval(days => (v_rules ->> 'lookback_days')::integer)
    and extract(hour from o.created_at at time zone 'Asia/Kolkata') = extract(hour from p_at at time zone 'Asia/Kolkata');

  if v_n < (v_rules ->> 'min_orders')::integer then
    return jsonb_build_object('promisedMin', v_fixed, 'n', v_n, 'ruleVersion', 'promise_p80_fallback@' || v_version);
  end if;
  return jsonb_build_object(
    'promisedMin', greatest((v_rules ->> 'floor_min')::integer, least((v_rules ->> 'cap_min')::integer, (ceil(v_p / v_round) * v_round)::integer)),
    'n', v_n,
    'ruleVersion', 'promise_p80@' || v_version);
end $$;
revoke all on function promise_p80_v1(uuid, timestamptz) from public, anon, authenticated;

-- undo: drop function if exists promise_p80_v1(uuid, timestamptz); delete from params where key = 'promise_rules';
