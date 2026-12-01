-- Include rounded-up ETA minutes in push_latest() title for iOS Safari PWA notifications.
create or replace function push_latest(p_endpoint text) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub push_subscriptions%rowtype;
  v_status text;
  v_order uuid;
  v_eta integer;
  v_title text;
begin
  select * into v_sub from push_subscriptions where endpoint = p_endpoint;
  if not found then
    return jsonb_build_object('title', 'Order Update', 'body', 'Your order has an update.');
  end if;

  select id, status into v_order, v_status
  from orders
  where customer_id = v_sub.user_id
  order by created_at desc
  limit 1;

  if v_order is not null and v_status not in ('delivered', 'cancelled') then
    select ceil(t.eta_min)::int into v_eta from order_tracking t where t.order_id = v_order;
  end if;

  v_title := case v_status
    when 'placed' then 'Order Placed'
    when 'accepted' then 'Order Accepted'
    when 'preparing' then 'Food Cooking'
    when 'ready' then 'Order Ready'
    when 'out_for_delivery' then 'On The Way'
    when 'delivered' then 'Order Delivered'
    when 'cancelled' then 'Order Cancelled'
    else 'Order Update'
  end;

  if coalesce(v_eta, 0) > 0 then
    v_title := v_eta || ' min • ' || v_title;
  end if;

  return jsonb_build_object(
    'title', v_title,
    'status', v_status,
    'order_id', v_order,
    'eta_min', v_eta,
    'body', coalesce(
      case v_status
        when 'placed' then 'Your order has been placed.'
        when 'accepted' then 'The kitchen has accepted your order.'
        when 'preparing' then 'Your food is being prepared.'
        when 'ready' then 'Your order is ready.'
        when 'out_for_delivery' then 'Your order is on the way.'
        when 'delivered' then 'Your order has been delivered.'
        when 'cancelled' then 'Your order was cancelled.'
        else 'Your order has an update.'
      end,
      'Your order has an update.'
    )
  );
end;
$$;
