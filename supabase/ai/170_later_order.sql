-- Stage 9, web (CR-0147, part 7): an order for later. The customer picks a half hour that starts 30 to 90 minutes from now; the server holds it: the kitchen hears of it at once, cooks so that it is ready when the rider must leave, and the dispatcher looks for a rider only at Ready, as for every order.
-- Stands on docs/ai-plan/sql/7 (the column orders.deliver_from and its guard). Nothing here touches an order for now.
-- Undo: drop functions later_slot_ok, place_order_later_v1, orders_later_set, orders_later_times, ai_later_eta, later_offer_v1, my_later_v1, kitchen_later_v1 and their triggers; put orders_zone_guard back (app/supabase/migrations/0032_dispatch_batch.sql).

create or replace function ai_nudge_rule(p_name text, p_else integer) returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> p_name)::integer from params where session_id = 'global' and key = 'nudge' and kitchen_id is null order by version desc limit 1), p_else) $$;
revoke all on function ai_nudge_rule(text, integer) from public, anon, authenticated;

-- The same rule as the guard on the table, and one more: a half hour takes 8 orders (slotCap), no more.
create or replace function later_slot_ok(p_kitchen uuid, p_from timestamptz) returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_slot integer := ai_nudge_rule('slotMinutes', 30); v_ahead numeric := extract(epoch from (p_from - now())) / 60; v_ist timestamp := p_from at time zone 'Asia/Kolkata';
begin
  return p_from is not null and v_ahead >= ai_nudge_rule('minLeadMinutes', 45) - ai_nudge_rule('placeGraceMinutes', 15) and v_ahead <= ai_nudge_rule('reachMinutes', 90)
    and (extract(hour from v_ist) * 60 + extract(minute from v_ist))::integer % v_slot = 0 and extract(second from v_ist) = 0
    and exists (select 1 from kitchens k where k.id = p_kitchen and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, p_from) and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, p_from + make_interval(mins => v_slot - 1)))
    and (select count(*) from orders o where o.kitchen_id = p_kitchen and o.deliver_from = p_from and o.status <> 'cancelled') < ai_nudge_rule('slotCap', 8);
end $$;
revoke all on function later_slot_ok(uuid, timestamptz) from public, anon, authenticated;

