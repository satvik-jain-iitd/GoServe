-- Include real-time eta_min from order_tracking in push_job_v2 for native FCM notifications.
create or replace function push_job_v2(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  o orders;
  v_eta integer;
begin
  select * into o from orders where id = p_order;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  if o.status not in ('delivered', 'cancelled') then
    select t.eta_min into v_eta from order_tracking t where t.order_id = o.id;
  end if;
  return jsonb_build_object(
    'ok', true,
    'status', o.status,
    'eta_min', v_eta,
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('platform', platform, 'token', token)), '[]'::jsonb) from push_devices where session_id = o.session_id)
  );
end $$;
