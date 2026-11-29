-- Phase 1 Push Notification Fixes:
-- 1. push_latest() returns status-based verb titles so iOS WebKit does not render "GoServe from GoServe".
-- 2. save_push() allows guest customers to register push subscriptions using p_session when auth.uid() is null.

alter table push_subscriptions add column if not exists session_id text;
alter table push_subscriptions alter column user_id drop not null;

create or replace function push_latest(p_endpoint text) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub push_subscriptions%rowtype;
  v_status text;
  v_order uuid;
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

  v_title := case v_status
    when 'placed' then 'Order Placed'
    when 'accepted' then 'Order Accepted'
    when 'preparing' then 'Food Cooking'
    when 'ready' then 'Order Ready'
    when 'out_for_delivery' then 'On The Way'
    when 'delivered' then 'Order Delivered'
    else 'Order Update'
  end;

  return jsonb_build_object(
    'title', v_title,
    'status', v_status,
    'order_id', v_order,
    'body', coalesce(
      case v_status
        when 'placed' then 'Your order has been placed.'
        when 'accepted' then 'The kitchen has accepted your order.'
        when 'preparing' then 'Your food is being prepared.'
        when 'ready' then 'Your order is ready.'
        when 'out_for_delivery' then 'Your order is on the way.'
        when 'delivered' then 'Your order has been delivered.'
        else 'Your order has an update.'
      end,
      'Your order has an update.'
    )
  );
end;
$$;

revoke execute on function push_latest(text) from public;
grant execute on function push_latest(text) to anon, authenticated;

create or replace function save_push(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_session text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null and (p_session is null or length(trim(p_session)) = 0) then
    raise exception 'invalid_request';
  end if;

  insert into push_subscriptions (user_id, session_id, endpoint, p256dh, auth)
  values (v_uid, nullif(trim(p_session), ''), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
  set user_id = coalesce(excluded.user_id, push_subscriptions.user_id),
      session_id = coalesce(excluded.session_id, push_subscriptions.session_id),
      p256dh = excluded.p256dh,
      auth = excluded.auth;
end;
$$;

revoke execute on function save_push(text, text, text, text) from public;
grant execute on function save_push(text, text, text, text) to anon, authenticated;
