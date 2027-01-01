-- Story 1-S09 (epic 1): the special days table, one row per day, city and kind.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: festivals, exams, holidays, heavy rain and heat, per city.
-- Each row has a day, a city, a kind, a name (of the day, not of a person) and a source.
-- No column holds a person's data: no user, phone, address, lat or lng.
-- The shape matches ForecastSpecialDay in packages/brain/src/forecastSpecial.ts:9 (1-S08).
-- Who reads: kitchen staff and admins. Who adds or changes rows: admins only. Nobody deletes.
-- A customer and a rider read nothing.
-- Web refs (origin/main d7bd1305):
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21 (first made in app/supabase/migrations/0013_city_model.sql:26);
--   the staff read words, riders_staff_read, app/supabase/migrations/0013_city_model.sql:101;
--   kitchen_staff (user_id), app/supabase/migrations/0011_kitchen_staff.sql:4-8;
--   the admin_write words, app/supabase/migrations/0013_city_model.sql:116-120.

create table if not exists special_days (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  city text not null,
  kind text not null check (kind in ('festival', 'exam', 'holiday', 'heavy_rain', 'heat')),
  name text not null,
  source text not null,
  created_at timestamptz not null default now(),
  unique (day, city, kind)
);

alter table special_days enable row level security;
revoke all on special_days from public, anon, authenticated;
grant select, insert, update on special_days to authenticated;

-- Staff and admins read. Same words as riders_staff_read and admin_read on the web.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'special_days' and policyname = 'special_days_staff_read') then
    create policy special_days_staff_read on special_days for select to authenticated
      using (is_admin() or exists (select 1 from kitchen_staff where user_id = auth.uid()));
  end if;
end $$;

-- Only admins add a row.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'special_days' and policyname = 'special_days_admin_insert') then
    create policy special_days_admin_insert on special_days for insert to authenticated
      with check (is_admin());
  end if;
end $$;

-- Only admins change a row. No delete policy and no delete grant: a row is never deleted.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'special_days' and policyname = 'special_days_admin_update') then
    create policy special_days_admin_update on special_days for update to authenticated
      using (is_admin()) with check (is_admin());
  end if;
end $$;

-- undo: drop table if exists special_days;
