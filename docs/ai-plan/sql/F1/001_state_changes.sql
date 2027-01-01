-- Story F1-S10: the change lines table and its triggers.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: every change of 6 facts, with who made it and when. Kitchens: open, opens_at, closes_at.
-- Dishes (menu_items): available, price_paise. Riders: online. Nothing else is watched.
-- The shape matches packages/brain/src/changeLine.ts (F1-S02). Only admins read it.
-- Web refs (d7bd1305): kitchen_active_log RLS, supabase/migrations/20261110120000_kitchen_turn_on.sql:5-17;
-- is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21. Riders are keyed by user_id (0013_city_model.sql:17).

create table if not exists state_changes (
  id bigint generated always as identity primary key,
  thing text not null check (thing in ('kitchen', 'dish', 'rider')),
  thing_id uuid not null,
  field text not null,
  old_value jsonb,
  new_value jsonb,
  at timestamptz not null default now(),
  by_role text not null check (by_role in ('admin', 'staff', 'rider', 'system')),
  by_user uuid default auth.uid()
);
create index if not exists state_changes_thing_at on state_changes (thing, thing_id, at);

-- tg_argv[0] is the thing; the other arguments are the watched columns.
create or replace function log_state_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_thing text := tg_argv[0];
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else null end;
  v_new jsonb := to_jsonb(new);
  -- read through jsonb: a riders row has user_id, the others have id, and plpgsql must not name a field the row lacks
  v_id uuid := (v_new ->> case when tg_table_name = 'riders' then 'user_id' else 'id' end)::uuid;
  v_role text;
  v_col text;
begin
  v_role := case
    when auth.uid() is null then 'system'
    when is_admin() then 'admin'
    when tg_table_name = 'riders' and v_id = auth.uid() then 'rider'
    else 'staff'
  end;
  for i in 1 .. tg_nargs - 1 loop
    v_col := tg_argv[i];
    if tg_op = 'INSERT' or (v_old -> v_col) is distinct from (v_new -> v_col) then
      insert into state_changes (thing, thing_id, field, old_value, new_value, by_role)
      values (v_thing, v_id, v_col, v_old -> v_col, v_new -> v_col, v_role);
    end if;
  end loop;
  return new;
end $$;
revoke all on function log_state_change() from public, anon, authenticated;

create or replace trigger state_changes_kitchens
  after insert or update of open, opens_at, closes_at on kitchens
  for each row execute function log_state_change('kitchen', 'open', 'opens_at', 'closes_at');
create or replace trigger state_changes_menu_items
  after insert or update of available, price_paise on menu_items
  for each row execute function log_state_change('dish', 'available', 'price_paise');
create or replace trigger state_changes_riders
  after insert or update of online on riders
  for each row execute function log_state_change('rider', 'online');

alter table state_changes enable row level security;
revoke all on state_changes from public, anon, authenticated;
grant select on state_changes to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'state_changes' and policyname = 'state_changes_admin_read') then
    create policy state_changes_admin_read on state_changes for select to authenticated using (is_admin());
  end if;
end $$;

-- First day: today's value of each watched fact, so factAt has a start. Runs only while the table is empty.
insert into state_changes (thing, thing_id, field, old_value, new_value, by_role, by_user)
select s.thing, s.thing_id, s.field, null, s.v, 'system', null
from (
  select 'kitchen' as thing, k.id as thing_id, c.field, to_jsonb(k) -> c.field as v
    from kitchens k cross join (values ('open'), ('opens_at'), ('closes_at')) c (field)
  union all
  select 'dish', m.id, c.field, to_jsonb(m) -> c.field
    from menu_items m cross join (values ('available'), ('price_paise')) c (field)
  union all
  select 'rider', r.user_id, 'online', to_jsonb(r) -> 'online' from riders r
) s
where not exists (select 1 from state_changes);

-- undo: drop trigger state_changes_riders on riders; drop trigger state_changes_menu_items on menu_items;
-- undo: drop trigger state_changes_kitchens on kitchens; drop function log_state_change(); drop table state_changes;
