-- Epic 9, story 9-S14: per-pin counts from the server, for the next kitchen.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Needs A1's docs/ai-plan/sql/A1/001_lost_demand.sql first (the lost_demand table of A1-S11).
-- F6 sets how long rows are kept in lost_demand and area_requests. Until then, rows stay.
-- What it does: next_kitchen_demand_v1(p_from, p_to) gives one row per pin and India day:
-- pin, day, looked_not_asked and askers. Looks are lost_demand rows of kind 'not_served'; asks are area_requests rows.
-- Each person counts once per pin, on the India day of their newest look or ask. An ask is also a look.
-- The same rules as packages/brain/src/nextKitchenPinDays.ts (9-S02), in SQL. The row shape matches NextKitchenPinDay there.
-- Who may call: admins only. Anyone else gets 'not_allowed'. Nobody reads either table directly.
-- Personal data (F6): the answer is counts only. No user id, phone, name, address, lat or lng leaves the function.
-- Partner files: docs/ai-plan/sql/A1/001_lost_demand.sql (A1-S11); docs/ai-plan/sql/9/003_candidate_places_fns.sql (same admin-only shape).
-- Web refs (origin/main d7bd1305): area_requests (user_id, pin, created_at; one row per person and pin),
--   supabase/migrations/20261108230000_area_requests.sql:3-11; the is_admin check and 'not_allowed',
--   app/supabase/migrations/0026_pilot_pins_per_kitchen.sql:9-10; is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create or replace function next_kitchen_demand_v1(p_from date, p_to date)
returns table (pin text, day date, looked_not_asked int, askers int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_allowed'; end if;
  return query
    with ev as (
      select l.user_id, l.pin, l.at, false as asked
      from lost_demand l
      where l.kind = 'not_served' and l.stage = 'look' and l.pin ~ '^[0-9]{6}$'
        and (l.at at time zone 'Asia/Kolkata')::date between p_from and p_to
      union all
      select a.user_id, a.pin, a.created_at, true
      from area_requests a
      where a.pin ~ '^[0-9]{6}$'
        and (a.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to
    ), person as (
      -- One line per person and pin: their newest time, and whether they ever asked.
      select e.user_id, e.pin, max(e.at) as newest, bool_or(e.asked) as asked
      from ev e
      group by e.user_id, e.pin
    )
    select p.pin,
           (p.newest at time zone 'Asia/Kolkata')::date,
           (count(*) filter (where not p.asked))::int,
           (count(*) filter (where p.asked))::int
    from person p
    group by p.pin, (p.newest at time zone 'Asia/Kolkata')::date
    order by 1, 2;
end $$;
revoke all on function next_kitchen_demand_v1(date, date) from public, anon;
grant execute on function next_kitchen_demand_v1(date, date) to authenticated;

-- undo: drop function if exists next_kitchen_demand_v1(date, date);
