-- Epic 5, story 5-S12: where a dish's cook card is kept.
-- Proposal only. Not applied. Test server only. Needs the owner's yes. Safe to run twice.
-- How to undo it: see the "-- undo:" lines at the end.
-- What it keeps, per dish: mode, portions per batch, smallest batch, cook minutes, hold minutes, who changed it and when.
-- The shape matches packages/brain/src/cookCard.ts (5-S03). A to order dish keeps no batch numbers.
-- Who reads: the staff of the dish's kitchen, and admins. Who writes: admins only. A customer reads nothing.
-- Web refs (origin/main): is_my_kitchen, app/supabase/migrations/0011_kitchen_staff.sql:14-17;
-- admin_write policies, app/supabase/migrations/0013_city_model.sql:115-118.

create table if not exists dish_cook_cards (
  menu_item_id uuid primary key references menu_items (id),
  kitchen_id uuid not null references kitchens (id),
  mode text not null check (mode in ('batch', 'to_order')),
  portions_per_batch int,
  smallest_batch int,
  cook_min int,
  hold_min int,
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now(),
  -- A batch dish: portions per batch 1 or more, smallest batch 1 or more and not above portions per batch,
  -- cook minutes 0 or more, hold minutes 1 or more (a dish that cannot be held is a to order dish).
  constraint dish_cook_cards_batch_numbers check (
    mode = 'to_order' or (
      portions_per_batch >= 1 and smallest_batch >= 1 and smallest_batch <= portions_per_batch
      and cook_min >= 0 and hold_min >= 1
    )
  )
);
create index if not exists dish_cook_cards_kitchen on dish_cook_cards (kitchen_id);

-- Every change is stamped with who made it and when.
create or replace function dish_cook_cards_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.changed_by := auth.uid();
  new.changed_at := now();
  return new;
end
$$;
revoke all on function dish_cook_cards_stamp() from public, anon, authenticated;
drop trigger if exists dish_cook_cards_stamp on dish_cook_cards;
create trigger dish_cook_cards_stamp before update on dish_cook_cards
  for each row execute function dish_cook_cards_stamp();

alter table dish_cook_cards enable row level security;
revoke all on dish_cook_cards from public, anon;
grant select, insert, update, delete on dish_cook_cards to authenticated;

drop policy if exists dish_cook_cards_read on dish_cook_cards;
create policy dish_cook_cards_read on dish_cook_cards for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());
drop policy if exists dish_cook_cards_admin_write on dish_cook_cards;
create policy dish_cook_cards_admin_write on dish_cook_cards for all to authenticated
  using (is_admin()) with check (is_admin());

-- undo: drop table if exists dish_cook_cards;
-- undo: drop function if exists dish_cook_cards_stamp();
