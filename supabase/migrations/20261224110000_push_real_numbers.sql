-- Repair (owner's yes, 24 Dec 2026): the call button on the phone's order card never dials a stranger.
-- Before: push_job_v2 sent no rider's phone at Food is ready, and the Android app on Google Play fills an empty number with +919876543210, a made-up one.
-- Now a running order always goes out with a number that is ours, when there is one:
--   while it is cooked: the kitchen's phone; from Food is ready: the rider's phone once he has the order; when that number is missing, the support phone of the admin settings.
-- `call` says whose number it is (kitchen, rider, support), so a newer app writes the true word on the button. It is null when there is no number: then a newer app draws no button.
-- The rider's own number still goes out only while the order is out for delivery or at the door, as in story 1896.
-- The app's own made-up number is taken out in the same change (OrderNotificationHelper.java); phones that have the old app are helped by this file, if the support phone is filled in.
--
-- UNDO (one step, run by hand, never by this file): put push_job_v2 back as in 20261202100000_push_job_card_fields.sql, then drop function push_real_numbers_on_v1();
create or replace function push_real_numbers_on_v1() returns boolean
language sql immutable set search_path = public as $$ select true $$;
revoke all on function push_real_numbers_on_v1() from public, anon, authenticated;
grant execute on function push_real_numbers_on_v1() to service_role;

create or replace function push_job_v2(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  o orders;
  v_eta integer;
  v_status text;
  v_running boolean;
  v_kitchen text;
  v_kphone text;
  v_rphone text;
  v_support text;
  v_call text;
begin
  select * into o from orders where id = p_order;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  v_running := o.status not in ('delivered', 'cancelled');
  if v_running then
    select t.eta_min into v_eta from order_tracking t where t.order_id = o.id;
    v_support := nullif(trim(support_phone()), '');
  end if;
  v_status := case when o.status = 'out_for_delivery' and exists (select 1 from order_events e where e.order_id = o.id and e.event = 'order.arriving') then 'arriving' else o.status end;
  select k.name, case when v_running then nullif(trim(k.phone), '') end into v_kitchen, v_kphone from kitchens k where k.id = o.kitchen_id;
  if v_status in ('out_for_delivery', 'arriving') then
    select nullif(trim(r.phone), '') into v_rphone from riders r where r.user_id = o.rider_id;
  end if;
  if v_status in ('ready', 'out_for_delivery', 'arriving') then
    v_call := case when v_rphone is not null then 'rider' when v_support is not null then 'support' end;
    v_rphone := coalesce(v_rphone, v_support);
  elsif v_running then
    v_call := case when v_kphone is not null then 'kitchen' when v_support is not null then 'support' end;
    v_kphone := coalesce(v_kphone, v_support);
  end if;
  return jsonb_build_object(
    'ok', true,
    'status', v_status,
    'eta_min', v_eta,
    'kitchen', v_kitchen,
    'kitchen_phone', v_kphone,
    'rider_phone', v_rphone,
    'call', v_call,
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('platform', platform, 'token', token)), '[]'::jsonb) from push_devices where session_id = o.session_id)
  );
end $$;
revoke all on function push_job_v2(uuid) from public, anon, authenticated;
grant execute on function push_job_v2(uuid) to service_role;
