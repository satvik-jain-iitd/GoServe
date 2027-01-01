-- Story F1-S11: keep every shown time, not only the last.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- order_tracking keeps one row per order and writes over it on each ping (web supabase/migrations/20261201120000_eta_floor.sql:55-60,
-- d7bd1305). This table keeps a line each time the shown time changed, so feature 3 can score every promise.
-- The shape matches packages/brain/src/shownLine.ts (F1-S05). The rider's place is never copied. Only admins read it.

create table if not exists shown_times (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders (id) on delete cascade,
  at timestamptz not null,
  surface text not null default 'live' check (surface in ('live', 'browse')),
  status text,
  lo_min integer,
  hi_min integer,
  floor_min integer,
  late boolean
);
create index if not exists shown_times_order_at on shown_times (order_id, at);

create or replace function log_shown_time() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT'
     or new.status is distinct from old.status
     or new.eta_lo_min is distinct from old.eta_lo_min
     or new.eta_hi_min is distinct from old.eta_hi_min
     or new.eta_floor_min is distinct from old.eta_floor_min
     or new.eta_late is distinct from old.eta_late then
    insert into shown_times (order_id, at, surface, status, lo_min, hi_min, floor_min, late)
    values (new.order_id, new.updated_at, 'live', new.status, new.eta_lo_min, new.eta_hi_min, new.eta_floor_min, new.eta_late);
  end if;
  return new;
end $$;
revoke all on function log_shown_time() from public, anon, authenticated;

create or replace trigger shown_times_order_tracking
  after insert or update on order_tracking
  for each row execute function log_shown_time();

alter table shown_times enable row level security;
revoke all on shown_times from public, anon, authenticated;
grant select on shown_times to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'shown_times' and policyname = 'shown_times_admin_read') then
    create policy shown_times_admin_read on shown_times for select to authenticated using (is_admin());
  end if;
end $$;

-- undo: drop trigger shown_times_order_tracking on order_tracking; drop function log_shown_time(); drop table shown_times;
