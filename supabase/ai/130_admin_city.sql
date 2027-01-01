-- Stage 9, web (CR-0145): riders by the hour, the pin that looks wrong and the spot that takes its place for the rider, and the one quiet line on an order.
-- Undo: drop functions admin_riders_ai_v1, admin_pins_v1, door_spot_set_v1, rider_spots_v1, admin_risk_v1; drop table door_spots.

-- 1. A4: the orders of the same weekday in the last four weeks for each kitchen, and how long a trip takes (the middle of the last 28 days, from 20 trips on).
create or replace function admin_riders_ai_v1() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_day date := india_day(); v_from timestamptz := (v_day - 28)::timestamp at time zone 'Asia/Kolkata'; v_today timestamptz := v_day::timestamp at time zone 'Asia/Kolkata';
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  return (with no4 as (select user_id::text as who from (select distinct on (user_id) user_id, given from consent_lines where purpose = 'P4' order by user_id, at desc, id desc) c where not given),
    o as (select o.kitchen_id, to_char(o.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24') as slot, count(*) as n from orders o join kitchens k on k.id = o.kitchen_id
           where not k.synthetic and k.active and o.created_at >= v_from and o.created_at < v_today and extract(isodow from o.created_at at time zone 'Asia/Kolkata') = extract(isodow from v_day) and not exists (select 1 from no4 where who = o.session_id) group by 1, 2),
    trips as (select extract(epoch from min(e.created_at) filter (where e.event = 'order.delivered') - min(e.created_at) filter (where e.event = 'order.picked_up')) / 60 as m from order_events e join orders x on x.id = e.order_id where x.created_at >= v_from and x.status = 'delivered' and e.event in ('order.picked_up', 'order.delivered') group by e.order_id),
    good as (select m from trips where m between 5 and 120)
    select jsonb_build_object('day', v_day, 'orders', coalesce((select jsonb_object_agg(kitchen_id, s) from (select kitchen_id, jsonb_object_agg(slot, n) as s from o group by 1) x), '{}'),
      'special', coalesce((select jsonb_agg(distinct s.day) from special_days s where s.day between v_day - 28 and v_day), '[]'),
      'trip_min', (select case when count(*) >= 20 then round(percentile_cont(0.5) within group (order by m)) end from good)));
end $$;
revoke all on function admin_riders_ai_v1() from public, anon; grant execute on function admin_riders_ai_v1() to authenticated;

-- 2. A3: his yes or no to a spot, by customer and place. The customer's own pin is never changed.
create table if not exists door_spots (
  id bigint generated always as identity primary key, session_id text not null, pin_lat double precision not null, pin_lng double precision not null,
  lat double precision, lng double precision, used boolean not null, at timestamptz not null default now(), by_user uuid default auth.uid(), check (not used or (lat is not null and lng is not null)));
create index if not exists door_spots_who on door_spots (session_id, at desc);
alter table door_spots enable row level security; revoke all on door_spots from public, anon, authenticated;
create or replace function ai_metres(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision) returns double precision language sql immutable set search_path = public as $$
  select 2 * 6371008.8 * asin(least(1, sqrt(sin(radians(b_lat - a_lat) / 2) ^ 2 + cos(radians(a_lat)) * cos(radians(b_lat)) * sin(radians(b_lng - a_lng) / 2) ^ 2))) $$;
revoke all on function ai_metres(double precision, double precision, double precision, double precision) from public, anon, authenticated;
-- Only the customers whose last deliveries mostly ended more than 50 m from the pin, and whose place has no answer yet: the rule itself (three stops that agree) runs in the app.
create or replace function admin_pins_v1() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  return (with d as (select d.*, o.session_id, o.customer_name, o.kitchen_id, k.name as kitchen, o.address,
                       ai_metres(d.pin_lat, d.pin_lng, (d.fixes -> -1 ->> 'lat')::float8, (d.fixes -> -1 ->> 'lng')::float8) as off from door_rows d join orders o on o.id = d.order_id join kitchens k on k.id = o.kitchen_id
                      where d.pin_lat is not null and d.delivered_at >= now() - interval '30 days' and jsonb_array_length(d.fixes) > 0 and chose(o.session_id::uuid, 'P4')),
    who as (select session_id from d group by 1 having count(*) filter (where off > 50) >= 3 order by max(delivered_at) desc limit 20)
    select coalesce(jsonb_agg(jsonb_build_object('order', d.order_id, 'who', md5(d.session_id), 'name', d.customer_name, 'kitchen', d.kitchen, 'pin', jsonb_build_object('lat', d.pin_lat, 'lng', d.pin_lng), 'fixes', d.fixes, 'arriving', d.arriving_at, 'delivered', d.delivered_at) order by d.delivered_at desc), '[]')
      from d join who w using (session_id) where not exists (select 1 from door_spots s where s.session_id = d.session_id and ai_metres(s.pin_lat, s.pin_lng, d.pin_lat, d.pin_lng) <= 20));
end $$;
revoke all on function admin_pins_v1() from public, anon; grant execute on function admin_pins_v1() to authenticated;
create or replace function door_spot_set_v1(p_order uuid, p_used boolean, p_lat double precision default null, p_lng double precision default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if not coalesce(is_admin(), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  select o.session_id, d.pin_lat, d.pin_lng into v from door_rows d join orders o on o.id = d.order_id where d.order_id = p_order;
  if v.pin_lat is null then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'This place is gone.'); end if;
  if p_used is null or (p_used and (p_lat is null or p_lng is null or ai_metres(v.pin_lat, v.pin_lng, p_lat, p_lng) > 1000)) then return jsonb_build_object('ok', false, 'error', 'bad_spot', 'message', 'This spot is too far from the pin.'); end if;   -- a slip of the rider's phone never sends the next one far away
  insert into door_spots (session_id, pin_lat, pin_lng, lat, lng, used) values (v.session_id, v.pin_lat, v.pin_lng, case when p_used then p_lat end, case when p_used then p_lng end, p_used);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function door_spot_set_v1(uuid, boolean, double precision, double precision) from public, anon; grant execute on function door_spot_set_v1(uuid, boolean, double precision, double precision) to authenticated;
-- The rider's own live orders, with the spot where one is in use. The last answer for a place counts.
create or replace function rider_spots_v1() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(o.id, jsonb_build_object('lat', s.lat, 'lng', s.lng)), '{}') from orders o
    cross join lateral (select x.* from door_spots x where x.session_id = o.session_id and ai_metres(x.pin_lat, x.pin_lng, o.drop_lat, o.drop_lng) <= 20 order by x.at desc, x.id desc limit 1) s
   where o.rider_id = auth.uid() and o.status in ('accepted', 'preparing', 'ready', 'out_for_delivery') and o.drop_lat is not null and s.used $$;
revoke all on function rider_spots_v1() from public, anon; grant execute on function rider_spots_v1() to authenticated;
-- A place goes with its account, like the pin; so do the lines of what he could not order.
create or replace function ai_spots_forget() returns trigger language plpgsql security definer set search_path = public as $$ begin delete from door_spots where session_id = old.id::text; delete from lost_demand where user_id = old.id; return null; end $$;
revoke all on function ai_spots_forget() from public, anon, authenticated;
drop trigger if exists ai_spots_forget on auth.users;
create trigger ai_spots_forget after delete on auth.users for each row execute function ai_spots_forget();

-- 3. A6: what the rule for Worth a look sees of one order; read when the admin opens it. It stops nothing and nobody else sees it.
create or replace function admin_risk_v1(p_order uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v orders; v_out jsonb;
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into v from orders where id = p_order; if v.id is null then return null; end if;
  select jsonb_build_object('pastDelivered', count(*) filter (where p.status = 'delivered' and p.money_due_reason is null), 'pastRefused', count(*) filter (where p.refuse_code = 'refused' or p.cancel_reason = 'refused_at_door'),
      'pastNotHome', count(*) filter (where p.refuse_code in ('nobody', 'no_answer') or p.cancel_reason = 'not_at_home'), 'pastMoneyNotCollected', count(*) filter (where p.money_due_reason is not null),
      'ordersLast60Min', count(*) filter (where p.created_at >= v.created_at - interval '60 minutes'), 'billRs', round(v.total_paise / 100.0), 'firstOrder', count(*) = 0, 'placedHour', extract(hour from v.created_at at time zone 'Asia/Kolkata')::int)
    into v_out from orders p where p.session_id = v.session_id and p.created_at < v.created_at;
  return v_out || jsonb_build_object('payAtDoor', v.payment_method = 'cod');
end $$;
revoke all on function admin_risk_v1(uuid) from public, anon; grant execute on function admin_risk_v1(uuid) to authenticated;
