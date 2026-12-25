-- Story 10-S15: where vendors, purchases and stock counts are kept (epic 10).
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. How to undo it: see the "-- undo:" line at the end.
-- What it keeps: one stock book per kitchen, in three tables.
--   kitchen_vendors: the shops a kitchen buys from (kitchen, name).
--   kitchen_purchases: each buy (kitchen, vendor, item, amount, unit, paid paise, bought at, typed by).
--   kitchen_stock_counts: each count of an item (kitchen, item, amount, unit, counted at, typed by).
-- Names start with kitchen_ so they never meet a web table name.
-- Checks: unit is kg, g, l, ml or pc. A buy amount is above 0. Paid paise is above 0.
--   A count amount is 0 or more.
-- Who writes: staff of the kitchen add rows for their own kitchen only, stamped with their own id.
-- Who reads: staff of the kitchen read their own kitchen's rows. An admin reads all.
--   A customer is not kitchen staff, so reads none.
-- Nobody changes or deletes a row: no update or delete grant, no update or delete policy.
-- Web refs (origin/main d7bd1305):
--   kitchens (id), app/supabase/migrations/0001_schema.sql:4-5;
--   is_my_kitchen(uuid), app/supabase/migrations/0011_kitchen_staff.sql:14-19;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create table if not exists kitchen_vendors (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references kitchens (id),
  name text not null check (length(trim(name)) > 0),
  typed_by uuid not null default auth.uid(),
  typed_at timestamptz not null default now(),
  unique (kitchen_id, name)
);

create table if not exists kitchen_purchases (
  id bigint generated always as identity primary key,
  kitchen_id uuid not null references kitchens (id),
  vendor_id uuid not null references kitchen_vendors (id),
  item text not null check (length(trim(item)) > 0),
  amount numeric not null check (amount > 0),
  unit text not null check (unit in ('kg', 'g', 'l', 'ml', 'pc')),
  paid_paise int not null check (paid_paise > 0),
  bought_at timestamptz not null,
  typed_by uuid not null default auth.uid(),
  typed_at timestamptz not null default now()
);
create index if not exists kitchen_purchases_kitchen_bought
  on kitchen_purchases (kitchen_id, bought_at);

create table if not exists kitchen_stock_counts (
  id bigint generated always as identity primary key,
  kitchen_id uuid not null references kitchens (id),
  item text not null check (length(trim(item)) > 0),
  amount numeric not null check (amount >= 0),
  unit text not null check (unit in ('kg', 'g', 'l', 'ml', 'pc')),
  counted_at timestamptz not null,
  typed_by uuid not null default auth.uid(),
  typed_at timestamptz not null default now()
);
create index if not exists kitchen_stock_counts_kitchen_counted
  on kitchen_stock_counts (kitchen_id, counted_at);

-- Access: the same rules on all three tables.
-- Row level security on. Only a signed-in user may read and add; the policies narrow it.

alter table kitchen_vendors enable row level security;
revoke all on kitchen_vendors from public, anon, authenticated;
grant select, insert on kitchen_vendors to authenticated;
drop policy if exists kitchen_vendors_staff_insert on kitchen_vendors;
create policy kitchen_vendors_staff_insert on kitchen_vendors for insert to authenticated
  with check (is_my_kitchen(kitchen_id) and typed_by = auth.uid());
drop policy if exists kitchen_vendors_read on kitchen_vendors;
create policy kitchen_vendors_read on kitchen_vendors for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());

alter table kitchen_purchases enable row level security;
revoke all on kitchen_purchases from public, anon, authenticated;
grant select, insert on kitchen_purchases to authenticated;
drop policy if exists kitchen_purchases_staff_insert on kitchen_purchases;
create policy kitchen_purchases_staff_insert on kitchen_purchases for insert to authenticated
  with check (is_my_kitchen(kitchen_id) and typed_by = auth.uid()
    -- the vendor must be a vendor of the same kitchen
    and exists (select 1 from kitchen_vendors v where v.id = vendor_id and v.kitchen_id = kitchen_purchases.kitchen_id));
drop policy if exists kitchen_purchases_read on kitchen_purchases;
create policy kitchen_purchases_read on kitchen_purchases for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());

alter table kitchen_stock_counts enable row level security;
revoke all on kitchen_stock_counts from public, anon, authenticated;
grant select, insert on kitchen_stock_counts to authenticated;
drop policy if exists kitchen_stock_counts_staff_insert on kitchen_stock_counts;
create policy kitchen_stock_counts_staff_insert on kitchen_stock_counts for insert to authenticated
  with check (is_my_kitchen(kitchen_id) and typed_by = auth.uid());
drop policy if exists kitchen_stock_counts_read on kitchen_stock_counts;
create policy kitchen_stock_counts_read on kitchen_stock_counts for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());

-- undo: drop table if exists kitchen_stock_counts, kitchen_purchases, kitchen_vendors;
