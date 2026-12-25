-- Epic A2, story A2-S21 follow-up: the admin may save every person code (widen save_stop_reason_v1).
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Needs 001_stop_reason.sql and 002_save_stop_reason_v1.sql first.
-- Why: the admin fix sheet (apps/admin-ops/src/brain/StopReasonFix.tsx) shows the pick list of whoever stopped
-- the order (stopReasonsFor(line.by)). So an admin fixing a kitchen decline picks a kitchen code such as
-- 'kitchen_problem'. 002 lets an admin save only the four admin codes, so that save gets 'bad_code'.
-- Change: only the admin's code list. It now holds all 14 person codes (the same 14 as the check on
-- stop_reasons.code in 001). The customer, kitchen and rider lists, the role checks and the answer shape stay
-- exactly as in 002. An admin save is still marked is_fix true.
-- Until this is applied, the admin save stays off in the app (onSave not passed, lane W13).

create or replace function save_stop_reason_v1(p_order uuid, p_code text, p_words text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v orders;
  v_role text;
  v_words text := nullif(btrim(p_words), '');
begin
  select * into v from orders where id = p_order;
  if v.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found');
  end if;
  if v.status <> 'cancelled' then
    return jsonb_build_object('ok', false, 'error', 'not_stopped');
  end if;
  v_role := case
    when is_admin() then 'admin'
    when v.session_id = auth.uid()::text and v.cancelled_by = 'customer' then 'customer'
    when is_my_kitchen(v.kitchen_id) and v.cancelled_by = 'kitchen' then 'kitchen'
    when v.rider_id = auth.uid() and v.cancel_reason = 'refused_at_door' then 'rider'
  end;
  if v_role is null then
    return jsonb_build_object('ok', false, 'error', 'not_allowed');
  end if;
  if not (p_code = 'other' or p_code = any (case v_role
    when 'customer' then array['ordered_by_mistake', 'too_slow', 'changed_mind']
    when 'kitchen' then array['dish_finished', 'too_busy', 'closing', 'kitchen_problem']
    when 'admin' then array['ordered_by_mistake', 'too_slow', 'changed_mind',
                            'dish_finished', 'too_busy', 'closing', 'kitchen_problem',
                            'customer_asked', 'kitchen_cannot_cook', 'no_rider', 'not_a_real_order',
                            'refused_at_door', 'not_at_home', 'address_not_found']
    when 'rider' then array['refused_at_door', 'not_at_home', 'address_not_found']
  end)) then
    return jsonb_build_object('ok', false, 'error', 'bad_code');
  end if;
  if v_words is not null and p_code <> 'other' then
    return jsonb_build_object('ok', false, 'error', 'words_only_with_other');
  end if;
  if char_length(v_words) > 200 then
    return jsonb_build_object('ok', false, 'error', 'words_too_long');
  end if;
  insert into stop_reasons (order_id, code, words, by_role, is_fix) values (v.id, p_code, v_words, v_role, v_role = 'admin');
  return jsonb_build_object('ok', true);
end $$;
revoke all on function save_stop_reason_v1(uuid, text, text) from public, anon;
grant execute on function save_stop_reason_v1(uuid, text, text) to authenticated;

-- undo (puts back the 002 version, four admin codes):
-- psql -f docs/ai-plan/sql/A2/002_save_stop_reason_v1.sql
