-- The kitchen's ring (owner's yes, 24 Dec 2026). Three things that were wrong:
-- 1) The kitchen rang when the order was written, not when it could be accepted. An online order that is not paid yet rang, and Accept was refused (awaiting_payment).
-- 2) With the installed kitchen app closed nothing came: an alert was queued only for a staff member with a web subscription. The native kitchen app saves its Firebase token
--    in push_devices (POST /push/register), and no code read it for a kitchen alert. (goserve-native, FND-0151; the message keys are the ones its prompt asks for.)
-- 3) An alert that waited (a retry, a phone without internet) could ring for an order that somebody had answered already.
-- What this file does:
--   kitchen_can_accept(order)    placed, and paid when it is an online order: the same rule as Accept in act_on_order.
--   kitchen_waits_since(order)   when the kitchen's clock starts: placed for cash, paid for an online order (placed, while it is not paid).
--   kitchen_alert_enqueue        one row per staff member with a web subscription or an Android token.
--   kitchen_alert_on_order       the moment the order can be accepted: 'new' ('renew' when it rang before, for example cash, then online, then paid).
--                                The moment it cannot any more (answered, cancelled, waiting for a payment): 'done', to Android phones only, so a ringing phone stops. A browser cannot take an alert back, so it gets none.
--   kitchen_alert_again_v1       the one reminder after 10 minutes, on the same clock.
--   push_web_job_v2              a kitchen row also answers the staff member's Android tokens and the message for them. A row whose moment has passed is closed and nothing is sent.
--   order_watch_v2               the alarm at 10 minutes and the end at 30 use the same clock. The body is else that of 20261201140000.
-- The message has the short order number and the count of items: no money, no name, no phone number.
--
-- UNDO (one step, run by hand, never by this file): put kitchen_alert_enqueue, kitchen_alert_on_order (and its trigger, after insert), kitchen_alert_again_v1 and push_web_job_v2 back as in
-- 20261201150000_kitchen_alert.sql and order_watch_v2 as in 20261201140000_order_watch.sql, then drop function kitchen_waits_since(orders), kitchen_can_accept(orders).
create or replace function kitchen_can_accept(o orders) returns boolean
language sql immutable set search_path = public as $$
  select o.status = 'placed' and (o.payment_method is distinct from 'online' or o.paid_at is not null)
$$;
create or replace function kitchen_waits_since(o orders) returns timestamptz
language sql immutable set search_path = public as $$
  select case when o.payment_method = 'online' then coalesce(o.paid_at, o.created_at) else o.created_at end
$$;
revoke all on function kitchen_can_accept(orders) from public, anon, authenticated;
revoke all on function kitchen_waits_since(orders) from public, anon, authenticated;
grant execute on function kitchen_can_accept(orders) to service_role;
grant execute on function kitchen_waits_since(orders) to service_role;

