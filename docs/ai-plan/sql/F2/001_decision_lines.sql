-- Story F2-S16: decision_lines, the diary store on the server. One table keeps a line of any of the nine kinds.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic F2. What it keeps: one diary line per decision. What the rule saw, which rule version chose, what it chose,
-- the shadow adviser's pick, and later what happened (the outcome).
-- The shape matches DecisionLine in packages/brain/src/diary.ts (F2-S01) and its row type DecisionLineRow
-- (packages/api-client/src/brain/decisionLines.ts): snake_case names, the nine kinds of DECISION_KINDS.
-- Ids and numbers only. No name, phone, address, lat or lng is kept here.
-- Who writes: the server only (service role, and save_decision_line_v1 of F2-S23, a second file).
--   No one signed in gets insert or update rights on the table.
-- Who reads: an admin only, as decision_log today. A customer, rider or kitchen reads nothing.
-- A saved line never changes. Only its outcome may be set, and only once (a trigger guards it).
-- The id is the primary key, so the same id saved twice is still one row.
-- Web refs (origin/main d7bd1305):
--   decision_log, app/supabase/migrations/0001_schema.sql:44-51 (the table this sits beside; it is not touched);
--   decision_log admin read, app/supabase/migrations/0013_city_model.sql:109;
--   kitchens (id), app/supabase/migrations/0001_schema.sql:4; orders (id), app/supabase/migrations/0001_schema.sql:19;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21;
--   the `revoke all` style, supabase/migrations/20261201140000_order_watch.sql:63-64,113.

create table if not exists decision_lines (
  id text primary key,
  kind text not null check (kind in (
    'rider_choice', 'promise', 'ready_time', 'kitchen_pick', 'forecast', 'cook_plan', 'nudge', 'roster', 'risk')),
  at timestamptz not null,
  -- on delete set null: when an order or a kitchen goes, the lesson stays. F6 (keep and delete rules) decides more.
  order_id uuid null references orders (id) on delete set null,
  kitchen_id uuid null references kitchens (id) on delete set null,
  seen jsonb not null,
  rule_version text not null,
  chose jsonb not null,
  shadow jsonb,
  outcome jsonb,
  outcome_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists decision_lines_order_id on decision_lines (order_id);
create index if not exists decision_lines_at on decision_lines (at);

-- A saved line keeps what it saw and chose. The outcome is set once, never again.
-- order_id and kitchen_id may still go to null by on delete set null (F6); any other change is refused.
create or replace function decision_lines_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.id is distinct from old.id
     or new.kind is distinct from old.kind
     or new.at is distinct from old.at
     or new.seen is distinct from old.seen
     or new.chose is distinct from old.chose
     or new.rule_version is distinct from old.rule_version
     or (new.order_id is distinct from old.order_id and new.order_id is not null)
     or (new.kitchen_id is distinct from old.kitchen_id and new.kitchen_id is not null) then
    raise exception 'decision_lines: a saved line cannot change';
  end if;
  if old.outcome is not null
     and (new.outcome is distinct from old.outcome or new.outcome_at is distinct from old.outcome_at) then
    raise exception 'decision_lines: the outcome is already set';
  end if;
  return new;
end $$;
revoke all on function decision_lines_guard() from public, anon, authenticated;

drop trigger if exists decision_lines_guard on decision_lines;
create trigger decision_lines_guard
  before update on decision_lines
  for each row execute function decision_lines_guard();

alter table decision_lines enable row level security;
revoke all on decision_lines from public, anon, authenticated;
grant select on decision_lines to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'decision_lines' and policyname = 'decision_lines_admin_read') then
    create policy decision_lines_admin_read on decision_lines for select to authenticated using (is_admin());
  end if;
end $$;

-- undo: drop policy if exists decision_lines_admin_read on decision_lines;
-- undo: drop trigger if exists decision_lines_guard on decision_lines; drop function if exists decision_lines_guard();
-- undo: drop table if exists decision_lines;
