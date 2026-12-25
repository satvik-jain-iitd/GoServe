-- The admin app as drawn (CR-0124 to CR-0137, CR-0150, CR-0153, CR-0177): what needs him, one order, money back, a kitchen that leaves, the day's numbers, is everything working.
-- 1 Why the admin cancelled: six reasons; the customer reads the sentence, the code stays for the numbers.
-- 2 What needs him, and what he has answered: an answer takes the line off the card for every admin.
-- 3 One order with everything he may read of it.
-- 4 All the money back, once: by hand to a UPI ID (never kept), or the way it was paid.
-- 5 A kitchen can leave while its last orders run: its staff keep their door until those are over.
-- 6 A rider's day and his stars, for the admin. 7 The numbers of a day. 8 Is everything working?
-- Only adds: no old function takes or answers less than before.
-- Undo: drop the functions made here, table admin_answers, trigger kitchen_let_go; rider_said_v1 of 20261226120000, tidy_v1 of 20261226120000; menu_ran_out of 20261226110000; rupees of 20261225180000; the old check on orders.cancel_code.

-- 1 --
alter table orders drop constraint orders_cancel_code_check;
alter table orders add constraint orders_cancel_code_check check (cancel_code in ('sold_out', 'too_many', 'no_power', 'closing', 'no_staff', 'other', 'cannot_cook', 'customer_asked', 'no_rider', 'wrong_address', 'twice'));
create function admin_cancel_v1(p_order uuid, p_code text, p_words text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; v_words text := nullif(btrim(regexp_replace(coalesce(p_words, ''), '\s+', ' ', 'g')), ''); v_say text;
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  v_say := case p_code when 'cannot_cook' then 'The kitchen could not cook it.' when 'customer_asked' then 'You asked us to cancel it.' when 'no_rider' then 'No rider was free.'
             when 'wrong_address' then 'We could not find the address.' when 'twice' then 'The same order came twice.' when 'other' then v_words end;
  if v_say is null or char_length(v_say) not between 3 and 200 then return jsonb_build_object('ok', false, 'error', 'reason_required', 'message', 'Say in a few words why.'); end if;
  select * into o from orders where id = p_order for update;
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  if o.status in ('delivered', 'cancelled') then return jsonb_build_object('ok', false, 'error', 'already_done', 'message', case o.status when 'delivered' then 'It is delivered already.' else 'It is cancelled already.' end); end if;
  perform cancel_order_core(o.id, 'admin', v_say);
  update orders set cancel_code = p_code where id = o.id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function admin_cancel_v1(uuid, text, text) from public, anon; grant execute on function admin_cancel_v1(uuid, text, text) to authenticated;

-- 2 --
create table admin_answers (order_id uuid not null references orders(id) on delete cascade, kind text not null check (kind in ('stars', 'money')), what text not null check (what in ('called', 'paid', 'money_back')), who uuid, at timestamptz not null default now(), primary key (order_id, kind));
alter table admin_answers enable row level security; revoke all on admin_answers from public, anon, authenticated;
-- Stars that came after his answer ask again: the customer changed his mind.
create function admin_answered(p_order uuid, p_kind text, p_since timestamptz) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_answers where order_id = p_order and kind = p_kind and at >= coalesce(p_since, '-infinity')) $$;
revoke all on function admin_answered(uuid, text, timestamptz) from public, anon, authenticated;
create function admin_answer_v1(p_order uuid, p_kind text) returns jsonb   -- he calls: the line has its answer
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  if p_kind is null or p_kind not in ('stars', 'money') or not exists (select 1 from orders where id = p_order) then return jsonb_build_object('ok', false, 'error', 'invalid_request'); end if;
  insert into admin_answers (order_id, kind, what, who) values (p_order, p_kind, 'called', auth.uid()) on conflict (order_id, kind) do update set what = excluded.what, who = excluded.who, at = now();
  if p_kind = 'stars' then update complaints set state = 'closed', closed_at = now(), closed_by = auth.uid() where order_id = p_order and state = 'open'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function admin_answer_v1(uuid, text) from public, anon; grant execute on function admin_answer_v1(uuid, text) to authenticated;

