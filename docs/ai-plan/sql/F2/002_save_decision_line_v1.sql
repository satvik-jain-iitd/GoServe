-- Story F2-S23: save_decision_line_v1, the one door that saves a diary line.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic F2. Needs docs/ai-plan/sql/F2/001_decision_lines.sql (F2-S16) applied first. It writes only into decision_lines.
-- What it does: save_decision_line_v1(p_line jsonb) saves one diary line of any of the nine kinds and returns its id.
--   p_line has the row shape DecisionLineRow (packages/api-client/src/brain/decisionLines.ts): snake_case names.
--   The app's saveDecisionLine (F2-S15) calls it, after diaryCheck and diaryGuard passed on the phone side.
-- The same id sent twice is still one row (on conflict (id) do nothing), and the answer is the same id.
--   A saved line is never changed here. The outcome is filled by F2-S20, a later file.
-- It refuses (returns null, saves nothing) a line that:
--   has no id; has a kind outside the nine; has an empty rule version; has seen or chose that is not an object;
--   has a bad time, a bad order or kitchen id, or an order or kitchen that does not exist.
-- Who may call: an admin (is_admin()) or the server role. A signed-in customer, rider or kitchen gets null.
--   Execute is granted to authenticated so an admin can call it; the check is inside.
--   A customer's phone uses the narrow door save_nudge_line_v1 (docs/ai-plan/sql/7/002_save_nudge_line_v1.sql).
-- Who reads: an admin only, by F2's decision_lines_admin_read policy. Nothing here changes that.
-- Personal data (F6): none is kept on purpose. Only an admin or the server may write, and the app's diaryGuard
--   (F2-S05, the words of F2-S22) refuses name, phone, email, address, house, landmark, lat and lng before sending.
-- Partner files: docs/ai-plan/sql/F2/001_decision_lines.sql (the table, its kinds, its guard trigger);
--   docs/ai-plan/sql/7/002_save_nudge_line_v1.sql (the customer's narrow door into the same table).
-- Web refs (origin/main d7bd1305):
--   the role check: supabase/migrations/20261108200000_decide_rules.sql:14 (decide_rider_rules_v2).
--   is_admin(): supabase/migrations/20261206130000_staff_rights_google_only.sql:21.
--   kitchens (id): app/supabase/migrations/0001_schema.sql:4; orders (id): app/supabase/migrations/0001_schema.sql:19.
--   the revoke and grant style: supabase/migrations/20261201140000_order_watch.sql:113-114.
--   No function named save_decision_line_v1 exists on the web.

create or replace function save_decision_line_v1(p_line jsonb) returns text
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not coalesce(is_admin(), false) then return null; end if;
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

revoke all on function save_decision_line_v1(jsonb) from public, anon;
grant execute on function save_decision_line_v1(jsonb) to authenticated, service_role;

-- undo: drop function if exists save_decision_line_v1(jsonb);
