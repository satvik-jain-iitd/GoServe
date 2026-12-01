-- Story #1884 (epic #939): the account purge wipes the rider's words about money not collected, and keeps the reason.
-- 1) orders_money_due_note_check replaces orders_money_due_check: a reason 'other' may now have no note (the purge blanked it). A live 'other' still needs 1 to 200 characters
--    from the app (money_not_collected_v1 checks it), so the rule for new rows stays in that function.
-- 2) purge_deleted_accounts_v2 also sets money_due_note = null on the customer's orders. money_due_reason stays: it is a fixed word, not personal. The red line on the order
--    then says "Another reason" (app/src/lib/kitchen.ts dueLine).
-- PERSONAL-DATA LIST, now: orders: customer_name, customer_phone, address ('[deleted]'), drop_lat, drop_lng, instructions, pin_code, money_due_note.
-- UNDO: alter table orders drop constraint orders_money_due_note_check;
--       alter table orders add constraint orders_money_due_check check ((money_due_reason is null and money_due_note is null) or (money_due_reason in ('says_already_paid', 'will_pay_later', 'did_not_have_money') and money_due_note is null) or (money_due_reason = 'other' and char_length(btrim(money_due_note)) between 1 and 200));
--       and put back the purge function of 20261108150000_purge_pii.sql.
alter table orders drop constraint if exists orders_money_due_check;
alter table orders drop constraint if exists orders_money_due_note_check;
alter table orders add constraint orders_money_due_note_check check (
  (money_due_reason is null and money_due_note is null)
  or (money_due_reason in ('says_already_paid', 'will_pay_later', 'did_not_have_money') and money_due_note is null)
  or (money_due_reason = 'other' and (money_due_note is null or char_length(btrim(money_due_note)) between 1 and 200)));

create or replace function purge_deleted_accounts_v2(p_days integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_n integer := 0;
begin
  for v_user in select user_id from profiles where deleted_at < now() - make_interval(days => p_days) loop
    delete from otp_codes where phone in (select phone from customers where user_id = v_user and phone is not null)
                              or phone in (select customer_phone from orders where session_id = v_user::text and customer_phone is not null);
    delete from addresses where user_id = v_user;
    delete from customers where user_id = v_user;
    delete from feedback where session_id = v_user::text;
    delete from order_tracking where session_id = v_user::text;
    delete from push_outbox where session_id = v_user::text;
    delete from push_devices where session_id = v_user::text;
    delete from push_subscriptions where session_id = v_user::text;
    delete from coupons where session_id = v_user::text;
    update orders set customer_name = null, customer_phone = null, address = '[deleted]', drop_lat = null, drop_lng = null, instructions = null, pin_code = null, money_due_note = null
      where session_id = v_user::text;
    delete from profiles where user_id = v_user;
    delete from auth.users where id = v_user;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'purged', v_n);
end $$;
