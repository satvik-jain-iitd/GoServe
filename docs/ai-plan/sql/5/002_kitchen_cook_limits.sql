-- Epic 5, story 5-S13: where a kitchen's pot limit is kept.
-- Proposal only. Not applied. Test server only. Needs the owner's yes. Safe to run twice.
-- How to undo it: see the "-- undo:" lines at the end.
-- What it keeps, per kitchen: how many batches (pots) can be on the fire at once, who changed it and when.
-- An empty value (null) means not set. The cook plan then says limitKnown false (packages/brain/src/cookClash.ts, 5-S06).
-- Who reads: the staff of the kitchen, and admins. Who writes: admins only.
-- Web ref (origin/main): is_my_kitchen, app/supabase/migrations/0011_kitchen_staff.sql:14-17. Shape copied from 001.

create table if not exists kitchen_cook_limits (
  kitchen_id uuid primary key references kitchens (id),
  batches_at_once int check (batches_at_once is null or batches_at_once >= 1),
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);

-- Every change is stamped with who made it and when (the same stamp trigger as 001).
create or replace function kitchen_cook_limits_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.changed_by := auth.uid();
  new.changed_at := now();
  return new;
end
$$;
revoke all on function kitchen_cook_limits_stamp() from public, anon, authenticated;
drop trigger if exists kitchen_cook_limits_stamp on kitchen_cook_limits;
create trigger kitchen_cook_limits_stamp before update on kitchen_cook_limits
  for each row execute function kitchen_cook_limits_stamp();

alter table kitchen_cook_limits enable row level security;
revoke all on kitchen_cook_limits from public, anon;
grant select, insert, update, delete on kitchen_cook_limits to authenticated;

drop policy if exists kitchen_cook_limits_read on kitchen_cook_limits;
create policy kitchen_cook_limits_read on kitchen_cook_limits for select to authenticated
  using (is_my_kitchen(kitchen_id) or is_admin());
drop policy if exists kitchen_cook_limits_admin_write on kitchen_cook_limits;
create policy kitchen_cook_limits_admin_write on kitchen_cook_limits for all to authenticated
  using (is_admin()) with check (is_admin());

-- undo: drop table if exists kitchen_cook_limits;
-- undo: drop function if exists kitchen_cook_limits_stamp();