-- The door for an order with a time. Without one it is the usual door. Two customers who want the last place of a half hour stand in line.
create or replace function place_order_later_v1(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_from timestamptz; v_out jsonb; v_no jsonb := jsonb_build_object('ok', false, 'error', 'slot_not_open', 'message', 'That time is gone. Look at the bill again.');
begin
  if coalesce(p ->> 'deliver_from', '') = '' then return place_order_v3(p); end if;
  begin v_from := (p ->> 'deliver_from')::timestamptz; exception when others then return v_no; end;
  perform pg_advisory_xact_lock(hashtextextended('later:' || (p ->> 'kitchen') || ':' || extract(epoch from v_from)::text, 0));
  if exists (select 1 from orders where session_id = p ->> 'session' and client_order_key = p ->> 'key') then return place_order_v3(p); end if;   -- the same order sent again: it has its time already
  if not later_slot_ok((p ->> 'kitchen')::uuid, v_from) then return v_no; end if;
  perform set_config('goserve.deliver_from', v_from::text, true);
  v_out := place_order_v3(p);
  perform set_config('goserve.deliver_from', '', true);
  return v_out;
exception when others then
  perform set_config('goserve.deliver_from', '', true);
  if sqlerrm like 'slot_not_open%' then return v_no; end if;
  raise;
end $$;
revoke all on function place_order_later_v1(jsonb) from public, anon, authenticated; grant execute on function place_order_later_v1(jsonb) to service_role;

-- The time is written with the order, not after it: the kitchen's ring reads the row in the same moment. The promise is the end of the half hour. Ready by: when the rider must leave to be there at its start.
create or replace function orders_later_set() returns trigger language plpgsql security definer set search_path = public as $$
declare v text := current_setting('goserve.deliver_from', true); k kitchens; d pin_points; r jsonb; v_ride numeric := 0;
begin
  if coalesce(v, '') = '' then return new; end if;
  new.deliver_from := v::timestamptz;
  new.promised_at := new.deliver_from + make_interval(mins => ai_nudge_rule('slotMinutes', 30));
  select * into k from kitchens where id = new.kitchen_id; select * into d from pin_points where pin = new.pin_code; r := eta_rules();
  if k.lat is not null and coalesce(new.drop_lat, d.lat) is not null then v_ride := distance_m(k.lat, k.lng, coalesce(new.drop_lat, d.lat), coalesce(new.drop_lng, d.lng)) * (r ->> 'detour')::numeric / (r ->> 'speed_m_min')::numeric; end if;
  -- Late is what comes after the half hour he chose. Every count of late orders (the owner's alarm, Numbers, the morning line) allows 10 minutes after arrive_by: so arrive_by stands 10 minutes before the end.
  new.arrive_by := new.promised_at - interval '10 minutes'; new.ready_by := new.deliver_from - make_interval(mins => ceil(v_ride)::integer);
  return new;
end $$;
revoke all on function orders_later_set() from public, anon, authenticated;
drop trigger if exists orders_later_set on orders;
create trigger orders_later_set before insert on orders for each row execute function orders_later_set();   -- by its name before orders_later_slot_guard and orders_promise
-- A yes that comes so late that the food cannot be ready by then: the times move, as for an order for now.
create or replace function orders_later_times() returns trigger language plpgsql security definer set search_path = public as $$
declare k kitchens; v_ride interval;
begin
  if new.deliver_from is null or new.status <> 'accepted' or old.status = 'accepted' or new.ready_by is null then return new; end if;
  select * into k from kitchens where id = new.kitchen_id;
  if new.ready_by < now() + make_interval(mins => coalesce(prep_now(k), 20)) then
    v_ride := greatest(coalesce(new.deliver_from - new.ready_by, interval '0'), interval '0');
    new.ready_by := now() + make_interval(mins => coalesce(prep_now(k), 20)); new.arrive_by := new.ready_by + v_ride;
  end if;
  return new;
end $$;
revoke all on function orders_later_times() from public, anon, authenticated;
drop trigger if exists orders_later_times on orders;
create trigger orders_later_times before update of status on orders for each row execute function orders_later_times();

-- A full kitchen takes no order for now. One for later is what it is offered in its place, so that one passes.
create or replace function orders_zone_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.deliver_from is null and dispatch_batch_on() and exists (select 1 from zone_state z where z.kitchen_id = new.kitchen_id and z.state = 'closed') then raise exception 'zone_closed'; end if;
  return new;
end $$;

-- What the customer reads while the kitchen has not finished: the minutes to the time he asked for, never the minutes an order for now would take.
create or replace function ai_later_eta() returns trigger language plpgsql security definer set search_path = public as $$
declare o orders; v_min integer;
begin
  if new.eta_lo_min is null then return new; end if;
  select * into o from orders where id = new.order_id;
  if o.deliver_from is null or o.status not in ('placed', 'accepted', 'preparing') then return new; end if;
  v_min := ceil(extract(epoch from o.deliver_from - now()) / 60);
  if v_min > new.eta_lo_min then
    new.eta_hi_min := v_min + coalesce(new.eta_hi_min - new.eta_lo_min, 0); new.eta_lo_min := v_min; new.eta_min := v_min; new.eta_late := false;
  end if;
  return new;
end $$;
revoke all on function ai_later_eta() from public, anon, authenticated;
drop trigger if exists ai_later_eta on order_tracking;
create trigger ai_later_eta before insert or update on order_tracking for each row execute function ai_later_eta();

-- What the bill needs to offer a later time: how busy the kitchen is, its hours, how many orders each coming half hour holds, and the minutes an order for now is promised. No person in it.
create or replace function later_offer_v1(p_kitchen uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k kitchens; z record;
begin
  if auth.uid() is null then return null; end if;
  select * into k from kitchens where id = p_kitchen;
  if k.id is null then return null; end if;
  select * into z from zone_rush_v1(p_kitchen);
  return jsonb_build_object('now', now(), 'state', case when z.state = 'open' and k.busy_until > now() then 'slow' else z.state end, 'waiting', z.waiting, 'riders', z.riders,
    'hours', jsonb_build_object('open', k.open, 'active', k.active, 'opensAt', k.opens_at, 'closesAt', k.closes_at),
    'booked', coalesce((select jsonb_object_agg(to_char(slot_from at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), booked) from later_slot_counts_v1(p_kitchen)), '{}'),
    'nowMin', (on_time_promise_rules() ->> 'promise_min')::integer + busy_extra(k.busy_until));
end $$;
revoke all on function later_offer_v1(uuid) from public, anon; grant execute on function later_offer_v1(uuid) to authenticated;
-- The customer's own order: the time he asked for.
create or replace function my_later_v1(p_order uuid) returns timestamptz language sql stable security definer set search_path = public as $$
  select deliver_from from orders where id = p_order and session_id = auth.uid()::text $$;
revoke all on function my_later_v1(uuid) from public, anon; grant execute on function my_later_v1(uuid) to authenticated;
-- The kitchen's orders with a time: for when, and when to start so that it is ready as the rider must leave.
create or replace function kitchen_later_v1(p_kitchen uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k kitchens;
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then raise exception 'not_staff' using errcode = '42501'; end if;
  select * into k from kitchens where id = p_kitchen;
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'for', o.deliver_from, 'start', greatest(o.ready_by - make_interval(mins => coalesce(k.prep_minutes, 20)), o.created_at)) order by o.deliver_from)
    from orders o where o.kitchen_id = p_kitchen and o.deliver_from is not null and o.status in ('placed', 'accepted', 'preparing')), '[]');
end $$;
revoke all on function kitchen_later_v1(uuid) from public, anon; grant execute on function kitchen_later_v1(uuid) to authenticated;
