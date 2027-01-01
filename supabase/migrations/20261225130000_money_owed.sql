-- The review of 24 Dec 2026, part 2: money that is owed back is written down once, and really leaves.
-- 1 Money that lands after the order ended (or a second payment) was answered "closed" and written nowhere. Now it pays the order if the order still lives, else it is owed back.
-- 2 `refunds`: one row for each thing that is owed back, whoever asked for it. A worker takes the rows, asks the gateway once for each, and tries again when the gateway is down.
-- 3 An order paid online says so (paid_by 'online'), so it is never counted as the rider's cash and never as "not collected".
-- 4 The order's row is locked before its payment's row everywhere, so a payment and a cancel in the same second wait for each other and never lock each other out.
-- 5 The gateway's word is asked for, not only waited for: open payments are asked about by the background job (tick_v1).
-- Only adds and repairs: no old function takes or answers less than before.

alter table payments drop constraint payments_status_check;
alter table payments add constraint payments_status_check check (status in ('created', 'paid', 'failed', 'refund_due', 'refunded', 'late'));   -- late: the money came when the order no longer needed it
alter table payments add column if not exists asked_at timestamptz;   -- when the gateway was last asked about an open payment

alter table orders drop constraint orders_paid_by_check;
alter table orders add constraint orders_paid_by_check check (paid_by in ('cash', 'upi_door', 'online'));

