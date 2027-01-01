-- Story A4-S18: the nightly timer for the fill of rider_slot_ledger.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it does: one pg_cron job named 'goserve-rider-slot-ledger' runs fill_rider_slot_ledger_v1 each night.
-- When: '0 19 * * *' is 19:00 UTC, which is 00:30 in India (UTC + 5:30). A quiet hour: no orders run then.
-- Which day: the India day before. At 00:30 India time on 13 Dec 2026, (now() at time zone 'Asia/Kolkata')::date
-- is 13 Dec, minus 1 is 12 Dec 2026, so the job fills 12 Dec.
-- Safe to run twice: cron.schedule with a name replaces the job of that name, so there is always one job.
-- Who runs it: pg_cron itself, with no app login (auth.role() is empty), which the fill lets in (002).
-- No app can call this file's job. Who reads the rows: admins only (001).
-- Personal data (F6): none here. The job passes a date only; the fill writes sums only.
-- Partner files: 001_rider_slot_ledger.sql (A4-S15, the table); 002_rider_slot_ledger_fill.sql (A4-S16, the fill).
-- Web refs (origin/main d7bd1305):
--   Named job, safe to run twice: app/supabase/migrations/0040_prune_rider_pings.sql:3-7.
--   Same shape: supabase/migrations/20261124200000_otp_purge.sql:12.
--   The job name goserve-rider-slot-ledger is new: it is not on origin/main.

create extension if not exists pg_cron;

select cron.schedule('goserve-rider-slot-ledger', '0 19 * * *', $$select public.fill_rider_slot_ledger_v1(((now() at time zone 'Asia/Kolkata')::date - 1))$$);

-- undo: select cron.unschedule('goserve-rider-slot-ledger');
