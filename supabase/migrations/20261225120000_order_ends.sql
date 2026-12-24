-- The review of 24 Dec 2026: how an order ends, and how its rider is changed. Each fault was shown on a real database before the repair (scripts/test_order_ends.py).
-- 1) The minute job read "still placed", waited for the cook's tap and then cancelled anyway: the cook saw "ok", the customer saw cancelled. Now it locks and looks again.
-- 2) One order with bad data stopped the whole job, so no other order was ended or alarmed. Now each order stands alone.
-- 3) A rider who was named and never came was noticed by nobody and could not be replaced. Now his order goes back after 8 minutes with a quiet phone, with a NEW pickup code
--    (he knows the old one), another rider is looked for, and the admin sees it. rider_change_v1 does the same by hand for the kitchen and the admin.
-- 4) A customer could confirm an order that stood in the kitchen; then nobody could write down the cash.
-- 5) "Not delivered" tapped again after a lost answer said an error though it was saved. A cook's reason had no longest length.
-- Names and answers stay as they were, so the apps in the field keep working.

alter table order_alarms drop constraint order_alarms_kind_check;
alter table order_alarms add constraint order_alarms_kind_check check (kind in ('not_accepted', 'no_rider', 'slow', 'no_ping', 'rider_quiet'));

-- The order leaves its rider, before pickup only. The one place that does it.
create function rider_release(p_order uuid, p_actor text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v orders; v_code text; v_was uuid;
begin
  select * into v from orders where id = p_order for update;
  v_was := v.rider_id;
  if v.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  if v.rider_id is null then return jsonb_build_object('ok', false, 'error', 'no_rider', 'message', 'This order has no rider yet.'); end if;
  if v.status not in ('accepted', 'preparing', 'ready') then return jsonb_build_object('ok', false, 'error', 'illegal_step', 'message', 'The food is already with the rider.'); end if;
  update orders set rider_id = null where id = v.id returning * into v;
  loop v_code := order_code_new(); exit when not exists (select 1 from order_codes c where c.order_id = v.id and v_code in (c.pickup_code, c.drop_code)); end loop;
  update order_codes set pickup_code = v_code, pickup_tries = 0, pickup_locked = false where order_id = v.id;
  insert into order_events (order_id, kitchen_id, session_id, event, actor, reason) values (v.id, v.kitchen_id, v.session_id, 'order.unassigned', p_actor, v_was::text);
  return jsonb_build_object('ok', true, 'order', to_jsonb(v));
end $$;
revoke all on function rider_release(uuid, text) from public, anon, authenticated;

-- Was this order taken back from him? Then the server does not name him again for it (a person still can).
create function rider_left(p_order uuid, p_rider uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from order_events where order_id = p_order and event = 'order.unassigned' and reason = p_rider::text)
$$;
revoke all on function rider_left(uuid, uuid) from public, anon, authenticated;
grant execute on function rider_left(uuid, uuid) to service_role;

-- By hand: the kitchen or the admin gives the order to another rider, or (no rider named) lets the server look for one.
create function rider_change_v1(p_order uuid, p_rider uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v orders; v_actor text; v_res jsonb;
begin
  select * into v from orders where id = p_order;
  v_actor := case when is_admin() then 'admin' when v.id is not null and is_my_kitchen(v.kitchen_id) then 'kitchen' end;
  if v_actor is null then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.'); end if;
  if p_rider is not null and p_rider = v.rider_id then return jsonb_build_object('ok', true, 'order', to_jsonb(v)); end if;
  if v.rider_id is not null then
    v_res := rider_release(v.id, v_actor);
    if not (v_res ->> 'ok')::boolean then return v_res; end if;
  end if;
  if p_rider is null then return dispatch_order_db(v.id); end if;
  return jsonb_build_object('ok', true, 'order', assign_rider(v.id, p_rider) -> 'order');
exception when others then
  return case when sqlerrm like 'rider_not_available%' then jsonb_build_object('ok', false, 'error', 'rider_not_available', 'message', 'This rider is not online.')
              when sqlerrm like 'not_ready%' then jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'The order is not ready yet.')
              else jsonb_build_object('ok', false, 'error', 'order_action_failed', 'message', 'The step could not be done. Try again.') end;
end $$;
revoke all on function rider_change_v1(uuid, uuid) from public, anon;
grant execute on function rider_change_v1(uuid, uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.cancel_order_core(p_order uuid, p_cancelled_by text, p_reason text, p_event_actor text DEFAULT NULL::text)
 RETURNS orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v orders;
begin
  select * into v from orders where id = p_order for update;
  if v.id is null then raise exception 'order_not_found'; end if;
  if v.status = 'cancelled' then raise exception 'already_done'; end if;
  if v.status = 'delivered' then raise exception 'already_delivered'; end if;
  update orders set status = 'cancelled', cancel_reason = p_reason, cancelled_by = p_cancelled_by where id = p_order returning * into v;
  insert into order_events (order_id, kitchen_id, session_id, event, actor, reason)
  values (v.id, v.kitchen_id, v.session_id, 'order.cancelled', coalesce(p_event_actor, p_cancelled_by), case when p_cancelled_by = 'admin' then p_reason end);
  update payments set status = case when status = 'paid' then 'refund_due' else 'failed' end, updated_at = now() where order_id = v.id and status in ('created', 'paid');
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.order_watch_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_rules jsonb := coalesce((select value from params where session_id = 'global' and key = 'dispatch_rules' order by version desc limit 1), '{}'::jsonb);
  v_slow numeric := coalesce((v_rules ->> 'slow_ratio')::numeric, 2);
  v_ping integer := coalesce((v_rules ->> 'ping_max_s')::integer, 90);
  v_eta jsonb := eta_rules();
  v_o orders;
  v_cancelled integer := 0;
  v_alarms integer := 0;
  v_n integer;
  v_id uuid;
begin
  -- 24: not accepted in 30 minutes, the order is cancelled.
  -- The clock starts when the kitchen can say yes: at once for cash, at the payment for an online order. One that was never paid ends after 30 minutes too, with its own true reason.
  -- Each order is locked and looked at again before it ends: a cook's Accept that lands in the same second wins. One order that cannot be ended never stops the others.
  for v_id in select x.id from orders x where x.status = 'placed' and kitchen_waits_since(x) < now() - interval '30 minutes' loop
    begin
      select * into v_o from orders where id = v_id for update skip locked;
      if v_o.id is null or v_o.status <> 'placed' or kitchen_waits_since(v_o) >= now() - interval '30 minutes' then continue; end if;
      perform cancel_order_core(v_o.id, 'admin', case when kitchen_can_accept(v_o) then 'The kitchen did not answer in 30 minutes.' else 'The payment was not finished in 30 minutes.' end, 'system');   -- the same cancel as a person's, the event actor says system
      v_cancelled := v_cancelled + 1;
    exception when others then raise warning 'order_watch: % could not be ended: %', v_id, sqlerrm; end;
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
  -- A rider was named and does not come: Ready for 8 minutes, and his phone is quiet or he went offline. The order goes back, another rider is looked for, and the admin is told.
  for v_id in select x.id from orders x join riders r on r.user_id = x.rider_id where x.status = 'ready'
      and (select max(e.created_at) from order_events e where e.order_id = x.id and e.event in ('order.ready', 'order.assigned')) < now() - interval '8 minutes'
      and (not r.online or coalesce(r.located_at, x.updated_at) < now() - make_interval(secs => 2 * v_ping)) loop
    begin
      if (rider_release(v_id, 'system') ->> 'ok')::boolean then
        insert into order_alarms (order_id, kind) values (v_id, 'rider_quiet') on conflict (order_id, kind) do update set created_at = now(), resolved_at = null;
        v_alarms := v_alarms + 1;
        perform dispatch_order_db(v_id);
      end if;
    exception when others then raise warning 'order_watch: % could not change its rider: %', v_id, sqlerrm; end;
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
     and (o.status in ('delivered', 'cancelled') or (a.kind = 'not_accepted' and o.status <> 'placed') or (a.kind = 'no_rider' and (o.rider_id is not null or o.status <> 'ready')) or (a.kind = 'rider_quiet' and o.status not in ('accepted', 'preparing', 'ready')));
  return jsonb_build_object('cancelled', v_cancelled, 'alarms', v_alarms);
end $function$;

CREATE OR REPLACE FUNCTION public.confirm_delivery(p_order uuid, p_session text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_order orders;
begin
  select * into v_order from orders where id = p_order and session_id = p_session for update;
  if v_order.id is null then
    raise exception 'order_not_found';
  end if;
  if v_order.status = 'delivered' and (v_order.paid_by is not null or exists (select 1 from order_events where order_id = v_order.id and event = 'order.confirmed')) then
    return jsonb_build_object('already_done', true, 'order', to_jsonb(v_order));
  end if;
  -- Only an order that is on its way can be confirmed. From Ready the food still stands in the kitchen, and a yes there left cash that nobody could write down.
  if v_order.status not in ('out_for_delivery', 'delivered') then
    raise exception 'illegal status step: % to delivered', v_order.status;
  end if;
  -- With the door code on, the code is the customer's yes, and the rider writes down how it was paid.
  if v_order.status = 'out_for_delivery' and drop_code_on() then
    raise exception 'illegal status step: the door code is on';
  end if;
  if v_order.status = 'out_for_delivery' then
    update orders set status = 'delivered' where id = v_order.id returning * into v_order;
    insert into order_events (order_id, kitchen_id, session_id, event, actor)
    values (v_order.id, v_order.kitchen_id, v_order.session_id, 'order.delivered', 'customer');
  end if;
  insert into order_events (order_id, kitchen_id, session_id, event, actor)
  values (v_order.id, v_order.kitchen_id, v_order.session_id, 'order.confirmed', 'customer');
  return jsonb_build_object('order', to_jsonb(v_order));
end $function$;

CREATE OR REPLACE FUNCTION public.rider_deliver_v1(p_order uuid, p_code text, p_method text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v orders; v_try jsonb; v_res jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.');
  end if;
  select * into v from orders where id = p_order;
  if v.id is null or v.rider_id is distinct from auth.uid() then   -- admins too: they deliver through act_on_order
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.');
  end if;
  -- Delivered already, but nobody wrote down how it was paid (the customer's own yes came first): the rider says it once, no code is asked again.
  if v.status = 'delivered' and v.paid_by is null and v.payment_method <> 'online' then
    perform set_config('app.drop_ok', v.id::text, true);
    v_res := act_on_order(v.id, 'deliver', p_method);
    perform set_config('app.drop_ok', '', true);
    return v_res;
  end if;
  if v.status <> 'out_for_delivery' then
    return jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'The order is not out for delivery.');
  end if;
  if not drop_code_on() then
    return jsonb_build_object('ok', false, 'error', 'switch_off', 'message', 'The delivery code is not on.');
  end if;
  if p_code is null or btrim(p_code) = '' then
    return jsonb_build_object('ok', false, 'error', 'code_required', 'message', 'Ask the customer for the code.');
  end if;
  v_try := order_code_try_v1(v.id, 'drop', btrim(p_code));
  if not coalesce((v_try->>'ok')::boolean, false) then
    return case v_try->>'error'
      when 'locked' then jsonb_build_object('ok', false, 'error', 'code_locked', 'message', 'Too many wrong tries. Call support.')
      when 'wrong_code' then jsonb_build_object('ok', false, 'error', 'wrong_code', 'message', 'That code is not right. Ask the customer again.', 'tries_left', v_try->'tries_left')
      else jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.')
    end;
  end if;
  -- ponytail: a transaction-local flag lets act_on_order run its one deliver path; PostgREST clients cannot set it
  perform set_config('app.drop_ok', v.id::text, true);
  v_res := act_on_order(v.id, 'deliver', p_method);
  perform set_config('app.drop_ok', '', true);
  return v_res;
end $function$;

CREATE OR REPLACE FUNCTION public.rider_refused(p_order uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v orders;
begin
  select * into v from orders where id = p_order and rider_id = auth.uid() and status in ('out_for_delivery', 'cancelled') for update;
  if v.status = 'cancelled' and v.cancel_reason = 'refused_at_door' then return; end if;   -- the same tap again after a lost answer: it is saved, so it is a yes
  if v.status = 'cancelled' then raise exception 'order_not_found'; end if;
  if v.id is null then
    raise exception 'order_not_found';
  end if;
  update orders set status = 'cancelled', cancel_reason = 'refused_at_door' where id = v.id;
  insert into order_events (order_id, kitchen_id, session_id, event, actor) values (v.id, v.kitchen_id, v.session_id, 'order.cancelled', 'rider');
  update payments set status = case when status = 'paid' then 'refund_due' else 'failed' end, updated_at = now() where order_id = v.id and status in ('created', 'paid');
end $function$;

CREATE OR REPLACE FUNCTION public.cancel_order(p_order uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if char_length(v_reason) > 200 then raise exception 'reason_too_long'; end if;
  end if;
  v := cancel_order_core(v.id, v_actor, v_reason);
  return jsonb_build_object('order', to_jsonb(v));
end $function$;

CREATE OR REPLACE FUNCTION public.admin_alarms_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
               when 'rider_quiet' then 'Rider did not come, another is looked for'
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
end $function$;

CREATE OR REPLACE FUNCTION public.dispatch_candidates(p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
  v_order orders;
  v_kitchen kitchens;
  v_rules jsonb := coalesce((select value from params where session_id = 'global' and key = 'per_order_rules' order by version desc limit 1), '{}'::jsonb);
  v_band double precision := coalesce((v_rules ->> 'near_band_m')::double precision, 500);
  v_fresh double precision := coalesce((v_rules ->> 'fresh_ping_s')::double precision, 90);
  v_pick text := coalesce(v_rules ->> 'pick', 'fewest_trips');
begin
  select * into v_order from orders where id = p_order;
  if v_order.id is null then
    raise exception 'order_not_found';
  end if;
  if dispatch_batch_on() then
    return jsonb_build_object('riders', '[]'::jsonb, 'batch', true);
  end if;
  select * into v_kitchen from kitchens where id = v_order.kitchen_id;
  if v_pick <> 'nearest_band' then
    return jsonb_build_object('riders', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'free', c.free, 'distance_m', c.distance_m, 'trips_done', c.trips_done) order by c.distance_m, c.trips_done)
      from (
        select r.user_id::text as id,
               not exists (select 1 from orders o where o.rider_id = r.user_id and o.status in ('ready', 'out_for_delivery')) as free,
               case when r.lat is null or v_kitchen.lat is null then 0 else round(distance_m(v_kitchen.lat, v_kitchen.lng, r.lat, r.lng))::integer end as distance_m,
               (select count(*) from orders o where o.rider_id = r.user_id and o.status in ('out_for_delivery', 'delivered')
                  and (o.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date)::integer as trips_done
        from riders r where r.online and sim_rider_ok(r.synthetic, v_kitchen.synthetic) and not rider_left(p_order, r.user_id)
        order by 3, 4
        limit 10
      ) c), '[]'::jsonb));
  end if;
  return jsonb_build_object('riders', coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'free', c.free, 'distance_m', c.distance_m, 'trips_done', c.trips_done, 'rank', c.rank) order by c.rank)
    from (
      select u.*, row_number() over (
               order by (not u.free), (not u.usable), case when u.in_band then 0 else 1 end,
                        case when u.in_band or not u.usable then u.trips_done end, u.distance_m, u.id) as rank
      from (
        select b.*, (b.usable and b.free and b.distance_m <= min(b.distance_m) filter (where b.usable and b.free) over () + case when b.fresh_any then v_band else 0 end) as in_band
        from (
          select r.user_id::text as id,
                 not exists (select 1 from orders o where o.rider_id = r.user_id and o.status in ('ready', 'out_for_delivery')) as free,
                 case when r.lat is null or v_kitchen.lat is null then 999999 else round(distance_m(v_kitchen.lat, v_kitchen.lng, r.lat, r.lng))::integer end as distance_m,
                 (select count(*) from orders o where o.rider_id = r.user_id and o.status in ('out_for_delivery', 'delivered')
                    and (o.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date)::integer as trips_done,
                 (r.lat is not null and v_kitchen.lat is not null and (extract(epoch from now() - r.updated_at) <= v_fresh or not bool_or(r.lat is not null and extract(epoch from now() - r.updated_at) <= v_fresh) over ())) as usable,
                 coalesce(bool_or(r.lat is not null and extract(epoch from now() - r.updated_at) <= v_fresh) over (), false) as fresh_any
          from riders r where r.online and sim_rider_ok(r.synthetic, v_kitchen.synthetic) and not rider_left(p_order, r.user_id)
        ) b
      ) u
      order by rank
      limit 10
    ) c), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.dispatch_tick(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_rules jsonb := coalesce((select value from params where session_id = 'global' and key = 'dispatch_rules' order by version desc limit 1), '{}'::jsonb);
  v_now double precision := extract(epoch from p_now);
  v_syn boolean; v_in jsonb; v_res jsonb; a jsonb; z jsonb;
  v_assigned integer := 0; v_stacked integer := 0; v_failed integer := 0; v_slow integer := 0; v_closed integer := 0;
begin
  if not dispatch_batch_on() then
    return jsonb_build_object('ok', true, 'skipped', 'not_batch');
  end if;
  foreach v_syn in array case when sim_riders_serve_all() then array[null::boolean] else array[false, true] end loop
    v_in := jsonb_build_object('now', v_now, 'params', v_rules,
      'kitchens', coalesce((select jsonb_agg(jsonb_build_object('id', k.id::text, 'lat', k.lat, 'lng', k.lng)) from kitchens k where (v_syn is null or k.synthetic = v_syn) and k.active and k.lat is not null), '[]'::jsonb),
      'riders', coalesce((
        select jsonb_agg(jsonb_build_object('id', r.user_id::text, 'lat', r.lat, 'lng', r.lng, 'ping_age_s', extract(epoch from p_now - r.updated_at),
          'trips', (select count(*) from orders t where t.rider_id = r.user_id and t.status in ('out_for_delivery', 'delivered')
                     and (t.created_at at time zone 'Asia/Kolkata')::date = (p_now at time zone 'Asia/Kolkata')::date),
          'load', coalesce((select jsonb_agg(jsonb_build_object('order_id', l.id::text, 'kitchen_id', l.kitchen_id::text, 'ready_at', order_ready_at(l, p_now, v_rules)))
                             from orders l where l.rider_id = r.user_id and l.status in ('accepted', 'preparing', 'ready')), '[]'::jsonb)))
        from riders r
        where (v_syn is null or r.synthetic = v_syn) and r.online and r.lat is not null
          and not exists (select 1 from orders b where b.rider_id = r.user_id and b.status = 'out_for_delivery')), '[]'::jsonb),
      'orders', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id::text, 'kitchen_id', o.kitchen_id::text, 'ready_at', order_ready_at(o, p_now, v_rules)))
        from orders o join kitchens k on k.id = o.kitchen_id
        where (v_syn is null or k.synthetic = v_syn) and o.rider_id is null and o.status in ('accepted', 'preparing', 'ready')), '[]'::jsonb));
    v_res := dispatch_match(v_in);
    for a in select * from jsonb_array_elements(v_res -> 'assignments') loop
      begin
        if rider_left((a ->> 'order_id')::uuid, (a ->> 'rider_id')::uuid) then continue; end if;   -- it was taken back from him because he did not come
        perform assign_rider((a ->> 'order_id')::uuid, (a ->> 'rider_id')::uuid);
        v_assigned := v_assigned + 1;
        if (a ->> 'stacked')::boolean then v_stacked := v_stacked + 1; end if;
      exception when others then
        v_failed := v_failed + 1;   -- the order moved on between the read and the write; the next tick looks again
      end;
    end loop;
    for z in select * from jsonb_array_elements(v_res -> 'zones') loop
      insert into zone_state (kitchen_id, state, eta_extra_min, waiting, riders, updated_at)
      values ((z ->> 'kitchen_id')::uuid, z ->> 'state', (z ->> 'eta_extra_min')::integer, (z ->> 'waiting')::integer, (z ->> 'riders')::integer, now())
      on conflict (kitchen_id) do update set state = excluded.state, eta_extra_min = excluded.eta_extra_min, waiting = excluded.waiting, riders = excluded.riders, updated_at = now();
      if z ->> 'state' = 'slow' then v_slow := v_slow + 1; elsif z ->> 'state' = 'closed' then v_closed := v_closed + 1; end if;
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'assigned', v_assigned, 'stacked', v_stacked, 'failed', v_failed, 'zones_slow', v_slow, 'zones_closed', v_closed);
end $function$;
