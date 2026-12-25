-- Story F3-S22 (epic F3): keep how sure the phone was of each place (the GPS accuracy, in metres).
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it does: adds one column, rider_pings.accuracy_m, and one new function, rider_ping_v2(lat, lng, accuracy_m).
-- rider_ping_v2 calls the old rider_ping, then writes the accuracy on the row that call just made.
-- The old rider_ping(lat, lng) is not touched. An old phone keeps working, and its rows get accuracy_m null.
-- Why a new name, not a third argument with a default: two rider_ping functions would make the old two-argument call ambiguous.
-- Who may call: a signed-in rider only. Anyone else gets not_allowed, the same check as rider_ping.
-- Who reads: nobody directly. rider_pings has RLS on and no policy, as before.
-- A negative accuracy is kept as null (kitchens.location_accuracy_m has the same rule: >= 0).
-- This changes a table the web app writes. It needs the owner's yes and the web repo's session.
-- Personal data (F6): no new copy of a place, a name or a phone. accuracy_m is a number on the ping row,
--   and it goes with that row when pilot_prune deletes pings older than 30 days.
-- Partner files: docs/ai-plan/sql/F3/001_health_tables.sql (the health tables the weak GPS check writes to).
-- Web refs (origin/main d7bd1305):
--   rider_pings (user_id, at default now(), lat, lng), RLS on, no policy, app/supabase/migrations/0024_pilot_numbers.sql:6-10;
--   rider_ping, grants, app/supabase/migrations/0024_pilot_numbers.sql:24-25;
--   pilot_prune deletes pings after 30 days, app/supabase/migrations/0024_pilot_numbers.sql:30;
--   newest rider_ping, supabase/migrations/20261114150000_tracking_from_the_order.sql:15-27;
--   kitchens.location_accuracy_m real check (>= 0), supabase/migrations/20261106120000_kitchen_location_drop_point.sql:9.

alter table rider_pings add column if not exists accuracy_m real;

create or replace function rider_ping_v2(p_lat double precision, p_lng double precision, p_accuracy_m double precision) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from riders where user_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  -- Moves the rider's place, adds the ping and refreshes the tracker, as before.
  perform rider_ping(p_lat, p_lng);
  -- now() is the same inside one call, and rider_ping's insert uses the default now(). So this finds that one row.
  update rider_pings set accuracy_m = case when p_accuracy_m >= 0 then p_accuracy_m end
   where user_id = auth.uid() and at = now();
end $$;
revoke all on function rider_ping_v2(double precision, double precision, double precision) from public, anon;
grant execute on function rider_ping_v2(double precision, double precision, double precision) to authenticated;

-- undo: drop function rider_ping_v2(double precision, double precision, double precision);
-- undo: alter table rider_pings drop column accuracy_m;
