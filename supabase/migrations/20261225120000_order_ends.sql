-- The review of 24 Dec 2026: how an order ends, how its rider is changed, and what waits too long. Each fault was shown on a real database before the repair (scripts/test_order_ends.py).
-- 1) The minute job read "still placed", waited for the cook's tap and then cancelled anyway: the cook saw "ok", the customer saw cancelled. Now it locks and looks again.
-- 2) One order with bad data stopped the whole job, so no other order was ended or alarmed. Now each order stands alone.
-- 3) A rider who was named and never came was noticed by nobody and could not be replaced. Now each naming is a row of its own with his first sign on it. No sign for 2 minutes: the admin sees it.
--    No sign for 3 minutes AND another rider is free: the other one gets it, with a NEW pickup code. A phone that is quiet after a sign takes nothing away: a web page sends no place while Maps is in front.
-- 4) A customer could confirm an order that stood in the kitchen; then nobody could write down the cash.
-- 5) The same tap after a lost answer (Not delivered, the code at the counter, the code at the door) said an error though it was saved. Same person, same code, step done: yes.
-- 6) Back from an outage the job ended every order that had waited, though no phone had rung. Now nothing is ended or taken away for 3 minutes after a gap.
-- 7) updated_at was the start of the transaction, so a newer state could carry an older time and an app dropped it. Now it only goes forward.
-- 8) An alarm opened once for an order and never again; food that nobody marked Ready had none. Now one view says for each live order who must act and until when, and the alarms are its overdue rows.
-- 9) Ready and Delivered in the same second: the order waited beside a free rider. Now both look one after the other, and the job looks again every 15 seconds.
-- 10) A kitchen that let an order run out stayed open and got the next one. Now it closes; the cook opens it again with one tap.
-- Names and answers stay as they were, so the apps in the field keep working.

alter table order_alarms drop constraint order_alarms_kind_check;
alter table order_alarms add constraint order_alarms_kind_check check (kind in ('not_accepted', 'no_rider', 'slow', 'no_ping', 'rider_quiet', 'not_ready'));

-- Small and asked for every order by the job. Without a fixed search path Postgres can look inside them, so the index below is used (they name no table, so there is nothing to lead astray).
create or replace function kitchen_can_accept(o orders) returns boolean language sql immutable as $$
  select o.status = 'placed' and (o.payment_method is distinct from 'online' or o.paid_at is not null)
$$;
create or replace function kitchen_waits_since(o orders) returns timestamptz language sql immutable as $$
  select case when o.payment_method = 'online' then coalesce(o.paid_at, o.created_at) else o.created_at end
$$;
create index orders_live on orders (kitchen_id, created_at) where status not in ('delivered', 'cancelled');

-- When the background job last ran. After a gap of more than a minute (an outage, a pause) it stays calm for 3 minutes: rings and alarms go out, but nothing is ended and nothing is taken from anybody.
create table job_runs (
  name text primary key,
  ran_at timestamptz not null default clock_timestamp(),
  calm_until timestamptz,
  last_error text, last_error_at timestamptz
);
alter table job_runs enable row level security;
revoke all on job_runs from public, anon, authenticated;
grant select on job_runs to service_role;
create function jobs_calm() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select calm_until > clock_timestamp() from job_runs where name = 'tick'), false)
$$;

-- Each naming of a rider is a row of its own: when, his first sign, and when and why it ended.
create table order_riders (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders(id) on delete cascade,
  rider_id uuid not null,
  named_at timestamptz not null default now(),
  signed_at timestamptz,                                    -- he tapped OK, his page sent his place, or he has the food
  left_at timestamptz,
  left_why text check (left_why in ('quiet', 'changed', 'order_over'))
);
create unique index order_riders_open on order_riders (order_id) where left_at is null;
create index order_riders_rider on order_riders (rider_id) where left_at is null;
create index order_riders_order on order_riders (order_id);
alter table order_riders enable row level security;
revoke all on order_riders from public, anon, authenticated;
grant select on order_riders to service_role;

create function order_riders_keep() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.rider_id is not null and new.rider_id is distinct from old.rider_id then
    update order_riders set left_at = now(), left_why = coalesce(nullif(current_setting('app.rider_left_why', true), ''), 'changed') where order_id = new.id and left_at is null;
  end if;
  if new.rider_id is not null and (tg_op = 'INSERT' or new.rider_id is distinct from old.rider_id) then
    insert into order_riders (order_id, rider_id) values (new.id, new.rider_id);
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'out_for_delivery' then update order_riders set signed_at = coalesce(signed_at, now()) where order_id = new.id and left_at is null; end if;
    if new.status in ('delivered', 'cancelled') then update order_riders set left_at = now(), left_why = 'order_over' where order_id = new.id and left_at is null; end if;
  end if;
  return null;
