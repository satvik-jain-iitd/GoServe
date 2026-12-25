-- Epic 5 fix (QA, 14 Dec, log 175; the owner's yes): kitchen staff keep and read their own kitchen's cook plan.
-- Test server only. Safe to run twice. No app change: todayCookPlan already reads, then saves.
-- Before: save_decision_line_v1 returned null unless the caller was an admin or the server, and decision_lines had only
-- the admin read policy. So a kitchen phone never kept the day's plan, and every phone made its own plan each time
-- (5-S17 promises one plan on every phone all day), and the plan score (5-S24) had no lines.
-- After: a signed-in kitchen staff member may save a line only when kind = 'cook_plan' and the line's kitchen is theirs,
-- and may read only the cook_plan lines of their own kitchen. Every other kind stays admin or server only.
-- A cook_plan line holds dishes, forecasts and batches only: no person's details.
-- The function body is F2/002's, with only the first check changed.
-- Web ref (origin/main d7bd1305): is_my_kitchen(uuid), app/supabase/migrations/0011_kitchen_staff.sql:14-19.

create or replace function save_decision_line_v1(p_line jsonb)
returns text language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not coalesce(is_admin(), false)
     -- case, not and: the uuid cast runs only after the shape test passes
     and not (case when p_line ->> 'kind' = 'cook_plan' and coalesce(p_line ->> 'kitchen_id', '') ~* '^[0-9a-f-]{36}$'
                   then coalesce(is_my_kitchen((p_line ->> 'kitchen_id')::uuid), false) else false end) then return null; end if;
  if jsonb_typeof(p_line) is distinct from 'object' then return null; end if;
  if coalesce(trim(p_line ->> 'id'), '') = '' then return null; end if;
  if coalesce(p_line ->> 'kind', '') not in (
    'rider_choice', 'promise', 'ready_time', 'kitchen_pick', 'forecast', 'cook_plan', 'nudge', 'roster', 'risk') then return null; end if;
  if coalesce(trim(p_line ->> 'rule_version'), '') = '' then return null; end if;
  if jsonb_typeof(p_line -> 'seen') is distinct from 'object' or jsonb_typeof(p_line -> 'chose') is distinct from 'object' then return null; end if;
  begin   -- a bad time, a bad id or an unknown order or kitchen is a refusal, not an error
    insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose, shadow, outcome, outcome_at)
    values (p_line ->> 'id', p_line ->> 'kind', (p_line ->> 'at')::timestamptz,
            (p_line ->> 'order_id')::uuid, (p_line ->> 'kitchen_id')::uuid,
            p_line -> 'seen', p_line ->> 'rule_version', p_line -> 'chose',
            nullif(p_line -> 'shadow', 'null'::jsonb), nullif(p_line -> 'outcome', 'null'::jsonb),
            (p_line ->> 'outcome_at')::timestamptz)
    on conflict (id) do nothing;
  exception when others then
    return null;
  end;
  return p_line ->> 'id';
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'decision_lines' and policyname = 'decision_lines_staff_cook_plan_read') then
    create policy decision_lines_staff_cook_plan_read on decision_lines for select to authenticated
      using (kind = 'cook_plan' and kitchen_id is not null and is_my_kitchen(kitchen_id));
  end if;
end $$;

-- undo: drop policy if exists decision_lines_staff_cook_plan_read on decision_lines;
-- undo: run docs/ai-plan/sql/F2/002_save_decision_line_v1.sql again (the admin-or-server body).
