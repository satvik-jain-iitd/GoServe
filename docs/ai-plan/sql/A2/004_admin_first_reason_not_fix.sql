-- Story L3 (A2, pilot step 5): an admin save counts as a fix only when it corrects someone else's reason.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Needs 001_stop_reason.sql and 003_admin_codes_widen.sql first.
-- Why: 003 sets is_fix = (v_role = 'admin'). Since L2 the admin cancel saves its own picked reason, and that first reason
-- was stored as an owner fix: stopPicks reads it as by "owner" and every count of fixes grows with each admin cancel.
-- Change: only the is_fix value. A save by an admin is a fix when the order was not cancelled by the admin, or when
-- an admin reason for this order is already there. So the admin's first reason on its own cancel is a plain reason, and
-- a later admin save on that same order is still a fix (step 4: stop_reasons has no once-only guard, only the index
-- stop_reasons_order, so a later save adds a row; without the "exists" part it would be saved as a plain reason too).
-- v is the whole orders row (select * into v), so v.cancelled_by is there. Codes, checks, answers and grants are the same as 003.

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
  insert into stop_reasons (order_id, code, words, by_role, is_fix) values (v.id, p_code, v_words, v_role,
    v_role = 'admin' and (v.cancelled_by is distinct from 'admin'
      or exists (select 1 from stop_reasons s where s.order_id = v.id and s.by_role = 'admin')));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function save_stop_reason_v1(uuid, text, text) from public, anon;
grant execute on function save_stop_reason_v1(uuid, text, text) to authenticated;

-- undo (puts back the 003 version, every admin save a fix):
-- psql -f docs/ai-plan/sql/A2/003_admin_codes_widen.sql
