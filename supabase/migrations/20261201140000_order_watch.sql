-- Slice (d) of the QA fix train (items 1, 3, 21 to 24): a watcher that runs every minute and looks at the live orders.
--   not_accepted  the kitchen has not accepted after 10 minutes: an alarm row. After 30 minutes the order is cancelled through cancel_order_core, the same body as a person's cancel (cancelled_by admin so the customer reads GoServe's words, the event actor is system).
--   no_rider      food Ready and no rider for 5 minutes: an alarm row and the dispatch runs again, every minute until a rider takes it.
--   slow          picked up and past dispatch_rules.slow_ratio (2) times the ride time: an alarm row.
--   no_ping       out for delivery and no place from the rider for dispatch_rules.ping_max_s (90) seconds: an alarm row.
-- An alarm is one row per order and kind (order_alarms). The admin and kitchen screens that show them come in their own commit, after the owner sees the frames.
-- Dev first. Prod needs the owner's yes. The customer is told only facts (rule 32): the cancel says the kitchen did not accept.
-- One cancel, two callers. The body of cancel_order's last step (the status change and the order.cancelled event) lives here, with no check of who asks: cancel_order checks the person, the watcher is the system.
create function cancel_order_core(p_order uuid, p_cancelled_by text, p_reason text, p_event_actor text default null) returns orders
language plpgsql security definer set search_path = public as $$
declare
  v orders;
begin
  update orders set status = 'cancelled', cancel_reason = p_reason, cancelled_by = p_cancelled_by where id = p_order returning * into v;
  insert into order_events (order_id, kitchen_id, session_id, event, actor, reason)
  values (v.id, v.kitchen_id, v.session_id, 'order.cancelled', coalesce(p_event_actor, p_cancelled_by), case when p_cancelled_by = 'admin' then p_reason end);
  return v;
end $$;
revoke all on function cancel_order_core(uuid, text, text, text) from public, anon, authenticated;

create or replace function cancel_order(p_order uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v orders;
  v_actor text;
  v_reason text := nullif(trim(p_reason), '');
begin
  select * into v from orders where id = p_order for update;
  if v.id is null then
    raise exception 'order_not_found';
  end if;
  v_actor := cancel_actor(v.session_id, v.kitchen_id, v_reason);
  if v_actor is null then
    raise exception 'not_allowed';
  end if;
  if v_actor = 'admin' then
    if v.status = 'cancelled' then raise exception 'already_done'; end if;
    if v.status = 'delivered' then raise exception 'already_delivered'; end if;
    if v_reason is null then raise exception 'reason_required'; end if;
    if char_length(v_reason) > 200 then raise exception 'reason_too_long'; end if;
  else
    if v.status not in ('placed', 'accepted') then
      raise exception 'cannot_cancel: %', v.status;
    end if;
    if v_actor <> 'customer' and v_reason is null then
      raise exception 'reason_required';
    end if;
  end if;
  v := cancel_order_core(v.id, v_actor, v_reason);
  return jsonb_build_object('order', to_jsonb(v));
end $$;
revoke execute on function cancel_order(uuid, text) from public, anon;
grant execute on function cancel_order(uuid, text) to authenticated;

create table order_alarms (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders (id) on delete cascade,
  kind text not null check (kind in ('not_accepted', 'no_rider', 'slow', 'no_ping')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (order_id, kind)
);
alter table order_alarms enable row level security;
revoke all on order_alarms from public, anon, authenticated;

create function order_watch_v2() returns jsonb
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
  for v_o in select * from orders where status = 'placed' and created_at < now() - interval '30 minutes' loop
    perform cancel_order_core(v_o.id, 'admin', 'The kitchen did not answer in 30 minutes.', 'system');   -- the same cancel as a person's, the event actor says system
    v_cancelled := v_cancelled + 1;
  end loop;
  -- 24: not accepted in 10 minutes.
  insert into order_alarms (order_id, kind) select id, 'not_accepted' from orders where status = 'placed' and created_at < now() - interval '10 minutes' on conflict do nothing;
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
select cron.schedule('goserve-order-watch', '* * * * *', 'select public.order_watch_v2()');   -- a named job is replaced, so this file can run twice
