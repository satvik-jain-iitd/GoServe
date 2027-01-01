-- Story 10-S23 (epic 10): a kitchen's item card.
-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- How to undo it: see the "-- undo:" line at the end.
-- It needs 001_vendors_purchases_counts.sql first (kitchen_vendors).
-- What it keeps: one card per kitchen and item (unit, pack amount, lead days, usual vendor,
--   typed by, typed at). The buy list rounds up to the pack amount.
-- The first rows come from the intake sheet of story 10-S02.
-- The name starts with kitchen_ so it never meets a web table name (no kitchen_items on the web).
-- Checks: unit is kg, g, l, ml or pc. The pack amount is above 0. Lead days are 0 or more.
-- Primary key (kitchen_id, item): one row per kitchen and item.
-- Who writes: staff of the kitchen add cards for their own kitchen only, stamped with their own id.
-- Who reads: staff of the kitchen read their own kitchen's cards. An admin reads all.
--   A customer is not kitchen staff, so reads none.
-- Nobody changes or deletes a row: no update or delete grant, no update or delete policy.
-- A changed pack size is a new row, after an admin removes the old row by hand.
--   No update right is given tonight.
-- Personal data (F6): typed_by is a user id. No name and no phone are kept.
-- Partner files: 001_vendors_purchases_counts.sql (kitchen_vendors), 002_staff_shifts.sql.
-- Web refs (origin/main d7bd1305):
--   kitchens (id), app/supabase/migrations/0001_schema.sql:4-8;
--   is_my_kitchen(uuid), app/supabase/migrations/0011_kitchen_staff.sql:14-19;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create table if not exists kitchen_items (
  kitchen_id uuid not null references kitchens (id),
  item text not null check (length(trim(item)) > 0),
  unit text not null check (unit in ('kg', 'g', 'l', 'ml', 'pc')),
  pack_amount numeric not null check (pack_amount > 0),
  lead_days int not null default 1 check (lead_days >= 0),
  usual_vendor_id uuid references kitchen_vendors (id),
  typed_by uuid not null default auth.uid(),
  typed_at timestamptz not null default now(),
  primary key (kitchen_id, item)
);

-- Access. Row level security on. Only a signed-in user may read and add; the policies narrow it.
alter table kitchen_items enable row level security;
revoke all on kitchen_items from public, anon, authenticated;
grant select, insert on kitchen_items to authenticated;
drop policy if exists items_staff_insert on kitchen_items;
create policy items_staff_insert on kitchen_items for insert to authenticated
  with check (is_my_kitchen(kitchen_id) and typed_by = auth.uid()
    -- the usual vendor, when set, must be a vendor of the same kitchen
    and (usual_vendor_id is null or exists (
      select 1 from kitchen_vendors v where v.id = usual_vendor_id and v.kitchen_id = kitchen_items.kitchen_id)));
drop policy if exists items_read on kitchen_items;
create policy items_read on kitchen_items for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());

-- undo: drop table if exists kitchen_items;