-- Since when no order can come in: the server refuses every try and none has gone through since, or the clock that rings the kitchens stands still. Null: they come in.
create function orders_stopped_since() returns timestamptz
language sql stable security definer set search_path = public as $$
  with w as (select status, created_at from run_log where workflow in ('orders', 'fn:orders') and created_at > now() - interval '30 minutes'),
  good as (select max(created_at) as at from w where status < 500),
  bad as (select min(created_at) as at, count(*) as n from w, good where w.status >= 500 and (good.at is null or w.created_at > good.at)),
  tick as (select ran_at from job_runs where name = 'tick')
  select least((select at from bad where n >= 3), (select ran_at from tick where ran_at < now() - interval '3 minutes'))
$$;
revoke all on function orders_stopped_since() from public, anon, authenticated;

create function alarm_holds(p_kind text, o orders) returns boolean language sql immutable set search_path = public as $$   -- the clock closes an alarm at its next minute; an order that moved on is off the list at once
  select o.status not in ('delivered', 'cancelled') and case p_kind when 'not_accepted' then o.status = 'placed' when 'not_ready' then o.status in ('accepted', 'preparing') when 'no_rider' then o.rider_id is null else true end $$;
revoke all on function alarm_holds(text, orders) from public, anon, authenticated;
create function admin_orders_v1() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_day timestamptz := india_day()::timestamp at time zone 'Asia/Kolkata'; v_needs jsonb; v_stop timestamptz := orders_stopped_since();
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(x.j order by x.part, x.at), '[]') into v_needs from (
    select 0 as part, v_stop as at, jsonb_build_object('kind', 'stopped', 'at', v_stop) as j where v_stop is not null
    union all
    select 1, (a ->> 'since')::timestamptz, jsonb_build_object('kind', 'alarm', 'alarm', a ->> 'kind', 'mins', substring(a ->> 'fact' from '([0-9]+) min')::int, 'order', o.id, 'name', o.customer_name, 'kitchen', k.name)
      from jsonb_array_elements(admin_alarms_v1()) a join orders o on o.id = (a ->> 'order_id')::uuid join kitchens k on k.id = o.kitchen_id where alarm_holds(a ->> 'kind', o)
    union all
    select 2, t.updated_at, jsonb_build_object('kind', 'stars', 'stars', least(t.food_score, t.rider_score), 'about', case when t.food_score <= 2 then 'food' else 'rider' end, 'order', o.id, 'name', o.customer_name, 'kitchen', k.name,
             'reason', (select r from unnest(w.reasons) r where r <> 'other' limit 1), 'dish', (select i ->> 'name' from jsonb_array_elements(o.items) i where (i ->> 'menu_item_id') = any (w.dishes::text[]) limit 1))
      from order_ratings t join orders o on o.id = t.order_id join kitchens k on k.id = o.kitchen_id left join order_words w on w.order_id = o.id and w.about = case when t.food_score <= 2 then 'food' else 'rider' end
     where (t.food_score <= 2 or t.rider_score <= 2) and t.updated_at > now() - interval '7 days' and not admin_answered(o.id, 'stars', t.updated_at)
    union all
    select 3, coalesce(o.delivered_at, o.updated_at), jsonb_build_object('kind', 'money', 'reason', o.money_due_reason, 'note', o.money_due_note, 'paise', o.total_paise, 'order', o.id, 'name', o.customer_name, 'kitchen', k.name)
      from orders o join kitchens k on k.id = o.kitchen_id
     where o.status = 'delivered' and o.money_due_reason is not null and o.paid_by is null and o.updated_at > now() - interval '30 days' and not admin_answered(o.id, 'money', null)
    union all
    select 4, r.updated_at, jsonb_build_object('kind', 'back_stuck', 'paise', r.amount_paise, 'order', o.id, 'name', o.customer_name, 'kitchen', k.name) from refunds r join orders o on o.id = r.order_id join kitchens k on k.id = o.kitchen_id where r.state = 'stuck'
    union all
    select 5, d.taken_at, jsonb_build_object('kind', 'photo', 'kitchen_id', d.kitchen_id, 'kitchen', k.name, 'object', d.object, 'at', ms(d.taken_at)) from kitchen_day_photos d join kitchens k on k.id = d.kitchen_id where d.day = india_day() and d.state = 'waiting') x;
  return jsonb_build_object('needs', v_needs, 'kitchens_open', (select count(*) from kitchens k where kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, now())),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kitchen_id', o.kitchen_id, 'kitchen', k.name, 'name', o.customer_name, 'status', o.status, 'total_paise', o.total_paise, 'at', ms(o.created_at), 'end', ms(coalesce(o.delivered_at, case when o.status = 'cancelled' then o.updated_at end)),
        'rider_id', o.rider_id, 'refused', o.refuse_code is not null or o.cancel_reason = 'refused_at_door') order by o.created_at desc)
      from (select * from orders where status not in ('delivered', 'cancelled') union all (select * from orders where status in ('delivered', 'cancelled') and created_at >= v_day order by created_at desc limit 500)) o join kitchens k on k.id = o.kitchen_id), '[]'),
    'done', (select count(*) from orders where status in ('delivered', 'cancelled') and created_at >= v_day));
