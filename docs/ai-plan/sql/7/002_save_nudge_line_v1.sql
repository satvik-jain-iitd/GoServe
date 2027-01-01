-- Epic 7, story 7-S22: a narrow door for a phone to save a nudge line.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Needs F2's docs/ai-plan/sql/F2/001_decision_lines.sql (F2-S16) applied first. It writes only into decision_lines.
-- What it does: save_nudge_line_v1(p_line jsonb) saves one small nudge line (7-S06, nudgeLine) and returns its id.
--   p_line has the row shape DecisionLineRow (packages/api-client/src/brain/decisionLines.ts): snake_case names.
--   F2-S23 save_decision_line_v1 is for an admin or the server only. This is the one door a customer's phone may use.
-- It refuses (returns null, saves nothing) a line that:
--   is not kind 'nudge'; has an id other than 'nudge:<kitchen_id>:<at>'; has an order id, a shadow or an outcome;
--   has an at more than 10 minutes from now(); has seen and chose over 4000 bytes together;
--   has a seen key outside now, kitchenId, rush, cartForNow, shownToday, slots (NudgeSeen, packages/brain/src/nudge.ts:10).
--   It also refuses an empty rule version, a seen.now or seen.kitchenId that differs from the row, and an unknown kitchen.
-- The same id sent twice is still one row (on conflict (id) do nothing). A saved line is never changed here.
-- Who may call: anyone signed in (auth.uid() is set) and the server role. No person id is taken from p_line;
--   decision_lines keeps no person at all. No order id is let in, so no one can tie a line to another's order.
-- Who reads: an admin only, by F2's decision_lines_admin_read policy. Nothing here changes that.
-- Personal data (F6): none. The allowed seen keys hold no name, phone, address, lat or lng. Ids and numbers only.
-- Partner files: docs/ai-plan/sql/F2/001_decision_lines.sql (the table, its kinds, its guard trigger);
--   docs/ai-plan/sql/7/001_later_slot.sql (the later slot the nudge offers).
-- Web refs (origin/main d7bd1305):
--   the role check shape: supabase/migrations/20261108200000_decide_rules.sql:14.
--   auth.uid() as the signed-in person: app/supabase/migrations/0002_rls_realtime_menu.sql:17.
--   kitchens (id): app/supabase/migrations/0001_schema.sql:4.
--   the revoke and grant style: supabase/migrations/20261201140000_order_watch.sql:52-53,113-114.
--   No function named save_nudge_line_v1 exists on the web.

create or replace function save_nudge_line_v1(p_line jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_at timestamptz;
  v_kitchen uuid;
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then return null; end if;
  if jsonb_typeof(p_line) is distinct from 'object' then return null; end if;
  if p_line ->> 'kind' is distinct from 'nudge' then return null; end if;
  if p_line ->> 'id' is null or p_line ->> 'id' is distinct from 'nudge:' || (p_line ->> 'kitchen_id') || ':' || (p_line ->> 'at') then return null; end if;
  if coalesce(p_line -> 'order_id', 'null'::jsonb) <> 'null'::jsonb then return null; end if;
  if coalesce(p_line -> 'shadow', 'null'::jsonb) <> 'null'::jsonb then return null; end if;
  if coalesce(p_line -> 'outcome', 'null'::jsonb) <> 'null'::jsonb or coalesce(p_line -> 'outcome_at', 'null'::jsonb) <> 'null'::jsonb then return null; end if;
  if coalesce(trim(p_line ->> 'rule_version'), '') = '' or length(p_line ->> 'rule_version') > 64 then return null; end if;
  if jsonb_typeof(p_line -> 'seen') is distinct from 'object' or jsonb_typeof(p_line -> 'chose') is distinct from 'object' then return null; end if;
  if exists (select 1 from jsonb_object_keys(p_line -> 'seen') k where k not in ('now', 'kitchenId', 'rush', 'cartForNow', 'shownToday', 'slots')) then return null; end if;
  if octet_length((p_line -> 'seen')::text) + octet_length((p_line -> 'chose')::text) > 4000 then return null; end if;
  if p_line -> 'seen' ->> 'now' is distinct from p_line ->> 'at' or p_line -> 'seen' ->> 'kitchenId' is distinct from p_line ->> 'kitchen_id' then return null; end if;
  begin   -- a bad time or kitchen id is a refusal, not an error
    v_at := (p_line ->> 'at')::timestamptz;
    v_kitchen := (p_line ->> 'kitchen_id')::uuid;
  exception when others then
    return null;
  end;
  if v_at is null or abs(extract(epoch from (v_at - now()))) > 600 then return null; end if;
  if not exists (select 1 from kitchens where id = v_kitchen) then return null; end if;

  insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose)
  values (p_line ->> 'id', 'nudge', v_at, null, v_kitchen, p_line -> 'seen', p_line ->> 'rule_version', p_line -> 'chose')
  on conflict (id) do nothing;
  return p_line ->> 'id';
end $$;

revoke all on function save_nudge_line_v1(jsonb) from public, anon;
grant execute on function save_nudge_line_v1(jsonb) to authenticated, service_role;

-- undo: drop function if exists save_nudge_line_v1(jsonb);
