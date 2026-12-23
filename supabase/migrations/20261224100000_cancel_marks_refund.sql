-- Repair (owner's yes, 24 Dec 2026): a cancelled order always says what happens to its payment.
-- Before: only the order-actions door (act_on_order) settled the payment. Three other ways cancel an order and never touched it: the 30-minute watcher (order_watch_v2),
-- the customer app and the admin app (both call cancel_order straight). A paid order that nobody answered was cancelled and its payment stayed 'paid': nobody was told to give the money back.
-- Now the rule of story 348 lives in cancel_order_core, the one body of every cancel: a paid payment becomes refund_due, an unpaid one is closed (failed).
-- act_on_order keeps its own two lines; they find nothing left to change.
-- The last statement puts the same rule on orders that were cancelled before this file.
--
-- UNDO (one step, run by hand, never by this file): put cancel_order_core back as in 20261201140000_order_watch.sql, then drop function cancel_marks_refund_on_v1();
create or replace function cancel_marks_refund_on_v1() returns boolean
language sql immutable set search_path = public as $$ select true $$;
revoke all on function cancel_marks_refund_on_v1() from public, anon, authenticated;
grant execute on function cancel_marks_refund_on_v1() to service_role;

create or replace function cancel_order_core(p_order uuid, p_cancelled_by text, p_reason text, p_event_actor text default null) returns orders
language plpgsql security definer set search_path = public as $$
declare
  v orders;
begin
  update orders set status = 'cancelled', cancel_reason = p_reason, cancelled_by = p_cancelled_by where id = p_order returning * into v;
  insert into order_events (order_id, kitchen_id, session_id, event, actor, reason)
  values (v.id, v.kitchen_id, v.session_id, 'order.cancelled', coalesce(p_event_actor, p_cancelled_by), case when p_cancelled_by = 'admin' then p_reason end);
  update payments set status = case when status = 'paid' then 'refund_due' else 'failed' end, updated_at = now() where order_id = v.id and status in ('created', 'paid');
  return v;
end $$;
revoke all on function cancel_order_core(uuid, text, text, text) from public, anon, authenticated;

update payments p set status = case when p.status = 'paid' then 'refund_due' else 'failed' end, updated_at = now()
  from orders o where o.id = p.order_id and o.status = 'cancelled' and p.status in ('created', 'paid');