end $$;
revoke all on function admin_orders_v1() from public, anon; grant execute on function admin_orders_v1() to authenticated;

-- 3 --
create function admin_order_v1(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders; t order_ratings;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into o from orders where id = p_order; if o.id is null then return null; end if;
  select * into t from order_ratings where order_id = o.id;
  return jsonb_build_object('id', o.id, 'status', o.status, 'items', o.items, 'bill', o.bill, 'total_paise', o.total_paise, 'at', ms(o.created_at), 'address', o.address, 'landmark', o.landmark, 'note', o.instructions,
    'name', o.customer_name, 'phone', o.customer_phone, 'pay', o.payment_method, 'paid_by', o.paid_by, 'paid_at', ms(o.paid_at), 'money_due_reason', case when o.paid_by is null then o.money_due_reason end, 'money_due_note', case when o.paid_by is null then o.money_due_note end,
    'cancelled_by', o.cancelled_by, 'cancel_reason', o.cancel_reason, 'cancel_code', o.cancel_code, 'cancelled_at', case when o.status = 'cancelled' then ms(coalesce((select max(created_at) from order_events where order_id = o.id and event = 'order.cancelled'), o.updated_at)) end,
    'refuse_code', o.refuse_code, 'refuse_note', o.refuse_note,
    'kitchen', (select jsonb_build_object('id', k.id, 'name', k.name, 'phone', k.phone) from kitchens k where k.id = o.kitchen_id),
    'rider', (select jsonb_build_object('id', r.user_id, 'name', r.name, 'phone', r.phone) from riders r where r.user_id = o.rider_id),
    'alarm', (select jsonb_build_object('kind', a ->> 'kind', 'mins', substring(a ->> 'fact' from '([0-9]+) min')::int) from jsonb_array_elements(admin_alarms_v1()) a where (a ->> 'order_id')::uuid = o.id and alarm_holds(a ->> 'kind', o) order by a ->> 'since' limit 1),
    'food', t.food_score, 'rider_stars', t.rider_score,
    'said', coalesce((select jsonb_object_agg(w.about, jsonb_build_object('reasons', w.reasons, 'words', w.words, 'photos', w.photos, 'dishes', (select coalesce(jsonb_agg(i ->> 'name'), '[]') from jsonb_array_elements(o.items) i where (i ->> 'menu_item_id') = any (w.dishes::text[])))) from order_words w where w.order_id = o.id), '{}'),
    'asks', jsonb_build_object('stars', coalesce(least(t.food_score, t.rider_score) <= 2 and not admin_answered(o.id, 'stars', t.updated_at), false), 'money', o.status = 'delivered' and o.money_due_reason is not null and o.paid_by is null),
    'back', (select jsonb_build_object('state', f.state, 'paise', f.amount_paise, 'by_hand', f.route = 'by_hand', 'at', ms(coalesce(f.done_at, f.created_at)), 'error', f.last_error) from refunds f where f.order_id = o.id order by f.id desc limit 1),
    'steps', coalesce((select jsonb_object_agg(replace(e.event, 'order.', ''), ms(e.at)) from (select event, min(created_at) as at from order_events where order_id = o.id group by event) e), '{}'));
end $$;
revoke all on function admin_order_v1(uuid) from public, anon; grant execute on function admin_order_v1(uuid) to authenticated;

-- 4 --
create function admin_money_back_v1(p_order uuid) returns jsonb   -- paid at the door: he has sent it from his own UPI app and says so. Paid online: the gateway sends it.
language plpgsql security definer set search_path = public as $$
declare o orders; p payments; v_id bigint; v_hand boolean;
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  select * into o from orders where id = p_order for update;
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  if exists (select 1 from refunds where order_id = o.id) then return jsonb_build_object('ok', false, 'error', 'already_done', 'message', 'The money went back already.'); end if;
  if o.status <> 'delivered' or o.paid_by is null or o.total_paise <= 0 then return jsonb_build_object('ok', false, 'error', 'nothing_paid', 'message', 'Nothing was paid for this order.'); end if;
  v_hand := o.paid_by <> 'online';
  if v_hand then
    insert into refunds (source, order_id, route, amount_paise, why) values ('door:' || o.id, o.id, 'by_hand', o.total_paise, 'the food was not right') returning id into v_id;
    update refunds set state = 'done', done_at = now(), updated_at = now() where id = v_id;   -- the step due to done writes the money log
  else
    select * into p from payments where order_id = o.id and status = 'paid' for update;
    if p.id is null then return jsonb_build_object('ok', false, 'error', 'nothing_paid', 'message', 'We see no payment for this order.'); end if;
    insert into refunds (source, order_id, payment_id, provider, provider_payment_id, route, amount_paise, why)
      values ('payment:' || p.id, o.id, p.id, p.provider, p.provider_payment_id, 'gateway', p.amount_paise, 'the food was not right');
    update payments set status = 'refund_due', updated_at = now() where id = p.id;
    perform money_call();
  end if;
  insert into admin_answers (order_id, kind, what, who) values (o.id, 'stars', 'money_back', auth.uid()) on conflict (order_id, kind) do update set what = excluded.what, who = excluded.who, at = now();
  update complaints set state = 'money_back', closed_at = now(), closed_by = auth.uid() where order_id = o.id;
  perform notice_put(o.session_id, 'customer', 'money_back', 'back:' || o.id, 'back', o.id, o.kitchen_id, jsonb_build_object('title', case when v_hand then 'Your money is back' else 'Your money comes back' end, 'said', 'x',
    'body', case when v_hand then 'We sent ' || rupees(o.total_paise) || ' to your UPI.' else rupees(o.total_paise) || ' in 5 to 7 days, the way you paid.' end, 'url', '/customer/?order_id=' || o.id), ms(now()));
  return jsonb_build_object('ok', true, 'by_hand', v_hand);
end $$;
revoke all on function admin_money_back_v1(uuid) from public, anon; grant execute on function admin_money_back_v1(uuid) to authenticated;

-- 5 --
create function kitchen_done(p_kitchen uuid) returns boolean language sql stable security definer set search_path = public as $$   -- nothing runs any more, and no rider holds its cash. How it was paid is written a moment after Delivered, so not known yet counts as cash
  select not exists (select 1 from orders where kitchen_id = p_kitchen and (status not in ('delivered', 'cancelled') or (status = 'delivered' and coalesce(paid_by, 'cash') = 'cash' and cash_handed_at is null and delivered_at > now() - interval '2 days'))) $$;
revoke all on function kitchen_done(uuid) from public, anon, authenticated;
create function admin_kitchen_leaves_v1(p_kitchen uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k kitchens;
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  select * into k from kitchens where id = p_kitchen for update;
  if k.id is null then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'This kitchen was not found.'); end if;
  if k.active then
    update kitchens set active = false, open = false, busy_until = null where id = k.id;
    insert into kitchen_active_log (kitchen_id, active, by_label) values (k.id, false, auth.jwt() ->> 'email');
  end if;
  delete from staff_invites where kitchen_id = k.id;
  if kitchen_done(k.id) then delete from kitchen_staff where kitchen_id = k.id; end if;
  return jsonb_build_object('ok', true, 'open_orders', (select count(*) from orders where kitchen_id = k.id and status not in ('delivered', 'cancelled')));
end $$;
revoke all on function admin_kitchen_leaves_v1(uuid) from public, anon; grant execute on function admin_kitchen_leaves_v1(uuid) to authenticated;
create function kitchen_let_go() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from kitchens where id = new.kitchen_id and not active) and kitchen_done(new.kitchen_id) then delete from kitchen_staff where kitchen_id = new.kitchen_id; end if;
  return null;
