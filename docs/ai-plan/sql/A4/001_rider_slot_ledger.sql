-- Story A4-S15: rider_slot_ledger, the table of hour-by-hour rider sums.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one row per slot (a day and the slot's start time).
-- Each row holds sums only: online minutes, busy minutes, trips, orders ready, open sessions.
-- It has no rider id, no name and no phone. So the sums stay true after rider lines are removed.
-- The day and the slot start are the primary key. Saving the same slot twice keeps one row
-- (the filler uses insert ... on conflict (day, slot_start) do update).
-- Who reads: admins only (is_admin()). A signed-in rider or customer gets no row back.
-- Who writes: no app. Only the server's filler job (service role, a later story) writes rows.
-- Web refs (origin/main d7bd1305):
--   RLS lines copied from kitchen_active_log: supabase/migrations/20261110120000_kitchen_turn_on.sql:14-17.
--   is_admin(): supabase/migrations/20261206130000_staff_rights_google_only.sql:21.
-- The name rider_slot_ledger is new: it is not on origin/main.

create table if not exists rider_slot_ledger (
  day date not null,
  slot_start timestamptz not null,
  slot_minutes int not null default 60,
  online_min numeric not null,
  busy_min numeric not null,
  trips int not null,
  orders_ready int not null,
  open_sessions int not null,
  filled_at timestamptz not null default now(),
  primary key (day, slot_start)
);

alter table rider_slot_ledger enable row level security;
revoke all on rider_slot_ledger from public, anon, authenticated;
grant select on rider_slot_ledger to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'rider_slot_ledger' and policyname = 'rider_slot_ledger_admin_read') then
    create policy rider_slot_ledger_admin_read on rider_slot_ledger for select to authenticated using (is_admin());
  end if;
end $$;

-- undo:
-- drop table if exists rider_slot_ledger;
