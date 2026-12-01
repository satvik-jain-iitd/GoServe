-- Story #1896 (epic #313): the Android order card draws the kitchen's name, the kitchen's phone and, once a rider has the order, the rider's phone.
-- push_job_v2 (the Edge Function's one read) now also answers kitchen, kitchen_phone and rider_phone. The function sends them in the push message; "line" is the function's own words for the status.
-- 1) kitchen: the kitchen's name, always.
-- 2) kitchen_phone: the kitchen's phone, while the order is running (null once it is delivered or cancelled).
-- 3) rider_phone: the rider's phone, only while the order is out for delivery or arriving; null before a rider has it and after it is done.
-- No distance, no clock time and no door PIN: no such data exists on an order (orders.pin_code is the postal code, not a door PIN).
-- A probe, push_job_card_fields_on_v1(), also names this file for prod_backend_v2.py (one object per v2 file).
--
-- UNDO (one step, run by hand, never by this file): put push_job_v2 back as in 20261201110000_push_arriving_fcm.sql, then
--   drop function push_job_card_fields_on_v1();
create function push_job_card_fields_on_v1() returns boolean
language sql immutable set search_path = public as $$ select true $$;
revoke execute on function push_job_card_fields_on_v1() from public, anon, authenticated;
grant execute on function push_job_card_fields_on_v1() to service_role;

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
begin
  select * into o from orders where id = p_order;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  v_running := o.status not in ('delivered', 'cancelled');
  if v_running then
    select t.eta_min into v_eta from order_tracking t where t.order_id = o.id;
  end if;
  v_status := case when o.status = 'out_for_delivery' and exists (select 1 from order_events e where e.order_id = o.id and e.event = 'order.arriving') then 'arriving' else o.status end;
  select k.name, case when v_running then k.phone end into v_kitchen, v_kphone from kitchens k where k.id = o.kitchen_id;
  if v_status in ('out_for_delivery', 'arriving') then
    select r.phone into v_rphone from riders r where r.user_id = o.rider_id;
  end if;
  return jsonb_build_object(
    'ok', true,
    'status', v_status,
    'eta_min', v_eta,
    'kitchen', v_kitchen,
    'kitchen_phone', v_kphone,
    'rider_phone', v_rphone,
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('platform', platform, 'token', token)), '[]'::jsonb) from push_devices where session_id = o.session_id)
  );
end $$;