exception when others then raise warning 'kitchen_let_go: %', sqlerrm; return null;
end $$;
revoke all on function kitchen_let_go() from public, anon, authenticated;
create trigger zz_kitchen_let_go after update of status, paid_by, cash_handed_at on orders for each row when (new.status in ('delivered', 'cancelled') and (old.status is distinct from new.status or old.paid_by is distinct from new.paid_by or old.cash_handed_at is distinct from new.cash_handed_at)) execute function kitchen_let_go();

create or replace function tidy_v1() returns jsonb   -- each line alone: one that fails does not stop the others, and the watcher sees it
language plpgsql security definer set search_path = public as $$
declare v_done jsonb := '{}'; v_n bigint; r record;
begin
  for r in select * from (values
    ('job_history', 'delete from cron.job_run_details where end_time < now() - interval ''3 days'''),
    ('old_staff', 'delete from kitchen_staff s using kitchens k where k.id = s.kitchen_id and not k.active and kitchen_done(k.id)'),   -- a kitchen that left, when nobody brought its cash
    ('rider_places', 'delete from rider_pings where at < now() - interval ''30 days'''),   -- what the page Your location promises
    ('run_log', 'delete from run_log where created_at < now() - interval ''30 days'''),
    ('order_trace', 'delete from order_trace where at < now() - interval ''90 days'''),
    ('notices', 'delete from notices where created_at < now() - interval ''45 days'' and closed_at is not null'),   -- "how was it" looks 30 days back
    ('dead_phones', 'delete from notice_devices where dead_at < now() - interval ''30 days'' or seen_at < now() - interval ''400 days'''),
    ('codes_asked', 'delete from otp_asks where at < now() - interval ''2 days'''),
    ('old_queue', 'delete from push_jobs where created_at < now() - interval ''7 days'''),
    ('old_outbox', 'delete from push_outbox where created_at < now() - interval ''7 days'''),
    ('admin_log', 'delete from admin_log where at < now() - interval ''2 years''')) x(name, q) loop
    begin
      execute r.q; get diagnostics v_n = row_count; v_done := v_done || jsonb_build_object(r.name, v_n);
    exception when others then
      v_done := v_done || jsonb_build_object(r.name, sqlerrm);
      insert into job_runs as j (name, last_error, last_error_at) values ('tidy', left(r.name || ': ' || sqlerrm, 300), clock_timestamp()) on conflict (name) do update set last_error = excluded.last_error, last_error_at = excluded.last_error_at;
    end;
  end loop;
  insert into job_runs as j (name) values ('tidy') on conflict (name) do update set ran_at = clock_timestamp();
  return v_done;
