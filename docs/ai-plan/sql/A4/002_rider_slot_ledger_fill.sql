-- Story A4-S16: fill_rider_slot_ledger_v1, the fill of the slot sums for one India day.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it does: for one day it adds up, per India hour, rider minutes online, busy minutes, trips,
-- orders that turned Ready, and open sessions. It saves one row per hour that has any number above 0.
-- It mirrors riderLedgerOf (packages/brain/src/riderLedger.ts, A4-S07) fed by riderSessionsOf
-- (riderSessions.ts, A4-S04, pairing by changeSpans.ts) and minutesBySlot (slotMinutes.ts, A4-S05).
-- Same edges as the TypeScript:
--   An hour is [start, start + 1 hour) on the India clock; the day is [p_day 00:00, p_day + 1 00:00) India time.
--   Online: only lines of the day count. A line with new_value true starts a span (a second true keeps the
--   first start); any other value ends it. An off with no on before it is skipped. A span with no end runs to
--   the day's end and counts as open. Spans of one rider that overlap are joined (range_agg), then cut at the hours.
--   Busy: per order, from its last order.assigned to orders.delivered_at, kept per rider (the order id when no
--   rider), joined with range_agg so overlaps count once, then cut at the hours. Not cut by online time.
--   Trips: by the hour of orders.delivered_at. Orders ready: by the hour of the order's first order.ready.
--   Minutes are exact (no rounding), as minutesBetween.
-- Two known gaps from the TypeScript, on purpose:
--   riderLedgerOf gives 24 rows; this writes only hours with a number above 0 (an absent hour reads as 0).
--   open_sessions is per hour here: an open session counts in the hour it started, so the column's sum is
--   the TypeScript's day-level openSessions.
-- A day with no rider online line writes nothing and returns 0, even if orders were delivered that day.
-- A rerun updates the same rows (on conflict (day, slot_start) do update). Only filled_at moves.
-- ponytail: a rerun never removes a row whose hour has fallen to 0; add a cleanup only if lines get edited after the fact.
-- Its test: the golden day of A4-S11 (packages/brain/src/golden/roster.golden.ts, 12 Dec 2026). The 13:00 row
-- must say 150 online, 120 busy, 6 trips; the day must have 4 rows (11:00 to 14:00).
-- Who may call: only the server role (service_role). Anyone else gets the error not_allowed.
-- Who reads the rows: admins only, by the table's policy (001). Who writes: only this function.
-- Personal data (F6): it reads rider ids and order ids, but writes sums only. No rider id, name or phone is saved.
-- Partner files: 001_rider_slot_ledger.sql (A4-S15, the table); F1/001_state_changes.sql (F1-S10, the on and off lines).
-- Web refs (origin/main d7bd1305):
--   India day by 'Asia/Kolkata': app/supabase/migrations/0017_day_numbers.sql:5.
--   order_events (order_id, event, created_at): app/supabase/migrations/0001_schema.sql:34-42.
--   Event names: supabase/migrations/20261124100000_order_stage_minutes.sql:11-16; 'order.assigned' is written at
--   app/supabase/migrations/0018_dispatch.sql:59; 'order.ready' at app/supabase/migrations/0003_order_functions.sql:70.
--   orders.rider_id: app/supabase/migrations/0013_city_model.sql:42. orders.delivered_at: supabase/migrations/20261114090000_rider_change_paid.sql:3.
--   Server role check: supabase/migrations/20261108200000_decide_rules.sql:14.
--   The name fill_rider_slot_ledger_v1 is new: it is not on origin/main.

create or replace function fill_rider_slot_ledger_v1(p_day date) returns int
language plpgsql security definer set search_path = public
as $$
declare
  d0 timestamptz := p_day::timestamp at time zone 'Asia/Kolkata';
  d1 timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Kolkata';
  n int;
