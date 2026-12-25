-- Story 8-S14. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic 8, the kitchen voice helper: one row per voice command, text only, never audio.
-- What it keeps: the kitchen, the time, the words heard (200 characters at most), the command, the dish,
-- the number, the yes or no on a count, the params version, who heard it and how many ms it took.
-- What it never keeps: audio, a clip, a file, a staff name, a phone number, a user id.
-- confirmed is null for a command that is not a count; true or false for a count after the tap.
-- heard_by is '<adviser>@<version>' of the speech seat, or 'typed' for a golden or test row.
-- Who writes: a kitchen's own staff, only for their kitchen. Who reads: admins only.
-- Keep time: set by F6 in the keep list. Proposed to F6: 30 days, then delete. Not kept past an account delete.
-- Web refs (platform_backend origin/main d7bd1305): is_my_kitchen, app/supabase/migrations/0011_kitchen_staff.sql:13-19;
-- is_admin, 0013_city_model.sql:26; menu_items.id uuid, 0001_schema.sql:10-17.

create table if not exists voice_lines (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references kitchens (id),
  at timestamptz not null default now(),
  transcript text not null check (char_length(transcript) <= 200),
  command text not null check (command in ('repeat', 'next_batch', 'left_to_cook', 'count', 'unknown')),
  dish_id uuid references menu_items (id) on delete set null,
  number integer check (number >= 0),
  confirmed boolean,
  params_version text not null,
  heard_by text not null,
  ms integer
);
create index if not exists voice_lines_kitchen_at on voice_lines (kitchen_id, at);

alter table voice_lines enable row level security;
revoke all on voice_lines from public, anon, authenticated;
grant insert on voice_lines to authenticated;
grant select on voice_lines to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'voice_lines' and policyname = 'voice_lines_insert_own_kitchen') then
    create policy voice_lines_insert_own_kitchen on voice_lines for insert to authenticated with check (is_my_kitchen(kitchen_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'voice_lines' and policyname = 'voice_lines_admin_read') then
    create policy voice_lines_admin_read on voice_lines for select to authenticated using (is_admin());
  end if;
end $$;

-- undo: drop table if exists voice_lines;
