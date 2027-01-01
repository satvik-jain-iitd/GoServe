-- Epic 5, story 5-S14: where recipe lines are kept.
-- Proposal only. Not applied. Test server only. Needs the owner's yes. Safe to run twice.
-- How to undo it: see the "-- undo:" lines at the end.
-- What it keeps, per line: the dish, how many portions the recipe makes, the item, the amount and the unit.
-- The shape matches RecipeLine in packages/brain/src/ingredientSheet.ts (5-S07).
-- Units allowed: kg, g, l, ml, pc. Not cups, not spoons.
-- Who reads: the staff of the dish's kitchen, and admins. Who writes: admins only. A customer reads nothing.
-- Web ref (origin/main): is_my_kitchen, app/supabase/migrations/0011_kitchen_staff.sql:14-17. Shape copied from 001.

create table if not exists dish_recipe_lines (
  id bigint generated always as identity primary key,
  menu_item_id uuid not null references menu_items (id),
  kitchen_id uuid not null references kitchens (id),
  makes_portions int not null check (makes_portions >= 1),
  item text not null check (length(trim(item)) > 0),
  amount numeric not null check (amount > 0),
  unit text not null check (unit in ('kg', 'g', 'l', 'ml', 'pc')),
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);
create index if not exists dish_recipe_lines_kitchen on dish_recipe_lines (kitchen_id);

-- Every change is stamped with who made it and when (the same stamp trigger as 001).
create or replace function dish_recipe_lines_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.changed_by := auth.uid();
  new.changed_at := now();
  return new;
end
$$;
revoke all on function dish_recipe_lines_stamp() from public, anon, authenticated;
drop trigger if exists dish_recipe_lines_stamp on dish_recipe_lines;
create trigger dish_recipe_lines_stamp before update on dish_recipe_lines
  for each row execute function dish_recipe_lines_stamp();

alter table dish_recipe_lines enable row level security;
revoke all on dish_recipe_lines from public, anon;
grant select, insert, update, delete on dish_recipe_lines to authenticated;

-- No other read policy: a customer, or staff of another kitchen, reads no line.
drop policy if exists dish_recipe_lines_read on dish_recipe_lines;
create policy dish_recipe_lines_read on dish_recipe_lines for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());
drop policy if exists dish_recipe_lines_admin_write on dish_recipe_lines;
create policy dish_recipe_lines_admin_write on dish_recipe_lines for all to authenticated
  using (is_admin()) with check (is_admin());

-- undo: drop table if exists dish_recipe_lines;
-- undo: drop function if exists dish_recipe_lines_stamp();
