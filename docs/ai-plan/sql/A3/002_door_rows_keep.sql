-- Story A3-S03 (epic A3): delete door rows on time and with the account.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. No agent applies this file. Apply it together with 001_door_rows.sql and 003_door_rows_v1.sql.
-- What it does:
--   1. A settings row door_rows_keep_days, 30 at the start. The privacy page promises 30 days for rider places.
--   2. door_rows_prune_v1() deletes door rows whose delivered_at is older than that many days.
--      It reads the settings row on each run. Missing or not a number: 30.
--   3. pg_cron job goserve-prune-door-rows runs it each night at 20:45 UTC (02:15 India), after the ping prune at 02:00.
--   4. Trigger orders_door_rows_forget deletes the door row of one order when its drop_lat goes from a value to null.
--      The account purge does that (purge_deleted_accounts_v2 blanks drop_lat and drop_lng).
--      So the web purge function is not changed.
-- Personal data (F6): door rows hold places. F6 decides the number of days. More than 30 days needs F6 and the owner's yes.
-- Who may call: nobody directly. Execute is revoked from public, anon and authenticated.
--   The prune runs from pg_cron. The forget function runs only as the trigger.
-- Who reads / writes settings: only the service role, as on the web. This file adds one row only.
-- Partner files: 001_door_rows.sql (the table door_rows), 003_door_rows_v1.sql (the read).
-- Web refs (origin/main d7bd1305):
--   privacy promise of 30 days for rider places: app/supabase/migrations/0040_prune_rider_pings.sql:1.
--   ping prune at 20:30 UTC, cron.schedule by name: app/supabase/migrations/0040_prune_rider_pings.sql:3-7.
--   settings (name primary key, value jsonb), RLS on, revoke all: supabase/migrations/20261029100000_settings.sql:4-14.
--   settings read as (value #>> '{}'): supabase/migrations/20261104120000_sim_groups.sql:17.
--   purge blanks drop_lat, drop_lng: supabase/migrations/20261201190000_purge_money_note.sql:17-35 (line 34).
--   orders.drop_lat, drop_lng: supabase/migrations/20261106120000_kitchen_location_drop_point.sql:5-6.

-- 1. The keep days. A row that exists already is kept as it is.
insert into settings (name, value) values ('door_rows_keep_days', '30'::jsonb)
on conflict (name) do nothing;

-- 2. The nightly prune. Returns the rows deleted.
create or replace function door_rows_prune_v1() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_days numeric;
  v_deleted integer;
begin
  select case when jsonb_typeof(value) = 'number' then (value #>> '{}')::numeric end
    into v_days from settings where name = 'door_rows_keep_days';
  v_days := coalesce(v_days, 30);
  delete from door_rows where delivered_at < now() - make_interval(days => v_days::integer);
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;
revoke execute on function door_rows_prune_v1() from public, anon, authenticated;

-- 3. Each night at 20:45 UTC. cron.schedule with a name replaces the job of that name, so this runs twice safely.
create extension if not exists pg_cron;
select cron.schedule('goserve-prune-door-rows', '45 20 * * *', 'select public.door_rows_prune_v1()');

-- 4. Forget the door row when the purge blanks the order's pin.
create or replace function door_rows_forget() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from door_rows where order_id = new.id;
  return null;
end $$;
revoke execute on function door_rows_forget() from public, anon, authenticated;

drop trigger if exists orders_door_rows_forget on orders;
create trigger orders_door_rows_forget
  after update of drop_lat on orders
  for each row
  when (old.drop_lat is not null and new.drop_lat is null)
  execute function door_rows_forget();

-- undo: select cron.unschedule('goserve-prune-door-rows');
-- undo: drop trigger if exists orders_door_rows_forget on orders;
-- undo: drop function if exists door_rows_forget();
-- undo: drop function if exists door_rows_prune_v1();
-- undo: delete from settings where name = 'door_rows_keep_days';