create or replace function kitchen_alert_enqueue(p_order uuid, p_status text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  r record;
  n integer := 0;
begin
  select * into o from orders where id = p_order;
  if o.id is null then return 0; end if;
  for r in select distinct s.user_id::text as sid from kitchen_staff s where s.kitchen_id = o.kitchen_id
      and (exists (select 1 from push_devices d where d.session_id = s.user_id::text and d.platform = 'android')
           or (p_status <> 'done' and exists (select 1 from push_subscriptions p where p.session_id = s.user_id::text))) loop
    -- 'new' and 'again' go once per order and person. 'renew' and 'done' follow a change of the order, and the change itself happens once.
    if p_status in ('renew', 'done') or not exists (select 1 from push_outbox x where x.order_id = o.id and x.kind = 'kitchen_alert' and x.status = p_status and x.session_id = r.sid) then
      insert into push_outbox (order_id, session_id, status, kind, kitchen_id) values (o.id, r.sid, p_status, 'kitchen_alert', o.kitchen_id);
      n := n + 1;
    end if;
  end loop;
  if n > 0 then perform trace_write(o.id, 'db', 'push_queued', 'kitchen_' || p_status, n || ' staff phone(s)', null); end if;
  return n;
end $$;
revoke all on function kitchen_alert_enqueue(uuid, text) from public, anon, authenticated;

create or replace function kitchen_alert_on_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_was boolean := false;
  v_is boolean := kitchen_can_accept(new);
begin
  if tg_op = 'UPDATE' then v_was := kitchen_can_accept(old); end if;
  if v_is = v_was then return new; end if;
  begin
    perform kitchen_alert_enqueue(new.id, case when not v_is then 'done'
      when exists (select 1 from push_outbox x where x.order_id = new.id and x.kind = 'kitchen_alert' and x.status = 'new') then 'renew' else 'new' end);
  exception when others then
    null;   -- an alert must never stop an order
  end;
  return new;
end $$;
revoke all on function kitchen_alert_on_order() from public, anon, authenticated;
drop trigger orders_kitchen_alert on orders;
create trigger orders_kitchen_alert after insert or update of status, payment_method, paid_at on orders for each row execute function kitchen_alert_on_order();

create or replace function kitchen_alert_again_v1() returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in select x.id from orders x where kitchen_can_accept(x) and kitchen_waits_since(x) <= now() - interval '10 minutes' and kitchen_waits_since(x) > now() - interval '2 hours' loop
    n := n + kitchen_alert_enqueue(r.id, 'again');
  end loop;
  return n;
end $$;
revoke all on function kitchen_alert_again_v1() from public, anon, authenticated;

create or replace function push_web_job_v2(p_outbox bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r push_outbox;
  v_subs jsonb;
  v_devices jsonb;
  v_can boolean;
begin
  select * into r from push_outbox where id = p_outbox and sent_at is null and dead_at is null and taken_at is null for update;
  if r.id is null then return jsonb_build_object('ok', true, 'done', true, 'subscriptions', '[]'::jsonb); end if;
  update push_outbox set taken_at = now() where id = r.id;
  if r.kind = 'kitchen_alert' then
    select kitchen_can_accept(o) into v_can from orders o where o.id = r.order_id;
    if coalesce(v_can, false) = (r.status = 'done') then   -- somebody answered before this ring left, or it waits again before this stop left
      update push_outbox set sent_at = now() where id = r.id;
      perform trace_write(r.order_id, 'db', 'push_skipped', 'kitchen_' || r.status, 'the moment had passed', null);
      return jsonb_build_object('ok', true, 'done', true, 'subscriptions', '[]'::jsonb);
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
             'message', jsonb_build_object('title', 'GoServe Kitchen', 'status', 'kitchen_' || r.status, 'order_id', r.order_id, 'url', '/kitchen/', 'body', kitchen_alert_words(r.order_id, r.status = 'again'))) order by s.id), '[]'::jsonb)
      into v_subs from push_subscriptions s where s.session_id = r.session_id and r.status <> 'done';
    select coalesce(jsonb_agg(jsonb_build_object('platform', d.platform, 'token', d.token) order by d.id), '[]'::jsonb)
      into v_devices from push_devices d where d.session_id = r.session_id and d.platform = 'android';
    return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', v_subs, 'devices', v_devices,
      'device_message', jsonb_build_object('kind', 'kitchen_alert', 'status', case r.status when 'renew' then 'new' else r.status end, 'order_id', r.order_id, 'title', 'GoServe Kitchen', 'url', '/kitchen/',
        'body', case when r.status = 'done' then 'Order #' || left(r.order_id::text, 8) || ' does not wait any more.' else kitchen_alert_words(r.order_id, r.status = 'again') end));
  end if;
  if exists (select 1 from push_devices d where d.session_id = r.session_id and d.platform = 'android') then
    return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', '[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'message', push_latest(s.endpoint)) order by s.id), '[]'::jsonb)
    into v_subs from push_subscriptions s where s.session_id = r.session_id;
  return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', v_subs);
end $$;
revoke all on function push_web_job_v2(bigint) from public, anon, authenticated;
grant execute on function push_web_job_v2(bigint) to service_role;

