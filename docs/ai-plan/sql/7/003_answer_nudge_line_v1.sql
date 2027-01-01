-- Epic 7, story 7-S23: the customer's answer fills the outcome of a nudge line, once.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Order of files: F2/001_decision_lines.sql, then 7/001_later_slot.sql, 7/002_save_nudge_line_v1.sql, then this one.
--   It needs F2's decision_lines, and orders.deliver_from of 7/001_later_slot.sql (7-S13).
-- What it does: answer_nudge_line_v1(p_id, p_answer, p_order) sets outcome = { answer, orderId } and outcome_at = now()
--   on one line of kind 'nudge' whose outcome is empty. It returns true when it set it.
-- It refuses (returns false, sets nothing) when:
--   no one is signed in; p_answer is not 'took_later' or 'took_now';
--   the order is not the caller's own (is_my_session(o.session_id), as the web policy orders_own_session);
--   the order's kitchen is not the line's kitchen; the order was not placed within 30 minutes after the line
--   (leftAfterMinutes of the newest params row session 'global', key 'nudge', default 30, as NUDGE_PARAMS);
--   'took_later' and the order has no deliver_from; the line is not 'nudge'; the outcome is already set.
-- The outcome is set once. The update has `outcome is null`, and F2's guard trigger also refuses a second outcome.
-- 'left' is never written here. The brain's nudgeAnswer (7-S06) or the server makes it.
-- Who may call: anyone signed in (authenticated). Who reads: an admin only, by F2's decision_lines_admin_read.
-- Personal data (F6): none. The outcome holds an answer word and an order id. No name, phone or address.
-- Partner files: docs/ai-plan/sql/F2/001_decision_lines.sql (the table and its guard trigger);
--   docs/ai-plan/sql/7/001_later_slot.sql (orders.deliver_from); docs/ai-plan/sql/7/002_save_nudge_line_v1.sql (the line).
-- Web refs (origin/main d7bd1305):
--   is_my_session(text): app/supabase/migrations/0006_demo_sessions.sql:13-19.
--   orders_own_session policy: app/supabase/migrations/0006_demo_sessions.sql:22.
--   orders (id, kitchen_id, session_id, created_at): app/supabase/migrations/0001_schema.sql:19-29.
--   params table: app/supabase/migrations/0001_schema.sql:65-74.
--   the revoke and grant style: supabase/migrations/20261201140000_order_watch.sql:52-53,113-114.
--   No function named answer_nudge_line_v1 exists on the web.

create or replace function answer_nudge_line_v1(p_id text, p_answer text, p_order uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_left integer;
  v_done integer;
begin
  if auth.uid() is null then return false; end if;
  if p_answer is null or p_answer not in ('took_later', 'took_now') then return false; end if;
  select coalesce((value ->> 'leftAfterMinutes')::integer, 30) into v_left from params
   where session_id = 'global' and key = 'nudge' and kitchen_id is null
   order by version desc limit 1;
  v_left := coalesce(v_left, 30);

  update decision_lines d
     set outcome = jsonb_build_object('answer', p_answer, 'orderId', p_order::text),
         outcome_at = now()
    from orders o
   where d.id = p_id and d.kind = 'nudge' and d.outcome is null
     and o.id = p_order
     and is_my_session(o.session_id)
     and o.kitchen_id = d.kitchen_id
     and o.created_at >= d.at and o.created_at <= d.at + make_interval(mins => v_left)
     and (p_answer = 'took_now' or o.deliver_from is not null);
  get diagnostics v_done = row_count;
  return v_done = 1;
end $$;

revoke all on function answer_nudge_line_v1(text, text, uuid) from public, anon;
grant execute on function answer_nudge_line_v1(text, text, uuid) to authenticated;

-- undo: drop function if exists answer_nudge_line_v1(text, text, uuid);
