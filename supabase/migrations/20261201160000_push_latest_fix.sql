-- QA 1 Dec: push_latest has read orders.customer_id since 20261129223000 (and 20261129105500), a column orders does not have (the owner of an order is session_id), so every web push
-- text fetch for a subscribed phone errored, on dev and on prod. This puts back the body of 20261124210000 (kitchen_open, door_check, arriving, decline words, the session's newest order)
-- and keeps the one wish of the 29 Nov version: the ETA minutes lead the title and travel as eta_min. An unknown endpoint gives null again.
create or replace function push_latest(p_endpoint text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_session text;
  v_status text;
  v_rider text;
  v_order uuid;
  v_row push_outbox;
  v_kitchen text;
  v_by text;
  v_why text;
  v_kname text;
  v_eta integer;
  v_title text;
begin
  select session_id into v_session from push_subscriptions where endpoint = p_endpoint;
  if v_session is null then
    return null;
  end if;
  select * into v_row from push_outbox where session_id = v_session and kind = 'kitchen_open' and shown_at is null and created_at > now() - interval '15 minutes'
    order by id desc limit 1;
  if found then
    update push_outbox set shown_at = now() where id = v_row.id;
    select name into v_kitchen from kitchens where id = v_row.kitchen_id;
    return jsonb_build_object('title', 'GoServe', 'status', 'open', 'order_id', 'kitchen-' || v_row.kitchen_id, 'body', coalesce(v_kitchen, 'The kitchen') || ' is open. Order now.');
  end if;
  select o.id, o.status, r.name, o.cancelled_by, o.cancel_reason, k.name into v_order, v_status, v_rider, v_by, v_why, v_kname from orders o left join riders r on r.user_id = o.rider_id left join kitchens k on k.id = o.kitchen_id where o.session_id = v_session order by o.created_at desc limit 1;
  if v_status is null then
    return null;
  end if;
  if v_status = 'out_for_delivery' and exists (select 1 from push_outbox where order_id = v_order and status = 'door_check') then
    return jsonb_build_object('title', 'GoServe', 'status', 'door_check', 'order_id', v_order, 'body', push_door_words());
  end if;
  if v_status = 'out_for_delivery' and exists (select 1 from order_events where order_id = v_order and event = 'order.arriving') then
    return jsonb_build_object('title', 'GoServe', 'status', 'arriving', 'order_id', v_order, 'body', 'Your rider is at your door.');
  end if;
  if v_status = 'cancelled' and v_by = 'kitchen' and push_decline_words(v_kname, v_why) is not null then
    return jsonb_build_object('title', 'GoServe', 'status', 'cancelled', 'order_id', v_order, 'body', push_decline_words(v_kname, v_why));
  end if;
  if v_status not in ('delivered', 'cancelled') then
    select ceil(t.eta_min)::int into v_eta from order_tracking t where t.order_id = v_order;
  end if;
  v_title := case when coalesce(v_eta, 0) > 0 then v_eta || ' min • ' else '' end || 'GoServe';   -- the minutes lead the title (the 29 Nov wish, for the iPhone's lock screen)
  return jsonb_build_object('title', v_title, 'status', v_status, 'order_id', v_order, 'eta_min', v_eta, 'body', case v_status
    when 'placed' then 'Your order is placed.'
    when 'accepted' then 'The kitchen accepted your order.'
    when 'preparing' then 'Your order is being cooked.'
    when 'ready' then 'Your order is ready.'
    when 'out_for_delivery' then case when coalesce(trim(v_rider), '') <> '' then trim(v_rider) || ' has picked up your order.' else 'Your order is on the way.' end
    when 'delivered' then 'Your order was delivered.'
    when 'cancelled' then 'Your order was cancelled.'
    else 'Your order has an update.' end);
end $$;
