-- Story 6-S05 (epic 6): the table that keeps each count of a dish at closing.
-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- How to undo it: see the "-- undo:" lines at the end.
-- What it keeps, one line per dish per kitchen day: kitchen, day, slot ('day' for now), dish id, dish name,
-- plates cooked, plates left over, where the left-over went, who typed it and when.
-- The shape matches packages/brain/src/wasteLine.ts (6-S01). The column is left_over, not left (left is a SQL word).
-- dish_id has no foreign key to menu_items on purpose: deleting a dish must never fail on its history.
-- dish_name is the dish's name as it was that day, so old lines still read right. No personal data is kept.
-- Who reads: the staff of that kitchen, and admins. Who writes: staff of that kitchen (and admins) add lines.
-- Nobody changes or deletes a line: there is no update or delete grant and no such policy. A customer reads nothing.
-- Web refs (origin/main d7bd1305):
--   kitchens (id uuid), app/supabase/migrations/0001_schema.sql:4-8;
--   menu_items (id uuid), app/supabase/migrations/0001_schema.sql:10-17;
--   is_my_kitchen(uuid), app/supabase/migrations/0011_kitchen_staff.sql:14-19;
--   is_admin(), app/supabase/migrations/0013_city_model.sql:26-31, latest body
--   supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create table if not exists dish_day_counts (
  id bigint generated always as identity primary key,
  kitchen_id uuid not null references kitchens (id),
  day date not null,
  slot text not null default 'day',
  dish_id uuid not null,
  dish_name text not null,
  -- Cooked and left over are whole plates, 0 or more.
  cooked int not null check (cooked >= 0),
  left_over int not null check (left_over >= 0),
  -- Where the left-over went: one of four words.
  went text check (went in ('thrown', 'staff_meal', 'given_away', 'kept')),
  by_user uuid not null default auth.uid(),
  saved_at timestamptz not null default now(),
  -- A left-over above 0 needs a place it went.
  constraint dish_day_counts_went_needed check (left_over = 0 or went is not null)
);
create index if not exists dish_day_counts_kitchen_day on dish_day_counts (kitchen_id, day);

alter table dish_day_counts enable row level security;
revoke all on dish_day_counts from public, anon, authenticated;
grant select, insert on dish_day_counts to authenticated;

-- Add: staff of that kitchen, or an admin. The line must carry the typer's own id.
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'dish_day_counts' and policyname = 'counts_staff_insert') then
    create policy counts_staff_insert on dish_day_counts for insert to authenticated
      with check ((is_my_kitchen(kitchen_id) or is_admin()) and by_user = auth.uid());
  end if;
end $$;

-- Read: staff of that kitchen read their own kitchen's lines; an admin reads every line.
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'dish_day_counts' and policyname = 'counts_staff_read') then
    create policy counts_staff_read on dish_day_counts for select to authenticated
      using (is_my_kitchen(kitchen_id) or is_admin());
  end if;
end $$;

-- undo: drop policy if exists counts_staff_read on dish_day_counts;
-- undo: drop policy if exists counts_staff_insert on dish_day_counts;
-- undo: drop index if exists dish_day_counts_kitchen_day;
-- undo: drop table dish_day_counts;