end $$;


-- 6 --
create function rider_said_of(p_rider uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with upto as (select (date_trunc('day', (now() at time zone 'Asia/Kolkata') - interval '6 hours') + interval '6 hours') at time zone 'Asia/Kolkata' as at),
  r as (
    select o.id, t.rider_score as stars, w.reasons, w.words
    from upto, orders o join order_ratings t on t.order_id = o.id left join order_words w on w.order_id = o.id and w.about = 'rider' and w.updated_at <= (select at from upto)
    where o.rider_id = p_rider and o.status = 'delivered' and t.rider_score is not null and t.updated_at <= upto.at and t.updated_at > upto.at - interval '7 days'
      and (o.session_id !~ '^[0-9a-f-]{36}$' or chose(o.session_id::uuid, 'P6'))
  ), c as (select r.stars = 5 as loved, x as reason, count(*) as n from r, unnest(r.reasons) x where x <> 'other' group by 1, 2)
  select case when p_rider is null then null else jsonb_build_object(
    'orders', (select count(*) from r), 'rider', (select round(avg(stars), 1) from r),
    'loved', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc, reason) from c where loved), '[]'),
    'better', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc, reason) from c where not loved), '[]'),
    'words', coalesce((select jsonb_agg(jsonb_build_object('stars', stars, 'words', words, 'reasons', reasons)) from (   -- in no order that means anything
      select r.stars, regexp_replace(r.words, '[0-9०-९]{5,}', '…', 'g') as words, array(select x from unnest(r.reasons) x where x <> 'other') as reasons from r where r.stars = 5 and r.words is not null order by md5(r.id::text) limit 10) q), '[]')) end
