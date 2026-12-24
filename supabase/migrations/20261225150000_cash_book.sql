-- The review of 24 Dec 2026, part 4: the book of the money. Until now nobody could say from the data what a rider holds or a customer still owes.
-- 1 An order whose money was NOT collected was counted as the rider's cash, on both screens and at the hand-over. Now cash is only what was written down as cash.
-- 2 The hand-over stamped whatever stood there at that moment, also an order the cook had not seen in his sum. kitchen_handover_v2 takes the orders and the sum he saw, and refuses if they differ.
-- 3 A customer who pays the next day could not be written down: the server said ok and saved nothing. Now money_due_paid_v1 does it, and an empty save is never an ok.
-- 4 money_log: one line for each move of money, only added to, written by the database itself. Its accounts always add up to nothing.
-- 5 The dishes, the bill, the sum and the kitchen of an order never change after placing, and a bill must add up.
-- 6 Every late order still made a Rs 50 coupon. The locked design has no coupons.

-- 1. What was cash before the word was written down (the first weeks: every order was cash), and only that.
update orders o set paid_by = 'cash' where o.status = 'delivered' and o.paid_by is null and o.payment_method = 'cod' and o.money_due_reason is null
  and not exists (select 1 from order_events e where e.order_id = o.id and e.event = 'order.confirmed');