begin
  -- An app login is refused. The server role and the nightly pg_cron job (no login, auth.role() empty) may run it.
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then raise exception 'not_allowed'; end if;
  -- A rerun first clears the day, so an hour that fell to 0 does not keep an old row.
  delete from rider_slot_ledger where day = p_day;
  if not exists (select 1 from state_changes
                  where thing = 'rider' and field = 'online' and at >= d0 and at < d1) then
    return 0;
  end if;

  with lines as (
    select x.id, x.thing_id, x.at, x.is_on,
           coalesce(lag(x.is_on) over (partition by x.thing_id order by x.at, x.id), false) as prev_on
      from (select c.id, c.thing_id, c.at, coalesce(c.new_value = 'true'::jsonb, false) as is_on
              from state_changes c
             where c.thing = 'rider' and c.field = 'online' and c.at >= d0 and c.at < d1) x
  ),
  sessions as (
    select s.thing_id::text as who, s.at as s_from, coalesce(e.at, d1) as s_to, e.at is null as open
      from lines s
      left join lateral (
        select l.at from lines l
         where l.thing_id = s.thing_id and not l.is_on and (l.at, l.id) > (s.at, s.id)
         order by l.at, l.id limit 1) e on true
     where s.is_on and not s.prev_on
  ),
  online as (
    select who, range_agg(tstzrange(s_from, s_to)) as mr from sessions group by who
  ),
  given as (
    select coalesce(o.rider_id::text, o.id::text) as who, g.at as g_from, o.delivered_at as g_to
      from orders o
      cross join lateral (select max(e.created_at) as at from order_events e
                           where e.order_id = o.id and e.event = 'order.assigned') g
     where o.delivered_at is not null and o.delivered_at > d0 and g.at < d1 and g.at < o.delivered_at
  ),
  busy as (
    select who, range_agg(tstzrange(g_from, g_to)) as mr from given group by who
  ),
  ready as (
    select min(e.created_at) as at from order_events e where e.event = 'order.ready' group by e.order_id
    having min(e.created_at) >= d0 and min(e.created_at) < d1
  ),
  slots as (
    select s as slot_start, tstzmultirange(tstzrange(s, s + interval '1 hour')) as hr
      from generate_series(d0, d1 - interval '1 hour', interval '1 hour') s
  ),
  sums as (
    select sl.slot_start,
      coalesce((select sum(extract(epoch from upper(r) - lower(r))) from online w, unnest(w.mr * sl.hr) r), 0) / 60 as online_min,
      coalesce((select sum(extract(epoch from upper(r) - lower(r))) from busy b, unnest(b.mr * sl.hr) r), 0) / 60 as busy_min,
      (select count(*) from orders o where o.delivered_at >= sl.slot_start and o.delivered_at < sl.slot_start + interval '1 hour')::int as trips,
      (select count(*) from ready r where r.at >= sl.slot_start and r.at < sl.slot_start + interval '1 hour')::int as orders_ready,
      (select count(*) from sessions s where s.open and s.s_from >= sl.slot_start and s.s_from < sl.slot_start + interval '1 hour')::int as open_sessions
      from slots sl
  )
  insert into rider_slot_ledger (day, slot_start, slot_minutes, online_min, busy_min, trips, orders_ready, open_sessions, filled_at)
  select p_day, slot_start, 60, online_min, busy_min, trips, orders_ready, open_sessions, now()
    from sums
   where online_min > 0 or busy_min > 0 or trips > 0 or orders_ready > 0 or open_sessions > 0
  on conflict (day, slot_start) do update
    set slot_minutes = excluded.slot_minutes, online_min = excluded.online_min, busy_min = excluded.busy_min,
        trips = excluded.trips, orders_ready = excluded.orders_ready, open_sessions = excluded.open_sessions,
        filled_at = excluded.filled_at;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function fill_rider_slot_ledger_v1(date) from public, anon, authenticated;
grant execute on function fill_rider_slot_ledger_v1(date) to service_role;

-- undo:
-- drop function if exists fill_rider_slot_ledger_v1(date);
