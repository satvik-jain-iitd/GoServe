-- Story 6-S06: the table of dish costs (epic 6).
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: what one dish costs to make, in paise, and the day that cost starts.
-- A new cost is a new line. An old line is never changed, so the cost has a history.
-- The shape matches packages/brain/src/dishCost.ts (6-S04): dishId, costPaise, fromDay, savedAt.
-- dish_id has no foreign key to menu_items on purpose: a deleted dish keeps its cost history.
-- (menu_items.id is uuid, app/supabase/migrations/0001_schema.sql:10-11.)
-- Who reads: admins only. Who writes: admins only, by adding a line. Nobody can change or delete a line.
-- A customer and kitchen staff read nothing.
-- Web refs (origin/main d7bd1305): is_admin(), app/supabase/migrations/0013_city_model.sql:26-31,
-- latest body supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create table if not exists dish_costs (
  id bigint generated always as identity primary key,
  dish_id uuid not null,
  cost_paise int not null check (cost_paise > 0),
  from_day date not null,
  by_user uuid not null default auth.uid(),
  saved_at timestamptz not null default now()
);
create index if not exists dish_costs_dish on dish_costs (dish_id, from_day);

alter table dish_costs enable row level security;
revoke all on dish_costs from public, anon, authenticated;
-- Only select and insert. No update or delete grant, so no line can be changed or deleted.
grant select, insert on dish_costs to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'dish_costs' and policyname = 'costs_admin_insert') then
    create policy costs_admin_insert on dish_costs for insert to authenticated with check (is_admin());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'dish_costs' and policyname = 'costs_admin_read') then
    create policy costs_admin_read on dish_costs for select to authenticated using (is_admin());
  end if;
end $$;

-- undo: drop table dish_costs;