create or replace function order_watch_v2() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_rules jsonb := coalesce((select value from params where session_id = 'global' and key = 'dispatch_rules' order by version desc limit 1), '{}'::jsonb);
  v_slow numeric := coalesce((v_rules ->> 'slow_ratio')::numeric, 2);
  v_ping integer := coalesce((v_rules ->> 'ping_max_s')::integer, 90);
  v_eta jsonb := eta_rules();
  v_o orders;
  v_cancelled integer := 0;
  v_alarms integer := 0;
  v_n integer;
begin
  -- 24: not accepted in 30 minutes, the order is cancelled.
  -- The clock starts when the kitchen can say yes: at once for cash, at the payment for an online order. One that was never paid ends after 30 minutes too, with its own true reason.
  for v_o in select * from orders x where x.status = 'placed' and kitchen_waits_since(x) < now() - interval '30 minutes' loop
    perform cancel_order_core(v_o.id, 'admin', case when kitchen_can_accept(v_o) then 'The kitchen did not answer in 30 minutes.' else 'The payment was not finished in 30 minutes.' end, 'system');   -- the same cancel as a person's, the event actor says system
    v_cancelled := v_cancelled + 1;
  end loop;
  -- 24: not accepted in 10 minutes.
  insert into order_alarms (order_id, kind) select x.id, 'not_accepted' from orders x where kitchen_can_accept(x) and kitchen_waits_since(x) < now() - interval '10 minutes' on conflict do nothing;
  get diagnostics v_n = row_count; v_alarms := v_alarms + v_n;
  -- 21: Ready and no rider for 5 minutes. The dispatch runs again for each of them.
  for v_o in select x.* from orders x where x.status = 'ready' and x.rider_id is null
      and (select max(e.created_at) from order_events e where e.order_id = x.id and e.event = 'order.ready') < now() - interval '5 minutes' loop
    insert into order_alarms (order_id, kind) values (v_o.id, 'no_rider') on conflict do nothing;
    get diagnostics v_n = row_count; v_alarms := v_alarms + v_n;
    begin perform dispatch_order_db(v_o.id); exception when others then null; end;   -- the watcher must never stop on one order
  end loop;
  -- 22: picked up and past slow_ratio times the ride time (kitchen to the drop point).
  insert into order_alarms (order_id, kind)
  select o.id, 'slow' from orders o join kitchens k on k.id = o.kitchen_id left join pin_points d on d.pin = o.pin_code
   where o.status = 'out_for_delivery' and k.lat is not null and coalesce(o.drop_lat, d.lat) is not null
     and (select max(e.created_at) from order_events e where e.order_id = o.id and e.event = 'order.picked_up')
         + make_interval(secs => v_slow * 60 * distance_m(k.lat, k.lng, coalesce(o.drop_lat, d.lat), coalesce(o.drop_lng, d.lng)) * (v_eta ->> 'detour')::numeric / (v_eta ->> 'speed_m_min')::numeric) < now()
  on conflict do nothing;
  get diagnostics v_n = row_count; v_alarms := v_alarms + v_n;
  -- 23: out for delivery and no place from the rider for ping_max_s seconds.
  insert into order_alarms (order_id, kind)
  select o.id, 'no_ping' from orders o join riders r on r.user_id = o.rider_id
   where o.status = 'out_for_delivery' and coalesce(r.located_at, o.updated_at) < now() - make_interval(secs => v_ping)
  on conflict do nothing;
  get diagnostics v_n = row_count; v_alarms := v_alarms + v_n;
  -- An alarm ends when its cause is gone.
  update order_alarms a set resolved_at = now() from orders o
   where a.order_id = o.id and a.resolved_at is null
     and (o.status in ('delivered', 'cancelled') or (a.kind = 'not_accepted' and o.status <> 'placed') or (a.kind = 'no_rider' and (o.rider_id is not null or o.status <> 'ready')));
  return jsonb_build_object('cancelled', v_cancelled, 'alarms', v_alarms);
end $$;
revoke all on function order_watch_v2() from public, anon, authenticated;
grant execute on function order_watch_v2() to service_role;
