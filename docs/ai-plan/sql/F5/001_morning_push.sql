-- Story F5-S14 (epic F5): a short push each morning.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: one outbox table (brief_push_outbox), brief_push_queue_v1(), and a timer at 02:30 UTC (08:00 India time).
-- Each run queues one row for yesterday's India day (Asia/Kolkata). day is the key, so a second run queues nothing.
-- It runs after the night health run (03:30 India time, F3's 004_health_night.sql), so the day's data_health_runs row is there.
-- The SQL only queues the day. It sends nothing. The push words come from briefPushText (F5-S18) in the sender.
-- The sender is web repo work and does not exist yet. Missing web sender: a job that takes brief_push_outbox rows
--   (sets taken_at) and pushes to admin devices only, with the words of briefPushText. No push path on the web fits:
--   push_outbox needs an order_id and its kind check allows only order, kitchen_open and kitchen_alert.
-- Audience: admin devices only. Never a customer, a kitchen user or a rider.
-- Who may call: the server only (service role, or the timer, which has no user token). Not admins, not apps.
-- Who reads or writes the table: nobody through the apps. RLS on, no policy, revoke all. Only the function writes.
-- Personal data (F6): none. A row holds a date and two times. No name, no phone, no token, no device.
-- Partner files: F3/001_health_tables.sql (data_health_runs), F3/004_health_night.sql (data_health_night_v1, the timer pattern);
--   packages/brain/src/briefPush.ts (briefPushText, F5-S18).
-- Web refs (origin/main d7bd1305):
--   an outbox row, taken_at, closed to apps, app/supabase/migrations/0045_push_outbox.sql:9-19;
--   a sender that takes it, service role only, app/supabase/migrations/0045_push_outbox.sql:38-50;
--   push_outbox kind check (order, kitchen_open, kitchen_alert), supabase/migrations/20261201150000_kitchen_alert.sql:38-39;
--   staff push goes through push_subscriptions by user id (kitchen staff only), supabase/migrations/20261201150000_kitchen_alert.sql:27;
--   pg_cron and a named daily job, app/supabase/migrations/0040_prune_rider_pings.sql:3-7;
--   server role check, supabase/migrations/20261108200000_decide_rules.sql:14.

create extension if not exists pg_cron;

-- One row per India day. taken_at is set by the sender when it takes the row.
create table if not exists brief_push_outbox (
  day date primary key,
  created_at timestamptz not null default now(),
  taken_at timestamptz
);
alter table brief_push_outbox enable row level security;
revoke all on brief_push_outbox from public, anon, authenticated;

create or replace function brief_push_queue_v1()
returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Only the server: the service role, or the database itself (the timer has no user token).
  if coalesce(auth.role(), '') not in ('service_role', '') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into brief_push_outbox (day)
  values ((now() at time zone 'Asia/Kolkata')::date - 1)
  on conflict (day) do nothing;
end $$;

revoke all on function brief_push_queue_v1() from public, anon, authenticated;
grant execute on function brief_push_queue_v1() to service_role;

-- The job is taken away by name first (only if it is there), then made again, so this file can run twice.
select cron.unschedule(jobid) from cron.job where jobname = 'goserve-morning-brief';
-- 02:30 UTC is 08:00 in India.
select cron.schedule('goserve-morning-brief', '30 2 * * *', 'select public.brief_push_queue_v1()');

-- undo: select cron.unschedule('goserve-morning-brief');
-- undo: drop function brief_push_queue_v1(); drop table brief_push_outbox;
