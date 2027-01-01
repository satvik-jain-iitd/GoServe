-- Epic A2, story A2-S26: save_stop_reason_v1, the one way to save a picked reason after an order stopped.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Needs 001_stop_reason.sql first. It writes only to stop_reasons: never to orders or order_events,
-- so today's cancel path is not touched. It answers jsonb and never raises, so a failed save never looks like a failed cancel
-- (the answer shape of rider_money_not_collected_v1, supabase/migrations/20261124230000_money_not_collected.sql, web origin/main d7bd1305).
-- Four callers (the checks of cancel_actor, supabase/migrations/20261116100000_decline_is_not_cancel.sql:6-14, and
-- rider_refused, app/supabase/migrations/0024_pilot_numbers.sql:74-86):
--   an admin, on any stopped order: the owner's fix (is_fix true);
--   the customer, on an order that customer cancelled;
--   the kitchen, on an order it declined;
--   the rider, on an order that rider marked not delivered (cancel_reason 'refused_at_door').
-- Each role has its own code list, the same as stopReasonsFor in A2-S01 (packages/brain/src/stopReason.ts).
-- Words (1 to 200 letters) go only with 'other'.
-- Answer: { ok: true } or { ok: false, error: 'order_not_found' | 'not_stopped' | 'not_allowed' | 'bad_code' | 'words_only_with_other' | 'words_too_long' }.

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
    when 'admin' then array['customer_asked', 'kitchen_cannot_cook', 'no_rider', 'not_a_real_order']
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

-- undo:
-- drop function if exists save_stop_reason_v1(uuid, text, text);
