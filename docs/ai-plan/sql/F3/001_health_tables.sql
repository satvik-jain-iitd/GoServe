-- Story F3-S15 (epic F3): the two health tables, the night's summary and the night's findings.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one summary row per night (data_health_runs) and one row per finding (data_health_findings).
-- The marks outlive the 30-day delete of rider positions. Only ids and numbers are kept.
-- The shape matches packages/brain/src/health.ts (HealthFinding) and healthSummary.ts (HealthSummary, HealthRun).
-- Who reads: admins only, through is_admin(). A customer, a kitchen user or a rider gets zero rows.
-- Who writes: nobody directly. No insert policy. Only the security definer functions of 002 to 004 write.
-- A finding goes away with its order (on delete cascade). The run row keeps its counts.
-- Web refs (d7bd1305):
--   orders (id uuid), app/supabase/migrations/0001_schema.sql:19-20;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21 (first made in 0013_city_model.sql:26);
--   rider_pings, RLS on and no policy, app/supabase/migrations/0024_pilot_numbers.sql:6-10;
--   order_alarms, revoke all, supabase/migrations/20261201140000_order_watch.sql:55-64.

-- One row per night. day is the key, so a night is kept once.
create table if not exists data_health_runs (
  day date primary key,
  status text not null check (status in ('ok', 'failed')),
  check_version text not null,
  orders_checked int,
  orders_clean int,
  per_check jsonb not null default '{}',
  kitchens jsonb not null default '[]',
  error text,
  started_at timestamptz,
  ended_at timestamptz
);

-- One row per finding. check is a reserved word, so the column is check_name.
-- part is the step name, or from>to, or '' when the check has no part.
-- No lat, no lng, no phone, no name, no rider id: not as columns, and the check stops them in detail.
create table if not exists data_health_findings (
  id bigint generated always as identity primary key,
  day date not null,
  order_id uuid references orders (id) on delete cascade,
  kitchen_id uuid,
  line_id text,
  check_name text not null,
  part text not null default '',
  spoils text[] not null,
  detail jsonb not null default '{}',
  check_version text not null,
  created_at timestamptz not null default now(),
  constraint data_health_findings_no_personal
    check (not (detail ?| array['lat', 'lng', 'phone', 'name', 'rider_id']))
);

-- The same order (or line), check, part and check version is kept once.
create unique index if not exists data_health_findings_one
  on data_health_findings ((coalesce(order_id::text, line_id)), check_name, part, check_version);
create index if not exists data_health_findings_day on data_health_findings (day);

-- Locked like rider_pings and order_alarms. Admins read; nobody writes directly.
alter table data_health_runs enable row level security;
alter table data_health_findings enable row level security;
revoke all on data_health_runs from public, anon, authenticated;
revoke all on data_health_findings from public, anon, authenticated;
grant select on data_health_runs to authenticated;
grant select on data_health_findings to authenticated;

drop policy if exists data_health_runs_admin_read on data_health_runs;
create policy data_health_runs_admin_read on data_health_runs
  for select to authenticated using (is_admin());
drop policy if exists data_health_findings_admin_read on data_health_findings;
create policy data_health_findings_admin_read on data_health_findings
  for select to authenticated using (is_admin());

-- undo: drop table data_health_findings; drop table data_health_runs;