create table refunds (
  id bigint generated always as identity primary key,
  source text not null unique,                                             -- 'payment:<payments.id>' or 'door:<orders.id>': the same thing is owed back once
  order_id uuid references orders(id) on delete set null,
  payment_id uuid,
  provider text, provider_payment_id text,                                 -- copied, so the row lives without the order
  route text not null check (route in ('gateway', 'by_hand')),
  amount_paise integer not null check (amount_paise > 0),
  why text not null check (char_length(why) between 1 and 200),
  state text not null default 'due' check (state in ('due', 'sending', 'sent', 'done', 'stuck')),   -- sent: the gateway took it; done: it is with the customer; stuck: a person must look
  tries integer not null default 0,
  next_at timestamptz not null default now(),
  claimed_at timestamptz, claimed_by uuid,
  provider_refund_id text, last_error text,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index refunds_open on refunds (next_at) where state in ('due', 'sending');
create index refunds_order on refunds (order_id);
create index refunds_sent on refunds (provider_refund_id) where provider_refund_id is not null;
alter table refunds enable row level security;
revoke all on refunds from public, anon, authenticated;
grant all on refunds to service_role;

-- The database calls the worker (POST /payments/tend), the same way it calls /push. No address or no secret in the vault: nothing is called, the rows wait.
create function money_call() returns void
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'money_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'money_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then return; end if;
  perform net.http_post(url := v_url, body := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-money-secret', v_secret));
exception when others then
  raise warning 'money_call: %', sqlerrm;   -- a call that fails never stops the order; the minute job calls again
end $$;
revoke all on function money_call() from public, anon, authenticated;

-- Whatever marks a payment as owed back (a cancel, a refusal at the door, late money) writes the one row here.
create function payments_owe() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('refund_due', 'late') and old.status is distinct from new.status and new.amount_paise > 0 then
    insert into refunds (source, order_id, payment_id, provider, provider_payment_id, route, amount_paise, why)
    values ('payment:' || new.id, new.order_id, new.id, new.provider, new.provider_payment_id, 'gateway', new.amount_paise, case new.status when 'late' then 'paid after the order had ended' else 'the order was cancelled' end)
    on conflict (source) do nothing;
    if found then perform money_call(); end if;
  end if;
  return new;
end $$;
revoke all on function payments_owe() from public, anon, authenticated;
create trigger payments_owe after update of status on payments for each row execute function payments_owe();

-- What is owed today gets its row too.
insert into refunds (source, order_id, payment_id, provider, provider_payment_id, route, amount_paise, why)
select 'payment:' || id, order_id, id, provider, provider_payment_id, 'gateway', amount_paise, 'the order was cancelled' from payments where status = 'refund_due' and amount_paise > 0
on conflict (source) do nothing;

-- An order paid online is 'online' and nothing else, whoever writes the row.
create function orders_paid_online() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.payment_method = 'online' and new.paid_at is not null then new.paid_by := 'online'; end if;
  return new;
end $$;
create trigger orders_paid_online before insert or update on orders for each row execute function orders_paid_online();
update orders set paid_by = 'online' where payment_method = 'online' and paid_at is not null and paid_by is null;

-- The order first, then its payment. Money that came is never answered "closed": it pays the order if that still lives and is not paid (also after a switch to cash), else it is owed back.
-- The amount and the currency the gateway names must be ours. If not, nothing is paid and nothing is sent back by itself: a person looks.
create function payment_paid_v3(p_provider text, p_provider_order_id text, p_provider_payment_id text, p_amount_paise integer, p_currency text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p payments; o orders; v_order uuid;
begin
  select order_id into v_order from payments where provider = p_provider and provider_order_id = p_provider_order_id;
  if v_order is null then
    return jsonb_build_object('ok', false, 'error', 'payment_not_found', 'message', 'No such payment.');
  end if;
  select * into o from orders where id = v_order for update;
  select * into p from payments where provider = p_provider and provider_order_id = p_provider_order_id for update;
  if p.status in ('paid', 'refund_due', 'refunded', 'late') then
    return jsonb_build_object('ok', true, 'already_paid', true, 'order_id', v_order);
  end if;
  if coalesce(p_amount_paise, p.amount_paise) <> p.amount_paise or coalesce(p_currency, 'INR') <> 'INR' then
    insert into refunds (source, order_id, payment_id, provider, provider_payment_id, route, amount_paise, why, state)
    values ('payment:' || p.id, v_order, p.id, p.provider, p_provider_payment_id, 'gateway', greatest(coalesce(p_amount_paise, p.amount_paise), 1), 'the gateway took ' || coalesce(p_amount_paise, 0) || ' ' || coalesce(p_currency, '') || ', the bill says ' || p.amount_paise, 'stuck')
    on conflict (source) do nothing;
    update payments set status = 'late', provider_payment_id = p_provider_payment_id, signature_ok = true, updated_at = now() where id = p.id;
    return jsonb_build_object('ok', true, 'order_id', v_order, 'held', true);
  end if;
  if o.status not in ('delivered', 'cancelled') and o.paid_at is null then
    update payments set status = 'failed', updated_at = now() where order_id = v_order and status = 'created' and id <> p.id;
    update payments set status = 'paid', provider_payment_id = p_provider_payment_id, signature_ok = true, updated_at = now() where id = p.id;
    update orders set payment_method = 'online', paid_at = now() where id = v_order;
    return jsonb_build_object('ok', true, 'order_id', v_order);
  end if;
  update payments set status = 'late', provider_payment_id = p_provider_payment_id, signature_ok = true, updated_at = now() where id = p.id;
  return jsonb_build_object('ok', true, 'order_id', v_order, 'owed_back', true);
end $$;
revoke all on function payment_paid_v3(text, text, text, integer, text) from public, anon, authenticated;
grant execute on function payment_paid_v3(text, text, text, integer, text) to service_role;
-- The name the server of today calls. It does not know the amount.
create or replace function payment_paid_v2(p_provider text, p_provider_order_id text, p_provider_payment_id text) returns jsonb
language sql security definer set search_path = public as $$ select payment_paid_v3(p_provider, p_provider_order_id, p_provider_payment_id, null, null) $$;

-- Two taps on Pay open one payment.
CREATE OR REPLACE FUNCTION public.payment_create_v2(p_order uuid, p_session text, p_provider text, p_provider_order_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_prep jsonb;
  p payments;
begin
  perform 1 from orders where id = p_order for update;   -- the order first: two taps on Pay, or a tap and a cancel, wait for each other
  v_prep := payment_prepare_v2(p_order, p_session);
  if not (v_prep ->> 'ok')::boolean then
    return v_prep;
  end if;
  if v_prep ->> 'existing' is not null then
    select * into p from payments where order_id = p_order and status = 'created';
    return jsonb_build_object('ok', true, 'payment', jsonb_build_object('provider_order_id', p.provider_order_id, 'amount_paise', p.amount_paise));
  end if;
  insert into payments (order_id, provider, provider_order_id, amount_paise)
  values (p_order, p_provider, p_provider_order_id, (v_prep ->> 'amount_paise')::integer) returning * into p;
  update orders set payment_method = 'online' where id = p_order;
  return jsonb_build_object('ok', true, 'payment', jsonb_build_object('provider_order_id', p.provider_order_id, 'amount_paise', p.amount_paise));
end $function$;

-- The worker's hands. One row is taken by one worker at a time; a worker that died gives it back after 5 minutes. The gateway gets the same key for the same row, so two asks are one refund.
create function refund_take_v1(p_n integer default 10) returns setof refunds
language sql security definer set search_path = public as $$
  update refunds r set state = 'sending', claimed_at = now(), tries = r.tries + 1, updated_at = now()
    from (select id from refunds where route = 'gateway' and provider_payment_id is not null
             and ((state = 'due' and next_at <= now()) or (state = 'sending' and claimed_at < now() - interval '5 minutes'))
           order by id limit least(greatest(p_n, 1), 50) for update skip locked) x
   where r.id = x.id returning r.*
$$;

-- The gateway took it ('sent'), or says it is with the customer ('done'). Only then the payment says refunded. A later 'sent' never takes a 'done' back.
create function refund_sent_v1(p_id bigint, p_provider_refund_id text, p_done boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare r refunds;
begin
  update refunds set state = case when p_done or state = 'done' then 'done' else 'sent' end, provider_refund_id = coalesce(p_provider_refund_id, provider_refund_id), last_error = null,
         done_at = case when p_done then coalesce(done_at, now()) else done_at end, updated_at = now()
   where id = p_id and state <> 'due' returning * into r;
  if r.id is null then return false; end if;
  if r.state = 'done' then update payments set status = 'refunded', updated_at = now() where id = r.payment_id and status in ('refund_due', 'late'); end if;
  return true;
end $$;

-- The gateway did not take it: again after 2, 4, 8 ... minutes, at most 6 hours apart. After 8 tries, or when the gateway says it can never work, a person must look.
create function refund_failed_v1(p_id bigint, p_error text, p_final boolean default false) returns void
language sql security definer set search_path = public as $$
  update refunds set state = case when p_final or tries >= 8 then 'stuck' else 'due' end, last_error = left(p_error, 200), updated_at = now(),
         next_at = now() + least(interval '6 hours', make_interval(mins => (2 ^ least(tries, 9))::integer))
   where id = p_id and state in ('sending', 'sent')
$$;

-- The gateway's own later word about a refund (its webhook knows only its own number).
create function refund_word_v1(p_provider text, p_provider_refund_id text, p_provider_payment_id text, p_ok boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  select id into v_id from refunds where provider = p_provider and (provider_refund_id = p_provider_refund_id or (provider_refund_id is null and provider_payment_id = p_provider_payment_id)) order by id limit 1;
  if v_id is null then return false; end if;
  if p_ok then return refund_sent_v1(v_id, p_provider_refund_id, true); end if;
  perform refund_failed_v1(v_id, 'The gateway could not pay it back.', true);
  return true;
end $$;

-- Payments the gateway was opened for and never told us about: asked after 2 minutes, then every 2 minutes for an hour, every hour for a day, twice a day for a week (a bank can answer after days).
create function payments_to_ask_v1(p_n integer default 10) returns table (provider text, provider_order_id text)
language sql security definer set search_path = public as $$
  update payments p set asked_at = now()
    from (select id from payments where status in ('created', 'failed') and provider_payment_id is null and created_at < now() - interval '2 minutes' and created_at > now() - interval '7 days'
             and (asked_at is null or asked_at < now() - case when created_at > now() - interval '1 hour' then interval '2 minutes' when created_at > now() - interval '1 day' then interval '1 hour' else interval '12 hours' end)
           order by created_at limit least(greatest(p_n, 1), 50) for update skip locked) x
   where p.id = x.id returning p.provider, p.provider_order_id
$$;

-- Refunds the gateway took and never spoke of again: asked about once an hour, for two weeks. Its messages can be lost; the question cannot.
create function refunds_to_ask_v1(p_n integer default 10) returns table (id bigint, provider_payment_id text, provider_refund_id text)
language sql security definer set search_path = public as $$
  update refunds r set claimed_at = now()
    from (select x.id from refunds x where x.state = 'sent' and x.provider_refund_id is not null and x.claimed_at < now() - interval '1 hour' and x.created_at > now() - interval '14 days' order by x.id limit least(greatest(p_n, 1), 50) for update skip locked) q
   where r.id = q.id returning r.id, r.provider_payment_id, r.provider_refund_id
$$;

-- Every 15 seconds (tick_v1): is there money work? Only then the worker is called.
create function money_tend_v1() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from refunds where state = 'sent' and provider_refund_id is not null and claimed_at < now() - interval '1 hour' and created_at > now() - interval '14 days')
     or exists (select 1 from refunds where route = 'gateway' and provider_payment_id is not null and ((state = 'due' and next_at <= now()) or (state = 'sending' and claimed_at < now() - interval '5 minutes')))
     or exists (select 1 from payments where status in ('created', 'failed') and provider_payment_id is null and created_at < now() - interval '2 minutes' and created_at > now() - interval '7 days'
                  and (asked_at is null or asked_at < now() - case when created_at > now() - interval '1 hour' then interval '2 minutes' when created_at > now() - interval '1 day' then interval '1 hour' else interval '12 hours' end)) then
    perform money_call();
    return true;
  end if;
  return false;
end $$;

do $$ declare f text; begin
  foreach f in array array['refund_take_v1(integer)', 'refund_sent_v1(bigint, text, boolean)', 'refund_failed_v1(bigint, text, boolean)', 'refund_word_v1(text, text, text, boolean)', 'payments_to_ask_v1(integer)', 'refunds_to_ask_v1(integer)', 'money_tend_v1()', 'money_call()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- The server that runs today asks these two after a cancel. They now take the same row the worker takes, so one refund is never asked for by both.
create or replace function payment_refund_target_v2(p_order uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r refunds;
begin
  update refunds x set state = 'sending', claimed_at = now(), tries = x.tries + 1, updated_at = now()
   where x.id = (select id from refunds where order_id = p_order and route = 'gateway' and state = 'due' and provider_payment_id is not null order by id limit 1 for update skip locked) returning * into r;
  if r.id is null then
    return jsonb_build_object('ok', false, 'error', 'nothing_to_refund', 'message', 'Nothing is owed back on this order.');
  end if;
  return jsonb_build_object('ok', true, 'payment', jsonb_build_object('provider', r.provider, 'provider_payment_id', r.provider_payment_id, 'amount_paise', r.amount_paise));
end $$;
create or replace function payment_refunded_v2(p_order uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select refund_sent_v1(id, null, true) from refunds where order_id = p_order and route = 'gateway' and state = 'sending' order by id limit 1), false) then
    return jsonb_build_object('ok', false, 'error', 'nothing_to_refund', 'message', 'Nothing is owed back on this order.');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- The old end of an open payment only closes the payment row now. It no longer turns an order the customer wanted to pay online into a cash order by itself: the minute job ends that order.
CREATE OR REPLACE FUNCTION public.payment_expire_v2(p_minutes integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ids uuid[];
begin
  with expired as (
    update payments set status = 'failed', updated_at = now()
    where status = 'created' and created_at < now() - make_interval(mins => p_minutes)
    returning order_id
  )
  select coalesce(array_agg(order_id), '{}') into v_ids from expired;
  return jsonb_build_object('ok', true, 'expired', cardinality(v_ids));
end $function$;

-- What is paid online is never 'not collected'.
CREATE OR REPLACE FUNCTION public.rider_money_not_collected_v1(p_order uuid, p_reason text, p_note text DEFAULT NULL::text, p_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v orders; v_try jsonb; v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_res jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.');
  end if;
  select * into v from orders where id = p_order;
  if v.id is null or v.rider_id is distinct from auth.uid() then
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.');
  end if;
  if p_reason is null or p_reason not in ('says_already_paid', 'will_pay_later', 'did_not_have_money', 'other') then
    return jsonb_build_object('ok', false, 'error', 'reason_required', 'message', 'Pick why the money was not collected.');
  end if;
  if p_reason = 'other' and v_note is null then
    return jsonb_build_object('ok', false, 'error', 'note_required', 'message', 'Say in a few words why.');
  end if;
  if p_reason = 'other' and char_length(v_note) > 200 then
    return jsonb_build_object('ok', false, 'error', 'note_too_long', 'message', 'Keep it under 200 characters.');
  end if;
  if v.paid_at is not null then
    return jsonb_build_object('ok', false, 'error', 'already_paid', 'message', 'This order is paid online. There is nothing to collect.');
  end if;
  if v.status <> 'out_for_delivery' then
    return jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'The order is not out for delivery.');
  end if;
  if drop_code_on() then   -- the same check as rider_deliver_v1: no code is code_required, a wrong one is counted, five lock it
    if p_code is null or btrim(p_code) = '' then
      return jsonb_build_object('ok', false, 'error', 'code_required', 'message', 'Ask the customer for the code.');
    end if;
    v_try := order_code_try_v1(v.id, 'drop', btrim(p_code));
    if not coalesce((v_try->>'ok')::boolean, false) then
      return case v_try->>'error'
        when 'locked' then jsonb_build_object('ok', false, 'error', 'code_locked', 'message', 'Too many wrong tries. Call support.')
        when 'wrong_code' then jsonb_build_object('ok', false, 'error', 'wrong_code', 'message', 'That code is not right. Ask the customer again.', 'tries_left', v_try->'tries_left')
        else jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.')
      end;
    end if;
  end if;
  begin
    v_res := change_status(v.id, v.session_id, 'delivered', 'rider');
  exception when others then
    return jsonb_build_object('ok', false, 'error', case when sqlerrm like 'already_done%' then 'already_done' else 'order_action_failed' end, 'message', 'The step could not be done. Try again.');
  end;
  update orders set money_due_reason = p_reason, money_due_note = case when p_reason = 'other' then v_note end where id = v.id returning * into v;
  return jsonb_build_object('ok', true, 'order', to_jsonb(v));
end $function$;

CREATE OR REPLACE FUNCTION public.admin_deliver_without_code_v1(p_order uuid, p_reason text, p_method text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v orders; v_reason text := btrim(coalesce(p_reason, '')); v_res jsonb;
begin
  if auth.uid() is null or not coalesce(is_admin(), false) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.');
  end if;
  if p_method is null or p_method not in ('cash', 'upi_door', 'not_collected') then
    return jsonb_build_object('ok', false, 'error', 'method_required', 'message', 'Say how the customer paid: cash, UPI at the door, or not collected.');
  end if;
  if v_reason = '' then
    return jsonb_build_object('ok', false, 'error', 'reason_required', 'message', 'Say why the order is delivered without the code.');
  end if;
  if char_length(v_reason) > 200 then
    return jsonb_build_object('ok', false, 'error', 'reason_too_long', 'message', 'Keep the reason under 200 characters.');
  end if;
  select * into v from orders where id = p_order;
  if v.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  if p_method = 'not_collected' and v.paid_at is null then   -- paid online: there is nothing to collect, the order is simply delivered
    begin
      v_res := change_status(v.id, v.session_id, 'delivered', 'admin');
      update orders set money_due_reason = 'other', money_due_note = v_reason where id = v.id returning * into v;
      v_res := jsonb_build_object('ok', true, 'order', to_jsonb(v));
    exception when others then
      return jsonb_build_object('ok', false, 'error', case when sqlerrm like 'already_done%' then 'already_done' when sqlerrm like 'illegal%' then 'illegal_step' else 'order_action_failed' end, 'message', 'The step could not be done.');
    end;
  else
    v_res := act_on_order(v.id, 'deliver', case when p_method = 'not_collected' then null else p_method end);
  end if;
  if coalesce((v_res->>'ok')::boolean, false) then
    insert into order_events (order_id, kitchen_id, session_id, event, actor, reason, by_user)
      values (v.id, v.kitchen_id, v.session_id, 'order.delivered_without_code', 'admin', v_reason, auth.uid());
  end if;
  return v_res;
end $function$;
