-- QA call (1 Dec 2026): the admin sees the open order alarms at the top of Orders, one fact each. admin_alarms_v1() returns them, oldest first: the order, the kind, the kitchen and one plain line
-- ("Not accepted 12 min", "No rider 6 min", "Slow: 2x ride", "Rider phone quiet 2 min"). Admins only (the same is_admin() check as the other admin functions). Nothing for the customer.
create function admin_alarms_v1() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_eta jsonb := eta_rules();
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('order_id', x.order_id, 'kind', x.kind, 'kitchen_id', x.kitchen_id, 'since', x.created_at,
             'fact', case x.kind
               when 'not_accepted' then 'Not accepted ' || x.mins || ' min'
               when 'no_rider' then 'No rider ' || x.mins || ' min'
               when 'no_ping' then 'Rider phone quiet ' || x.mins || ' min'
               else 'Slow: ' || x.slow || 'x ride' end) order by x.created_at, x.order_id)
    from (
      select a.order_id, a.kind, a.created_at, o.kitchen_id,
             floor(extract(epoch from now() - case a.kind
               when 'not_accepted' then o.created_at
               when 'no_rider' then coalesce((select max(e.created_at) from order_events e where e.order_id = o.id and e.event = 'order.ready'), o.updated_at)
               when 'no_ping' then coalesce(r.located_at, o.updated_at)
               else coalesce((select max(e.created_at) from order_events e where e.order_id = o.id and e.event = 'order.picked_up'), o.updated_at) end) / 60)::int as mins,
             round(coalesce(extract(epoch from now() - coalesce((select max(e.created_at) from order_events e where e.order_id = o.id and e.event = 'order.picked_up'), o.updated_at)) / 60
               / nullif(distance_m(k.lat, k.lng, coalesce(o.drop_lat, d.lat), coalesce(o.drop_lng, d.lng)) * (v_eta ->> 'detour')::numeric / (v_eta ->> 'speed_m_min')::numeric, 0), 0)::numeric, 1) as slow
        from order_alarms a join orders o on o.id = a.order_id
        join kitchens k on k.id = o.kitchen_id
        left join pin_points d on d.pin = o.pin_code
        left join riders r on r.user_id = o.rider_id
       where a.resolved_at is null
    ) x
  ), '[]'::jsonb);
end $$;
revoke all on function admin_alarms_v1() from public, anon;
grant execute on function admin_alarms_v1() to authenticated;