end $$;
revoke all on function order_riders_keep() from public, anon, authenticated;
create trigger orders_riders_keep after insert or update of status, rider_id on orders for each row execute function order_riders_keep();
insert into order_riders (order_id, rider_id, named_at, signed_at) select id, rider_id, updated_at, updated_at from orders where rider_id is not null and status not in ('delivered', 'cancelled');

-- The rider's OK on "New delivery".
create function rider_ok_v1(p_order uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update order_riders set signed_at = coalesce(signed_at, now()) where order_id = p_order and rider_id = auth.uid() and left_at is null;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_yours', 'message', 'This delivery is with another rider now.'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function rider_ok_v1(uuid) from public, anon;
grant execute on function rider_ok_v1(uuid) to authenticated;

-- His place is a sign too. A rider who is offline has no place: he is not at work.
create or replace function rider_ping(p_lat double precision, p_lng double precision) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from riders where user_id = auth.uid()) then
    raise exception 'not_allowed';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;
  update riders set lat = p_lat, lng = p_lng, updated_at = now(), located_at = now()
   where user_id = auth.uid() and (online or exists (select 1 from orders where rider_id = auth.uid() and status in ('ready', 'out_for_delivery')));
  if not found then return; end if;
  insert into rider_pings (user_id, lat, lng) values (auth.uid(), p_lat, p_lng);
  update order_riders set signed_at = now() where rider_id = auth.uid() and left_at is null and signed_at is null;
  perform refresh_order_tracking(id) from orders where rider_id = auth.uid() and status in ('ready', 'out_for_delivery');
end $$;