$$;
revoke all on function rider_said_of(uuid) from public, anon, authenticated;
create or replace function rider_said_v1() returns jsonb language sql stable security definer set search_path = public as $$ select rider_said_of(auth.uid()) $$;
create function admin_rider_v1(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object('today', (select count(*) from orders where rider_id = p_user and status = 'delivered' and delivered_at >= india_day()::timestamp at time zone 'Asia/Kolkata'),
    'week', (select count(*) from orders where rider_id = p_user and status = 'delivered' and delivered_at > now() - interval '7 days'), 'said', rider_said_of(p_user));
end $$;
revoke all on function admin_rider_v1(uuid) from public, anon; grant execute on function admin_rider_v1(uuid) to authenticated;

-- 7 --
create function admin_numbers_v1(p_day date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_from timestamptz := p_day::timestamp at time zone 'Asia/Kolkata'; v_to timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (with o as (select * from orders where created_at >= v_from and created_at < v_to), d as (select * from o where status = 'delivered'),
    s as (select t.food_score, t.rider_score from order_ratings t join orders x on x.id = t.order_id where t.updated_at > v_to - interval '7 days' and t.updated_at < v_to and (x.session_id !~ '^[0-9a-f-]{36}$' or chose(x.session_id::uuid, 'P6')))
    select jsonb_build_object('day', p_day, 'cash_paise', (select coalesce(sum(total_paise), 0) from d where paid_by = 'cash'), 'orders', (select count(*) from o), 'delivered', (select count(*) from d),
      'live', (select count(*) from o where status not in ('delivered', 'cancelled')), 'cancelled', (select count(*) from o where status = 'cancelled'),
      -- on time: the rule of the morning's message, 10 minutes of grace
      'on_time', (select count(*) from d where arrive_by is not null and delivered_at <= arrive_by + interval '10 minutes'), 'timed', (select count(*) from d where arrive_by is not null and delivered_at is not null),
      'door_min', (select round(percentile_cont(0.5) within group (order by extract(epoch from delivered_at - created_at) / 60)) from d where delivered_at is not null),
      'food', (select round(avg(food_score), 1) from s), 'riders', (select round(avg(rider_score), 1) from s),
      'people', (select count(distinct session_id) from o), 'before', (select count(distinct o.session_id) from o where exists (select 1 from orders b where b.session_id = o.session_id and b.status = 'delivered' and b.created_at < v_from)),
      'kitchens', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'orders', (select count(*) from o where kitchen_id = k.id), 'delivered', (select count(*) from d where kitchen_id = k.id), 'cash_paise', (select coalesce(sum(total_paise), 0) from d where kitchen_id = k.id and paid_by = 'cash')) order by (select count(*) from o where kitchen_id = k.id) desc, k.name)
        from kitchens k where k.active or exists (select 1 from o where kitchen_id = k.id)), '[]')));
end $$;
revoke all on function admin_numbers_v1(date) from public, anon; grant execute on function admin_numbers_v1(date) to authenticated;

-- 8 --
create function admin_working_v1() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object('stopped_at', ms(orders_stopped_since()), 'wrong', system_ok_v1() -> 'wrong',
    -- from the order to the first ring that left, the last 20 rung orders
    'reach_s', (select round(percentile_cont(0.5) within group (order by x.s)) from (select extract(epoch from n.told_at - o.created_at) as s from orders o join lateral (select min(told_at) as told_at from notices where kitchen_id = o.kitchen_id and kind = 'kitchen_ring' and told_at >= o.created_at and told_at < o.created_at + interval '10 minutes') n on n.told_at is not null
                 where o.created_at > now() - interval '7 days' order by o.created_at desc limit 20) x),
    'kitchens', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'phone', k.phone, 'open', kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, now()), 'phones', d.n, 'seen', ms(d.seen), 'beats', coalesce(d.beats, false)) order by k.name)
      from kitchens k cross join lateral (select count(*) as n, max(v.seen_at) as seen, bool_or(v.beats) as beats from kitchen_staff s join notice_devices v on v.person = s.user_id::text and v.app = 'kitchen' and v.dead_at is null where s.kitchen_id = k.id) d
      where k.active and not k.synthetic), '[]'));
end $$;
revoke all on function admin_working_v1() from public, anon; grant execute on function admin_working_v1() to authenticated;

-- CR-0132: "Off is sold out for today. Back tomorrow." holds for the admin's switch too: whoever turns a dish off, it is back the next day. To take a dish away for good there is Delete.
create or replace function menu_ran_out() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.available then new.ran_out_at := null;
  elsif old.available then new.ran_out_at := now();
  else new.ran_out_at := old.ran_out_at; end if;
  return new;
end $$;

-- One way to write an amount, on the screen and in a message: ₹1,840 and ₹1,84,000 (app/src/lib/money.ts has the same).
create or replace function rupees(p integer) returns text language sql immutable as $$ select '₹' || to_char(p / 100.0, case when p % 100 = 0 then 'FM99,99,99,990' else 'FM99,99,99,990.00' end) $$;