CREATE OR REPLACE FUNCTION public.kitchen_handover(p_rider uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_kitchen uuid;
  v_n integer;
begin
  select kitchen_id into v_kitchen from kitchen_staff where user_id = auth.uid() limit 1;
  if v_kitchen is null then
    raise exception 'not_allowed';
  end if;
  update orders
     set cash_handed_at = now()
   where kitchen_id = v_kitchen
     and rider_id = p_rider
     and status = 'delivered'
     and cash_handed_at is null
     and paid_by = 'cash';
  get diagnostics v_n = row_count;
  return v_n;
end $function$;

-- 2. The cook counts the money in his hand against a list; the server stamps that list or nothing.
create function kitchen_handover_v2(p_rider uuid, p_orders uuid[], p_total_paise integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_kitchen uuid; v_ids uuid[]; v_sum integer;
begin
  select kitchen_id into v_kitchen from kitchen_staff where user_id = auth.uid() limit 1;
  if v_kitchen is null then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step.'); end if;
  if coalesce(cardinality(p_orders), 0) = 0 then return jsonb_build_object('ok', false, 'error', 'nothing', 'message', 'There is no cash to hand over.'); end if;
  if not exists (select 1 from orders where id = any (p_orders) and kitchen_id = v_kitchen and rider_id = p_rider and cash_handed_at is null)
     and (select count(*) from orders where id = any (p_orders) and kitchen_id = v_kitchen and rider_id = p_rider and cash_handed_at is not null) = cardinality(p_orders) then
    return jsonb_build_object('ok', true, 'already_done', true);   -- the same tap again after a lost answer
  end if;
  select array_agg(id), coalesce(sum(total_paise), 0) into v_ids, v_sum
    from (select id, total_paise from orders where id = any (p_orders) and kitchen_id = v_kitchen and rider_id = p_rider and status = 'delivered' and paid_by = 'cash' and cash_handed_at is null for update) x;
  if coalesce(cardinality(v_ids), 0) <> cardinality(p_orders) or v_sum is distinct from p_total_paise then
    return jsonb_build_object('ok', false, 'error', 'changed', 'message', 'The list changed. Look at it again.', 'total_paise', v_sum);
  end if;
  update orders set cash_handed_at = now() where id = any (v_ids);
  return jsonb_build_object('ok', true, 'orders', cardinality(v_ids), 'total_paise', v_sum);
end $$;
revoke all on function kitchen_handover_v2(uuid, uuid[], integer) from public, anon;
grant execute on function kitchen_handover_v2(uuid, uuid[], integer) to authenticated;

-- 3. The money of a delivered order comes later: to the rider who brought it, or to the kitchen or the admin.
create function money_due_paid_v1(p_order uuid, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v orders; v_rider boolean; v_staff boolean;
begin
  if p_method is null or p_method not in ('cash', 'upi_door') then return jsonb_build_object('ok', false, 'error', 'bad_method', 'message', 'Say how it was paid.'); end if;
  select * into v from orders where id = p_order for update;
  v_rider := coalesce(v.rider_id = auth.uid(), false);
  v_staff := coalesce(is_my_kitchen(v.kitchen_id), false) or coalesce(is_admin(), false);
  if v.id is null or auth.uid() is null or not (v_rider or v_staff) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.'); end if;
  if v.status <> 'delivered' then return jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'The order is not delivered yet.'); end if;
  if v.paid_by is not null then
    return case when v.paid_by = p_method then jsonb_build_object('ok', true, 'already_done', true, 'order', to_jsonb(v)) else jsonb_build_object('ok', false, 'error', 'already_paid', 'message', 'This order is already paid.') end;
  end if;
  update orders set paid_by = p_method, money_due_reason = null, money_due_note = null,
         cash_handed_at = case when p_method = 'cash' and not v_rider then now() end   -- paid at the counter: the kitchen has it already
   where id = v.id returning * into v;
  insert into order_events (order_id, kitchen_id, session_id, event, actor, reason) values (v.id, v.kitchen_id, v.session_id, 'order.money_came', case when v_rider then 'rider' when is_admin() then 'admin' else 'kitchen' end, p_method);
  return jsonb_build_object('ok', true, 'order', to_jsonb(v));
end $$;
revoke all on function money_due_paid_v1(uuid, text) from public, anon;
grant execute on function money_due_paid_v1(uuid, text) to authenticated;

-- An empty save is never an ok.
CREATE OR REPLACE FUNCTION public.act_on_order(p_order uuid, p_action text, p_arg text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v orders;
  v_admin boolean;
  v_kitchen boolean;
  v_rider boolean;
  v_customer boolean;
  v_may boolean;
  v_res jsonb;
  v_method text;
  v_on jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.');
  end if;
  if p_action is null or p_action not in ('accept', 'prepare', 'ready', 'pickup', 'arriving', 'deliver', 'confirm', 'cancel') then
    return jsonb_build_object('ok', false, 'error', 'invalid_action', 'message', 'This step does not exist.');
  end if;
  select * into v from orders where id = p_order;
  if v.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  -- coalesce: an order with no rider gives null, and null must never read as a yes
  v_admin := coalesce(is_admin(), false);
  v_kitchen := coalesce(is_my_kitchen(v.kitchen_id), false);
  v_rider := coalesce(v.rider_id = v_uid, false);
  v_customer := coalesce(v.session_id = v_uid::text, false);

  v_may := case p_action
       when 'accept' then v_admin or v_kitchen
       when 'prepare' then v_admin or v_kitchen
       when 'ready' then v_admin or v_kitchen
       when 'pickup' then v_admin or v_rider
       when 'arriving' then v_admin or v_rider
       when 'deliver' then v_admin or v_rider
       when 'confirm' then v_customer
       else v_admin or v_kitchen or v_customer
     end;
  if not coalesce(v_may, false) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.');
  end if;

  -- story 1664: with the pickup code on, a rider's own pickup is refused; the kitchen hands over with the code (kitchen_handover_v1). An admin may still pickup (support path).
  if p_action = 'pickup' and not v_admin and pickup_code_on() then
    return jsonb_build_object('ok', false, 'error', 'code_required', 'message', 'The kitchen hands the order over with your code.');
  end if;

  -- story 1665: with the drop code on, a rider's own deliver is refused; the rider delivers with the customer's code (rider_deliver_v1, which sets the flag below). An admin may still deliver (support path).
  if p_action = 'deliver' and not v_admin and drop_code_on() and coalesce(current_setting('app.drop_ok', true), '') <> v.id::text then
    return jsonb_build_object('ok', false, 'error', 'code_required', 'message', 'Ask the customer for the code.');
  end if;

  -- story #348: an online order waits for its payment; cash on delivery is untouched
  if p_action = 'accept' and v.payment_method = 'online' and v.paid_at is null then
    return jsonb_build_object('ok', false, 'error', 'awaiting_payment', 'message', 'The order is waiting for its payment.');
  end if;

  -- story #1260: the rider's deliver step records how the order was paid. No method (an old rider app) counts as cash. A method that is off is refused before anything changes.
  if p_action = 'deliver' and v.payment_method <> 'online' then
    v_method := coalesce(p_arg, 'cash');
    if v_method not in ('cash', 'upi_door') then
      return jsonb_build_object('ok', false, 'error', 'invalid_method', 'message', 'This way of paying does not exist.');
    end if;
    select value into v_on from settings where name = 'payment_methods';
    if not exists (select 1 from jsonb_array_elements_text(v_on) m where m = v_method) then
      return jsonb_build_object('ok', false, 'error', 'method_off', 'message', case when p_arg is null then 'Cash is not on. Say how the customer paid.' else 'This way of paying is not on. Pick another.' end);
    end if;
  end if;

  -- story #1293: read the order again with its row locked before the branch below. The customer's Yes locks the same row, so a deliver that lands
  -- with the Yes waits for it and then sees the confirmed order, instead of reading a stale one and answering already_done.
  if p_action = 'deliver' and v_method is not null then
    select * into v from orders where id = v.id for update;
  end if;
  -- story #1293: the customer confirmed first, so the order is delivered with no paid_by. The rider's deliver records the method once.
  -- Only when the confirmation is on record, and the update itself is the guard: two taps at once, the second finds no empty paid_by and answers already_done.
  if p_action = 'deliver' and v_method is not null and v.status = 'delivered' and v.paid_by is null
     and exists (select 1 from order_events where order_id = v.id and event = 'order.confirmed') then
    update orders set paid_by = v_method where id = v.id and paid_by is null returning * into v;
    if v.id is not null and v.paid_by is distinct from v_method then   -- "money not collected" stands on it: nothing was saved, so nobody hears ok (money_due_paid_v1 is the way)
      return jsonb_build_object('ok', false, 'error', 'money_due', 'message', 'This order is marked as not paid. Say there that the money came.');
    end if;
    if v.id is null then
      return jsonb_build_object('ok', false, 'error', 'already_done', 'message', 'This step was already done.');
    end if;
    return jsonb_build_object('ok', true, 'order', to_jsonb(v));
  end if;

  begin
    v_res := case p_action
      when 'accept' then change_status(v.id, v.session_id, 'accepted', case when v_admin then 'admin' else 'kitchen' end)
      when 'prepare' then change_status(v.id, v.session_id, 'preparing', case when v_admin then 'admin' else 'kitchen' end)
      when 'ready' then change_status(v.id, v.session_id, 'ready', case when v_admin then 'admin' else 'kitchen' end)
      when 'pickup' then change_status(v.id, v.session_id, 'out_for_delivery', case when v_rider then 'rider' else 'admin' end)
      when 'deliver' then change_status(v.id, v.session_id, 'delivered', case when v_rider then 'rider' else 'admin' end)
      when 'arriving' then rider_event(v.id, v.session_id, 'order.arriving', case when v_rider then 'rider' else 'admin' end)
      when 'confirm' then confirm_delivery(v.id, v.session_id)
      else cancel_order(v.id, p_arg)
    end;
    if p_action = 'deliver' and v_method is not null then
      update orders set paid_by = v_method where id = v.id;
      v_res := jsonb_set(v_res, '{order,paid_by}', to_jsonb(v_method));
    end if;
  exception when others then
    return case
      when sqlerrm like 'already_done%' or sqlerrm like 'event_exists%' then jsonb_build_object('ok', false, 'error', 'already_done', 'message', 'This step was already done.')
      when sqlerrm like 'illegal%' then jsonb_build_object('ok', false, 'error', 'illegal_step', 'message', 'The order is not at the step before this one.')
      when sqlerrm like 'cannot_cancel%' then jsonb_build_object('ok', false, 'error', 'cannot_cancel', 'message', 'The food is already on its way. It cannot be cancelled now.')
      when sqlerrm like 'reason_required%' then jsonb_build_object('ok', false, 'error', 'reason_required', 'message', 'Say why you are cancelling.')
      when sqlerrm like 'reason_too_long%' then jsonb_build_object('ok', false, 'error', 'reason_too_long', 'message', 'The reason is too long. Keep it under 200 characters.')
      when sqlerrm like 'already_delivered%' then jsonb_build_object('ok', false, 'error', 'already_delivered', 'message', 'The order was already delivered. It cannot be cancelled.')
      when sqlerrm like 'not_allowed%' then jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.')
      else jsonb_build_object('ok', false, 'error', 'order_action_failed', 'message', 'The step could not be done. Try again.')
    end;
  end;
  if p_action = 'cancel' then   -- story #348: a paid payment is owed back, an unpaid one is closed
    update payments set status = case when status = 'paid' then 'refund_due' else 'failed' end, updated_at = now() where order_id = v.id and status in ('created', 'paid');
  end if;
  if coalesce((v_res->>'already_done')::boolean, false) then
    return jsonb_build_object('ok', false, 'error', 'already_done', 'message', 'This step was already done.');
  end if;
  return jsonb_build_object('ok', true, 'order', v_res->'order');
end $function$;

-- 4. The book.
create table money_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  order_id uuid references orders(id) on delete cascade,                         -- and the guard below refuses that delete, except in a reset of a test database
  kitchen_id uuid,
  kind text not null check (kind in ('bill', 'cash', 'upi_door', 'online', 'hand_over', 'refund', 'credit', 'payout', 'fee', 'write_off')),
  amount_paise integer not null check (amount_paise > 0),
  from_acct text not null, to_acct text not null check (to_acct <> from_acct),   -- sales, customer, bank, rider:<id>, kitchen:<id>
  ref text not null unique,                                                      -- the same move is written once
  by_user uuid default auth.uid(),
  note text check (char_length(note) <= 200)
);
create index money_log_order on money_log (order_id);
create index money_log_to on money_log (to_acct);
create index money_log_from on money_log (from_acct);
alter table money_log enable row level security;
revoke all on money_log from public, anon, authenticated;
grant select, insert on money_log to service_role;
create function money_log_frozen() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('goserve.reset', true) = 'on' then return old; end if;
  raise exception 'money_log is only added to';
end $$;
create trigger money_log_frozen before update or delete on money_log for each row execute function money_log_frozen();

create function money_put(p_order uuid, p_kitchen uuid, p_kind text, p_paise integer, p_from text, p_to text, p_ref text) returns void
language sql security definer set search_path = public as $$
  insert into money_log (order_id, kitchen_id, kind, amount_paise, from_acct, to_acct, ref) select p_order, p_kitchen, p_kind, p_paise, p_from, p_to, p_ref where p_paise > 0 on conflict (ref) do nothing
$$;
revoke all on function money_put(uuid, uuid, text, integer, text, text, text) from public, anon, authenticated;

create function money_holder(p_paid_by text, p_rider uuid, p_kitchen uuid) returns text language sql immutable as $$
  select case when p_paid_by <> 'cash' then 'bank' when p_rider is null then 'kitchen:' || p_kitchen else 'rider:' || p_rider end
$$;
create function orders_money_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_n text;
begin
  if not (new.status is distinct from old.status or new.paid_by is distinct from old.paid_by or new.cash_handed_at is distinct from old.cash_handed_at) then return null; end if;
  if exists (select 1 from kitchens where id = new.kitchen_id and synthetic) then return null; end if;   -- the simulator's city moves no money
  if new.status = 'delivered' and old.status <> 'delivered' then perform money_put(new.id, new.kitchen_id, 'bill', new.total_paise, 'sales', 'customer', 'bill:' || new.id); end if;
  if new.paid_by is distinct from old.paid_by then   -- a changed word (cash, no: UPI) takes the first line back and writes the second
    v_n := (select count(*) from money_log where order_id = new.id)::text;
    if old.paid_by is not null then perform money_put(new.id, new.kitchen_id, old.paid_by, new.total_paise, money_holder(old.paid_by, new.rider_id, new.kitchen_id), 'customer', 'undo:' || new.id || ':' || v_n); end if;
    if new.paid_by is not null then perform money_put(new.id, new.kitchen_id, new.paid_by, new.total_paise, 'customer', money_holder(new.paid_by, new.rider_id, new.kitchen_id), 'paid:' || new.id || ':' || v_n); end if;
  end if;
  if new.cash_handed_at is not null and old.cash_handed_at is null and new.paid_by = 'cash' and new.rider_id is not null then
    perform money_put(new.id, new.kitchen_id, 'hand_over', new.total_paise, 'rider:' || new.rider_id, 'kitchen:' || new.kitchen_id, 'hand:' || new.id);
  end if;
  return null;
end $$;
revoke all on function orders_money_log() from public, anon, authenticated;
create trigger orders_money_log after update on orders for each row execute function orders_money_log();

-- Money back: out of the bank to the customer; if the food had been delivered, the bill is taken back too. Money that came too late never stood in the order, so its coming is written with its going.
create function refunds_money_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  if new.state <> 'done' or old.state = 'done' or new.order_id is null then return null; end if;
  select * into o from orders where id = new.order_id;
  if o.id is null then return null; end if;
  if new.source like 'payment:%' and not exists (select 1 from money_log where order_id = o.id and kind = 'online' and to_acct = 'bank' and ref like 'paid:%') then
    perform money_put(o.id, o.kitchen_id, 'online', new.amount_paise, 'customer', 'bank', 'late:' || new.id);
  end if;
  perform money_put(o.id, o.kitchen_id, 'refund', new.amount_paise, 'bank', 'customer', 'refund:' || new.id);
  if o.status = 'delivered' then perform money_put(o.id, o.kitchen_id, 'credit', new.amount_paise, 'customer', 'sales', 'credit:' || new.id); end if;
  return null;
end $$;
revoke all on function refunds_money_log() from public, anon, authenticated;
create trigger refunds_money_log after update of state on refunds for each row execute function refunds_money_log();

-- Who holds what, and who owes what. Every rupee has a place it came from, so the whole always adds up to nothing.
create view money_balances with (security_invoker = true) as
  select acct, sum(p)::bigint as paise from (select to_acct as acct, amount_paise as p from money_log union all select from_acct, -amount_paise from money_log) x group by acct;
revoke all on money_balances from public, anon, authenticated;
grant select on money_balances to service_role;
create function money_balances_v1() returns table (acct text, paise bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select b.acct, b.paise from money_balances b order by b.acct;
end $$;
revoke all on function money_balances_v1() from public, anon;
grant execute on function money_balances_v1() to authenticated;

-- What stands today goes into the book once: the cash riders hold, and what customers still owe.
insert into money_log (at, order_id, kitchen_id, kind, amount_paise, from_acct, to_acct, ref)
select coalesce(o.delivered_at, o.updated_at), o.id, o.kitchen_id, 'bill', o.total_paise, 'sales', 'customer', 'bill:' || o.id
  from orders o join kitchens k on k.id = o.kitchen_id where o.status = 'delivered' and o.total_paise > 0 and not k.synthetic;
insert into money_log (at, order_id, kitchen_id, kind, amount_paise, from_acct, to_acct, ref)
select coalesce(o.delivered_at, o.updated_at), o.id, o.kitchen_id, o.paid_by, o.total_paise, 'customer', money_holder(o.paid_by, o.rider_id, o.kitchen_id), 'paid:' || o.id || ':1'
  from orders o join kitchens k on k.id = o.kitchen_id where o.status = 'delivered' and o.paid_by is not null and o.total_paise > 0 and not k.synthetic;
insert into money_log (at, order_id, kitchen_id, kind, amount_paise, from_acct, to_acct, ref)
select o.cash_handed_at, o.id, o.kitchen_id, 'hand_over', o.total_paise, 'rider:' || o.rider_id, 'kitchen:' || o.kitchen_id, 'hand:' || o.id
  from orders o join kitchens k on k.id = o.kitchen_id where o.cash_handed_at is not null and o.paid_by = 'cash' and o.rider_id is not null and o.total_paise > 0 and not k.synthetic;

-- 5. What was ordered and what it costs stays as it was placed, and adds up.
create function orders_bill_frozen() returns trigger language plpgsql as $$
begin raise exception 'the bill of an order cannot be changed' using errcode = '23514'; end $$;
create trigger orders_bill_frozen before update of items, bill, total_paise, kitchen_id on orders for each row
  when (current_setting('goserve.reset', true) is distinct from 'on' and (old.items is distinct from new.items or old.bill is distinct from new.bill or old.total_paise <> new.total_paise or old.kitchen_id <> new.kitchen_id))
  execute function orders_bill_frozen();
alter table orders add constraint orders_bill_adds_up check (bill is null or not (bill ? 'item_total_paise' and bill ? 'fees') or total_paise = greatest(0,
    (bill ->> 'item_total_paise')::integer + coalesce((bill -> 'fees' ->> 'total_paise')::integer, 0) - coalesce((bill ->> 'discount_paise')::integer, 0)
    + case when bill ->> 'tax_mode' = 'exclusive' then coalesce((bill ->> 'tax_paise')::integer, 0) else 0 end - coalesce((bill ->> 'early_friend_paise')::integer, 0))) not valid;
alter table orders add constraint orders_paid_when check (paid_by is null or paid_by = 'online' or status = 'delivered') not valid;       -- cash or UPI at the door: only with the food
alter table orders add constraint orders_handed_is_cash check (cash_handed_at is null or paid_by is not distinct from 'cash') not valid;    -- only cash is handed over

-- 6. No coupon by itself any more. What was given stays good.
drop trigger orders_late_coupon on orders;