-- The order leaves its rider, before pickup only, and gets a new pickup code because he knows the old one. The one place that does it; it is always followed by a new name, or undone.
create function rider_release(p_order uuid, p_actor text, p_why text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v orders; v_code text;
begin
  select * into v from orders where id = p_order for update;
  if v.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  if v.rider_id is null then return jsonb_build_object('ok', false, 'error', 'no_rider', 'message', 'This order has no rider yet.'); end if;
  if v.status not in ('accepted', 'preparing', 'ready') then return jsonb_build_object('ok', false, 'error', 'illegal_step', 'message', 'The food is already with the rider.'); end if;
  perform set_config('app.rider_left_why', p_why, true);
  update orders set rider_id = null where id = v.id returning * into v;
  perform set_config('app.rider_left_why', '', true);
  loop v_code := order_code_new(); exit when not exists (select 1 from order_codes c where c.order_id = v.id and v_code in (c.pickup_code, c.drop_code)); end loop;
  update order_codes set pickup_code = v_code, pickup_tries = 0, pickup_locked = false where order_id = v.id;
  insert into order_events (order_id, kitchen_id, session_id, event, actor, reason) values (v.id, v.kitchen_id, v.session_id, 'order.unassigned', p_actor, p_why);
  return jsonb_build_object('ok', true, 'order', to_jsonb(v));
end $$;
revoke all on function rider_release(uuid, text, text) from public, anon, authenticated;

-- Was this order taken from him because he gave no sign? Then the server does not name him again for it (a person still can).
create function rider_left(p_order uuid, p_rider uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from order_riders where order_id = p_order and rider_id = p_rider and left_why = 'quiet')
$$;
revoke all on function rider_left(uuid, uuid) from public, anon, authenticated;
grant execute on function rider_left(uuid, uuid) to service_role;

-- The next free rider after the one who has it now.
create function rider_other(p_order uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select (c ->> 'id')::uuid from jsonb_array_elements(dispatch_candidates(p_order) -> 'riders') with ordinality x(c, n)
   where (c ->> 'free')::boolean and c ->> 'id' is distinct from (select rider_id::text from orders where id = p_order) order by n limit 1
$$;
revoke all on function rider_other(uuid) from public, anon, authenticated;

-- From one rider to another in one step: if nobody can take it, nothing has changed and the first rider still has it, with his old code.
create function rider_swap(p_order uuid, p_rider uuid, p_actor text, p_why text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_res jsonb;
begin
  perform 1 from orders where id = p_order for update;   -- the order first, then the dispatcher: the same way round as a cook's Ready
  perform pg_advisory_xact_lock(hashtext('goserve_dispatch'));
  if p_rider is null then raise exception 'no_rider_free'; end if;
  v_res := rider_release(p_order, p_actor, p_why);
  if not (v_res ->> 'ok')::boolean then return v_res; end if;
  return jsonb_build_object('ok', true, 'order', assign_rider(p_order, p_rider) -> 'order');
exception when others then
  return case when sqlerrm like 'rider_not_available%' then jsonb_build_object('ok', false, 'error', 'rider_not_available', 'message', 'This rider is not online.')
              when sqlerrm like 'not_ready%' then jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'The order is not ready yet.')
              when sqlerrm like 'no_rider_free%' then jsonb_build_object('ok', false, 'error', 'no_rider_free', 'message', 'No other rider is free.')
              else jsonb_build_object('ok', false, 'error', 'order_action_failed', 'message', 'The step could not be done. Try again.') end;
end $$;
revoke all on function rider_swap(uuid, uuid, text, text) from public, anon, authenticated;

-- By hand: the kitchen or the admin gives the order to another rider, or (no rider named) lets the server look for one.
create function rider_change_v1(p_order uuid, p_rider uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v orders; v_actor text;
begin
  select * into v from orders where id = p_order;
  v_actor := case when is_admin() then 'admin' when v.id is not null and is_my_kitchen(v.kitchen_id) then 'kitchen' end;
  if v_actor is null then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.'); end if;
  if p_rider is not null and p_rider = v.rider_id then return jsonb_build_object('ok', true, 'order', to_jsonb(v)); end if;
  if v.rider_id is not null then return rider_swap(v.id, coalesce(p_rider, rider_other(v.id)), v_actor, 'changed'); end if;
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

-- For each live order: what it waits for, who must act, since when, and until when it is in time. The alarms are the rows whose time is over.
create view order_waits with (security_invoker = true) as
  select o.id as order_id, o.kitchen_id, 'not_accepted' as kind, 'kitchen' as who, kitchen_waits_since(o) as since, kitchen_waits_since(o) + interval '4 minutes' as due
    from orders o where o.status = 'placed' and kitchen_can_accept(o)
  union all
  select o.id, o.kitchen_id, 'not_ready', 'kitchen', o.accepted_at, o.accepted_at + make_interval(mins => k.prep_minutes + 10)
    from orders o join kitchens k on k.id = o.kitchen_id where o.status in ('accepted', 'preparing') and o.accepted_at is not null
  union all
  select o.id, o.kitchen_id, 'no_rider', 'admin', x.at, x.at + interval '5 minutes'
    from orders o cross join lateral (select coalesce((select max(e.created_at) from order_events e where e.order_id = o.id and e.event = 'order.ready'), o.updated_at) as at) x where o.status = 'ready' and o.rider_id is null
  union all
  select o.id, o.kitchen_id, 'rider_quiet', 'rider', r.named_at, r.named_at + interval '2 minutes'
    from orders o join order_riders r on r.order_id = o.id and r.left_at is null and r.signed_at is null where o.status = 'ready'
  union all
  select o.id, o.kitchen_id, 'slow', 'rider', x.at, x.at + coalesce(make_interval(secs => 60 * coalesce((d.value ->> 'slow_ratio')::numeric, 2)
           * distance_m(k.lat, k.lng, coalesce(o.drop_lat, p.lat), coalesce(o.drop_lng, p.lng)) * (eta.v ->> 'detour')::numeric / (eta.v ->> 'speed_m_min')::numeric), interval '60 minutes')
    from orders o join kitchens k on k.id = o.kitchen_id left join pin_points p on p.pin = o.pin_code
    cross join lateral (select max(e.created_at) as at from order_events e where e.order_id = o.id and e.event = 'order.picked_up') x
    cross join (select eta_rules() as v) eta left join (select value from params where session_id = 'global' and key = 'dispatch_rules' order by version desc limit 1) d on true
   where o.status = 'out_for_delivery' and x.at is not null
  union all
  select o.id, o.kitchen_id, 'no_ping', 'rider', coalesce(r.located_at, o.updated_at), coalesce(r.located_at, o.updated_at) + make_interval(secs => coalesce((d.value ->> 'ping_max_s')::integer, 90))
    from orders o join riders r on r.user_id = o.rider_id left join (select value from params where session_id = 'global' and key = 'dispatch_rules' order by version desc limit 1) d on true
   where o.status = 'out_for_delivery';
revoke all on order_waits from public, anon, authenticated;
grant select on order_waits to service_role;

-- When an order that the kitchen can accept ends by itself. The file about notices makes it 10 minutes, once the phones have really been rung.
create function accept_ends_at(o orders) returns timestamptz language sql stable as $$ select kitchen_waits_since(o) + interval '30 minutes' $$;

-- The watch over the orders, in three steps, each in its own transaction when the clock runs them (tick_run below).
create function order_ends_step() returns integer
language plpgsql security definer set search_path = public as $$
declare v_o orders; v_id uuid; v_cancelled integer := 0;
begin
  if jobs_calm() then return 0; end if;
  -- Nobody answered, or the money never came (15 minutes, the time the app shows): the order ends, each with its own true reason.
  -- Each order is locked and looked at again before it ends: a cook's Accept that lands in the same second wins. One order that cannot be ended never stops the others.
  for v_id in select x.id from orders x where x.status = 'placed' and (case when kitchen_can_accept(x) then accept_ends_at(x) else x.created_at + interval '15 minutes' end) < now() loop
    begin
      select * into v_o from orders where id = v_id for update skip locked;
      if v_o.id is null or v_o.status <> 'placed' or (case when kitchen_can_accept(v_o) then accept_ends_at(v_o) else v_o.created_at + interval '15 minutes' end) >= now() then continue; end if;
      if kitchen_can_accept(v_o) then
        perform cancel_order_core(v_o.id, 'admin', 'The kitchen did not answer in ' || round(extract(epoch from accept_ends_at(v_o) - kitchen_waits_since(v_o)) / 60) || ' minutes.', 'system');   -- the same cancel as a person's, the event actor says system
        update kitchens set open = false where id = v_o.kitchen_id and open and not synthetic;   -- nobody is there: the next customer must not wait for nothing
      else
        perform cancel_order_core(v_o.id, 'admin', 'The payment was not finished in 15 minutes.', 'system');
      end if;
      v_cancelled := v_cancelled + 1;
    exception when others then raise warning 'order_watch: % could not be ended: %', v_id, sqlerrm; end;
  end loop;
  return v_cancelled;
end $$;
create function order_riders_step() returns integer
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_other uuid;
begin
  perform pg_advisory_xact_lock(hashtext('goserve_dispatch'));   -- before any order is touched
  if not jobs_calm() then
    -- Named 3 minutes ago, no sign at all, and another rider is free: the other one gets it. Nobody else free: he keeps it, and the alarm below tells the admin.
    for v_id in select w.order_id from order_waits w where w.kind = 'rider_quiet' and w.since < now() - interval '3 minutes' loop
      begin
        perform 1 from orders where id = v_id for update skip locked;
        if not found then continue; end if;   -- somebody is changing it this moment: looked at again in 15 seconds
        v_other := rider_other(v_id);
        if v_other is not null then perform rider_swap(v_id, v_other, 'system', 'quiet'); end if;
      exception when others then raise warning 'order_watch: % could not change its rider: %', v_id, sqlerrm; end;
    end loop;
  end if;
  return dispatch_waiting_db();   -- Ready and nobody named yet: looked for again each time
end $$;
create function order_alarms_step() returns integer   -- apart from the step before: an alarm waits for its order, and nobody may hold the dispatcher while he waits
language plpgsql security definer set search_path = public as $$
declare v_alarms integer;
begin
  -- The alarms: opened when a wait is overdue (again, if it had ended before), ended when it is not.
  insert into order_alarms (order_id, kind) select w.order_id, w.kind from order_waits w where w.due < now()
  on conflict (order_id, kind) do update set created_at = now(), resolved_at = null where order_alarms.resolved_at is not null;
  get diagnostics v_alarms = row_count;
  update order_alarms a set resolved_at = now() where a.resolved_at is null and not exists (select 1 from order_waits w where w.order_id = a.order_id and w.kind = a.kind and w.due < now());
  return v_alarms;
end $$;
create or replace function order_watch_v2() returns jsonb   -- all three in one piece, for tests and by hand
language plpgsql security definer set search_path = public as $$
declare v_cancelled integer := order_ends_step();
begin
  perform order_riders_step();
  return jsonb_build_object('cancelled', v_cancelled, 'alarms', order_alarms_step());
end $$;

-- The one background job, every 15 seconds. It goes in small steps, and each step is finished and lets go of everything before the next one starts. In one piece it held the alerts of every open
-- order while it asked for the dispatcher, and a cook's Ready held the dispatcher while it waited for its alerts: both stood still until the database broke one of them (seen in the rush, 24 Dec 2026).
-- The order in which things are taken, everywhere: the order, then the dispatcher, then other orders only if nobody has them, then the alerts of the order, then what several orders share.
create function tick_steps() returns table (part text, id uuid) language sql stable security definer set search_path = public as $$   -- the file about notices puts its steps in front
  select x.part, null::uuid from (values ('order_ends_step'), ('order_riders_step'), ('order_alarms_step'), ('money_tend_v1')) x(part) where to_regprocedure('public.' || x.part || '()') is not null
$$;
create function tick_begin() returns void language sql security definer set search_path = public as $$
  insert into job_runs as j (name) values ('tick')
  on conflict (name) do update set ran_at = clock_timestamp(), calm_until = case when j.ran_at < clock_timestamp() - interval '60 seconds' then clock_timestamp() + interval '3 minutes' else j.calm_until end
$$;
create function tick_part(p_part text, p_id uuid) returns text   -- each step fails alone and is written down; answers what went wrong
language plpgsql security definer set search_path = public as $$
begin
  if p_id is null then execute format('select public.%I()', p_part); else execute format('select public.%I($1)', p_part) using p_id; end if;
  return null;
exception when others then
  update job_runs set last_error = left(p_part || ': ' || sqlerrm, 300), last_error_at = clock_timestamp() where name = 'tick';
  return sqlerrm;
end $$;
create procedure tick_run() language plpgsql as $$   -- no "security definer" and no "set": such a procedure may not finish its steps one by one
declare v record;
begin
  if not pg_catalog.pg_try_advisory_lock(pg_catalog.hashtext('goserve_tick')) then return; end if;   -- the last round still runs
  perform public.tick_begin(); commit;
  for v in select s.part, s.id from public.tick_steps() s loop
    perform public.tick_part(v.part, v.id); commit;
  end loop;
  perform pg_catalog.pg_advisory_unlock(pg_catalog.hashtext('goserve_tick'));
end $$;
revoke all on procedure tick_run() from public, anon, authenticated;
-- The same steps in one piece: for a test that takes everything back at its end, and by hand.
create function tick_v1() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v record; v_err text; v_bad jsonb := '{}'::jsonb;
begin
  if not pg_try_advisory_xact_lock(hashtext('goserve_tick')) then return jsonb_build_object('busy', true); end if;
  perform tick_begin();
  for v in select s.part, s.id from tick_steps() s loop
    v_err := tick_part(v.part, v.id);
    if v_err is not null then v_bad := v_bad || jsonb_build_object(v.part, v_err); end if;
  end loop;
  return jsonb_build_object('ok', v_bad = '{}'::jsonb) || case when v_bad = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('failed', v_bad) end;
end $$;
do $$ declare f text; begin
  foreach f in array array['jobs_calm()', 'tick_v1()', 'tick_begin()', 'tick_steps()', 'tick_part(text, uuid)', 'order_ends_step()', 'order_riders_step()', 'order_alarms_step()', 'accept_ends_at(orders)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
do $$ begin perform cron.unschedule('goserve-order-watch'); exception when others then null; end $$;
select cron.schedule('goserve-tick', '15 seconds', 'call public.tick_run()');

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
  -- The same code again after a lost answer: it is saved, so it is a yes.
  if v.status = 'delivered' and v.paid_by is not distinct from coalesce(p_method, v.paid_by) and (v.paid_by is not null or v.payment_method = 'online') and exists (select 1 from order_codes c where c.order_id = v.id and c.drop_code = btrim(p_code)) then
    return jsonb_build_object('ok', true, 'order', to_jsonb(v));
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

-- The code at the counter, typed again after a lost answer, is a yes.
CREATE OR REPLACE FUNCTION public.kitchen_handover_v1(p_order uuid, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v orders; v_admin boolean; v_try jsonb; v_res jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.');
  end if;
  select * into v from orders where id = p_order;
  v_admin := coalesce(is_admin(), false);
  if v.id is null or not (v_admin or coalesce(is_my_kitchen(v.kitchen_id), false)) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.');
  end if;
  if v.status in ('out_for_delivery', 'delivered') and exists (select 1 from order_codes c where c.order_id = v.id and c.pickup_code = btrim(p_code)) then   -- the same code again after a lost answer
    return jsonb_build_object('ok', true, 'order', to_jsonb(v));
  end if;
  if v.status <> 'ready' or v.rider_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'The order is not ready for a rider yet.');
  end if;
  if not pickup_code_on() then
    return jsonb_build_object('ok', false, 'error', 'switch_off', 'message', 'The hand-over code is not on.');
  end if;
  if p_code is null or btrim(p_code) = '' then
    return jsonb_build_object('ok', false, 'error', 'code_required', 'message', 'Ask the rider for the code.');
  end if;
  v_try := order_code_try_v1(v.id, 'pickup', btrim(p_code));
  if not coalesce((v_try->>'ok')::boolean, false) then
    return case v_try->>'error'
      when 'locked' then jsonb_build_object('ok', false, 'error', 'code_locked', 'message', 'Too many wrong tries. Ask support.')
      when 'wrong_code' then jsonb_build_object('ok', false, 'error', 'wrong_code', 'message', 'That code is not right. Ask the rider again.', 'tries_left', v_try->'tries_left')
      else jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.')
    end;
  end if;
  begin
    v_res := change_status(v.id, v.session_id, 'out_for_delivery', case when v_admin then 'admin' else 'kitchen' end);
  exception when others then
    return case when sqlerrm like 'already_done%' or sqlerrm like 'event_exists%'
      then jsonb_build_object('ok', false, 'error', 'already_done', 'message', 'This step was already done.')
      else jsonb_build_object('ok', false, 'error', 'illegal_step', 'message', 'The order is not at the step before this one.') end;
  end;
  return jsonb_build_object('ok', true, 'order', v_res->'order');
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
               when 'rider_quiet' then 'Rider gave no sign ' || x.mins || ' min'
               when 'not_ready' then 'Not ready ' || x.mins || ' min after its time'
               else 'Slow: ' || x.slow || 'x ride' end) order by x.created_at, x.order_id)
    from (
      select a.order_id, a.kind, a.created_at, o.kitchen_id,
             floor(extract(epoch from now() - case a.kind
               when 'not_accepted' then o.created_at
               when 'rider_quiet' then coalesce((select max(n.named_at) from order_riders n where n.order_id = o.id and n.left_at is null), o.updated_at)
               when 'not_ready' then coalesce(o.accepted_at, o.updated_at) + make_interval(mins => k.prep_minutes)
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
                  and o.created_at >= (now() at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata')::integer as trips_done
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
                    and o.created_at >= (now() at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata')::integer as trips_done,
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
                     and t.created_at >= (p_now at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata' and t.created_at < ((p_now at time zone 'Asia/Kolkata')::date + 1)::timestamp at time zone 'Asia/Kolkata'),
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

-- One dispatcher, one after the other: who looks first finishes first, so Ready and Delivered in the same second always see each other.
create or replace function dispatch_waiting_db() returns integer
language plpgsql security definer set search_path = public as $$
declare o uuid; n integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('goserve_dispatch'));   -- somebody is just now marking food Ready: wait for him, then look
  for o in select id from orders where status = 'ready' and rider_id is null order by created_at limit 20 for update skip locked loop
    if (dispatch_order_db(o) ->> 'ok')::boolean then n := n + 1; end if;
  end loop;
  return n;
end $$;
-- The server that runs today calls this name after Ready. It had no lock and could give one rider two orders. Now it is the same dispatcher.
create or replace function dispatch_order_v2(p_order uuid) returns jsonb
language sql security definer set search_path = public as $$ select dispatch_order_db(p_order) $$;
revoke all on function dispatch_order_v2(uuid) from public, anon, authenticated;
grant execute on function dispatch_order_v2(uuid) to service_role;

-- The time of a change only goes forward, and it is the time of the change, not of the start of its transaction.
CREATE OR REPLACE FUNCTION public.orders_check_status()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  steps text[] := array['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];
begin
  if new.status <> old.status then
    if new.status = 'cancelled' then
      if old.status not in ('placed', 'accepted', 'preparing', 'ready', 'out_for_delivery') then
        raise exception 'illegal status step: % to cancelled', old.status;
      end if;
    elsif old.status = 'cancelled' or array_position(steps, new.status) is distinct from array_position(steps, old.status) + 1 then
      raise exception 'illegal status step: % to %', old.status, new.status;
    end if;
  end if;
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 millisecond');
  return new;
end $function$;
