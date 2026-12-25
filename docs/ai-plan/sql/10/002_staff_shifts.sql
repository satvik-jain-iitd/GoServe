-- Story 10-S16 (epic 10): where planned kitchen shifts are kept.
-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- The keep period waits for F6. F6 decides how long shift rows are kept.
-- How to undo it: see the "-- undo:" line at the end.
-- What it keeps: one row per planned shift (kitchen, staff user id, start, end, typed by, typed at).
-- No name and no phone are kept. Only the user id, which is personal data.
-- staff_user_id has no foreign key to auth.users on purpose: what happens to a deleted account is F6's call.
-- The name starts with kitchen_ so it never meets a web table name (no shift table on the web).
-- Checks: the end is after the start, and a shift is at most 14 hours. A shift past midnight is fine.
-- Who writes: staff of the kitchen add shifts for their own kitchen only, stamped with their own id.
-- Who reads: staff of the kitchen read their own kitchen's shifts. An admin reads all.
--   A customer is not kitchen staff, so reads none.
-- Nobody changes or deletes a row: no update or delete grant, no update or delete policy.
-- Web refs (origin/main d7bd1305):
--   kitchens (id), app/supabase/migrations/0001_schema.sql:4-8;
--   kitchen_staff (kitchen_id, user_id), app/supabase/migrations/0011_kitchen_staff.sql:4-9;
--   is_my_kitchen(uuid), app/supabase/migrations/0011_kitchen_staff.sql:14-19;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create table if not exists kitchen_staff_shifts (
  id bigint generated always as identity primary key,
  kitchen_id uuid not null references kitchens (id),
  staff_user_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  typed_by uuid not null default auth.uid(),
  typed_at timestamptz not null default now(),
  constraint kitchen_staff_shifts_length
    check (ends_at > starts_at and ends_at - starts_at <= interval '14 hours')
);
create index if not exists kitchen_staff_shifts_kitchen_starts
  on kitchen_staff_shifts (kitchen_id, starts_at);

-- Access. Row level security on. Only a signed-in user may read and add; the policies narrow it.
alter table kitchen_staff_shifts enable row level security;
revoke all on kitchen_staff_shifts from public, anon, authenticated;
grant select, insert on kitchen_staff_shifts to authenticated;
drop policy if exists shifts_staff_insert on kitchen_staff_shifts;
create policy shifts_staff_insert on kitchen_staff_shifts for insert to authenticated
  with check (is_my_kitchen(kitchen_id) and typed_by = auth.uid());
drop policy if exists shifts_read on kitchen_staff_shifts;
create policy shifts_read on kitchen_staff_shifts for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());

-- undo: drop table if exists kitchen_staff_shifts;
