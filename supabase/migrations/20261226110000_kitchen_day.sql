-- The kitchen's day (design review CR-0107 to 0111, 0114; owner, 24 Dec 2026).
-- 1 Open, Busy, Closed: Busy adds 15 minutes to every time a customer is given, for one hour, and ends by itself.
-- 2 A dish that ran out today is back tomorrow by itself. What the admin took off the menu stays off.
-- 3 Decline with one tap on a reason: the words the customer reads are made here, and a sold-out dish leaves the menu in the same moment.
-- 4 What customers said: the last 7 days of a kitchen's food, without names, without numbers, and only from those who let their stars be shown.
-- Undo: the functions below; columns kitchens.busy_until, menu_items.ran_out_at, orders.cancel_code; the job goserve-morning; put back orders_times, orders_set_promise and refresh_order_tracking of 20261225180000 and before.

-- 1 --
alter table kitchens add column busy_until timestamptz;
create function busy_extra(p_until timestamptz) returns integer language sql stable as $$ select case when p_until > now() then 15 else 0 end $$;
create function prep_now(k kitchens) returns integer language sql stable set search_path = public as $$ select k.prep_minutes + busy_extra(k.busy_until) $$;
CREATE OR REPLACE FUNCTION public.orders_set_promise()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.promised_at := coalesce(new.promised_at, now() + make_interval(mins => (on_time_promise_rules() ->> 'promise_min')::integer + busy_extra((select busy_until from kitchens where id = new.kitchen_id))));
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.orders_times()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k kitchens; d pin_points; v jsonb; v_ride numeric := 0;
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' and new.ready_by is null then
    select * into k from kitchens where id = new.kitchen_id;
    select * into d from pin_points where pin = new.pin_code;
    v := eta_rules();
    if k.lat is not null and coalesce(new.drop_lat, d.lat) is not null then
      v_ride := distance_m(k.lat, k.lng, coalesce(new.drop_lat, d.lat), coalesce(new.drop_lng, d.lng)) * (v ->> 'detour')::numeric / (v ->> 'speed_m_min')::numeric;
    end if;
    new.ready_by := now() + make_interval(mins => coalesce(prep_now(k), 20));
    new.arrive_by := new.ready_by + make_interval(mins => ceil(v_ride)::integer);
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.refresh_order_tracking(p_order uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  o orders;
  k kitchens;
  r riders;
  d pin_points;
  v_rules jsonb := eta_rules();
  v_speed numeric := (v_rules ->> 'speed_m_min')::numeric;
  v_detour numeric := (v_rules ->> 'detour')::numeric;
  v_dlat double precision;
  v_dlng double precision;
  v_lo numeric;
  v_ride_out numeric;
  v_ride_in numeric;
  v_lo_min integer;
  v_hi_min integer;
  v_late boolean := false;
  v_floor integer;
begin
  select * into o from orders where id = p_order;
  if o.id is null then
    return;
  end if;
  select * into r from riders where user_id = o.rider_id;
  select * into k from kitchens where id = o.kitchen_id;
  select * into d from pin_points where pin = o.pin_code;
  v_dlat := coalesce(o.drop_lat, d.lat);
  v_dlng := coalesce(o.drop_lng, d.lng);
  if v_dlat is not null and k.lat is not null then
    v_ride_out := distance_m(k.lat, k.lng, v_dlat, v_dlng) * v_detour / v_speed;   -- kitchen to drop point
    if o.status = 'placed' then
      v_lo := prep_now(k) + v_ride_out;
    elsif o.status in ('accepted', 'preparing') then
      v_lo := greatest(0, extract(epoch from coalesce(o.ready_by, coalesce(o.accepted_at, now()) + make_interval(mins => k.prep_minutes)) - now()) / 60.0) + v_ride_out;
    elsif o.status = 'ready' then
      v_lo := v_ride_out + case when r.user_id is not null and r.lat is not null then distance_m(r.lat, r.lng, k.lat, k.lng) * v_detour / v_speed else 0 end;
    elsif o.status = 'out_for_delivery' and r.user_id is not null and r.lat is not null then
      v_lo := distance_m(r.lat, r.lng, v_dlat, v_dlng) * v_detour / v_speed;
    end if;
  end if;
  if v_lo is not null then
    v_lo_min := ceil(v_lo)::integer;
    v_hi_min := ceil(v_lo + (v_rules ->> 'buffer_min')::numeric)::integer;
    v_late := o.promised_at is not null and now() + make_interval(mins => v_lo_min) > o.promised_at;
    -- Item 33: the least the steps still left can take. Before Ready it is the ride out; at Ready the ride out plus the rider to the kitchen; on the way 1.
    v_floor := case when o.status in ('placed', 'accepted', 'preparing') then ceil(v_ride_out)::integer when o.status = 'ready' then ceil(v_lo)::integer else 1 end;
  end if;
  -- Story 1497: rider_at is the time of the rider's last ping (never now()); drop_lat, drop_lng are the order's own point, with no postal code fallback.
  insert into order_tracking (order_id, session_id, status, rider_lat, rider_lng, rider_at, drop_lat, drop_lng, eta_min, eta_lo_min, eta_hi_min, eta_late, eta_floor_min, updated_at)
  values (o.id, o.session_id, o.status, case when o.status in ('ready', 'out_for_delivery') then r.lat end, case when o.status in ('ready', 'out_for_delivery') then r.lng end,
          case when o.status in ('ready', 'out_for_delivery') and r.lat is not null then r.located_at end, o.drop_lat, o.drop_lng,
          v_lo_min, v_lo_min, v_hi_min, v_late, v_floor, now())
  on conflict (order_id) do update set status = excluded.status, rider_lat = excluded.rider_lat, rider_lng = excluded.rider_lng, rider_at = excluded.rider_at,
    drop_lat = excluded.drop_lat, drop_lng = excluded.drop_lng, eta_min = excluded.eta_min,
    eta_lo_min = excluded.eta_lo_min, eta_hi_min = excluded.eta_hi_min, eta_late = excluded.eta_late, eta_floor_min = excluded.eta_floor_min, updated_at = excluded.updated_at;
end $function$;

create function kitchen_state_set_v1(p_kitchen uuid, p_state text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k kitchens;
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot change this kitchen.'); end if;
  if p_state is null or p_state not in ('open', 'busy', 'closed') then return jsonb_build_object('ok', false, 'error', 'invalid_state'); end if;
  update kitchens set open = p_state <> 'closed', busy_until = case when p_state = 'busy' then now() + interval '1 hour' end where id = p_kitchen returning * into k;
  if k.id is null then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot change this kitchen.'); end if;
  perform refresh_order_tracking(id) from orders where kitchen_id = p_kitchen and status = 'placed';   -- whoever waits for the yes sees the new time at once
  return jsonb_build_object('ok', true, 'open', k.open, 'busy_until', k.busy_until);
end $$;
revoke all on function kitchen_state_set_v1(uuid, text) from public, anon; grant execute on function kitchen_state_set_v1(uuid, text) to authenticated;

-- 2 --
alter table menu_items add column ran_out_at timestamptz;   -- set when the kitchen, not the admin, says a dish has run out
create function menu_ran_out() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.available then new.ran_out_at := null;
  elsif old.available then new.ran_out_at := case when coalesce(is_admin(), false) and not coalesce(is_my_kitchen(new.kitchen_id), false) then null else now() end;
  else new.ran_out_at := old.ran_out_at; end if;
  return new;
end $$;
revoke all on function menu_ran_out() from public, anon, authenticated;
create trigger zz_menu_ran_out before update of available on menu_items for each row execute function menu_ran_out();   -- zz: after the check of what staff may change
create function kitchens_morning_v1() returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  update menu_items m set available = true, back_soon_at = null from kitchens k   -- 4 hours: a kitchen that cooks past midnight keeps what ran out during its own night
   where k.id = m.kitchen_id and m.ran_out_at is not null and m.ran_out_at < now() - interval '4 hours'
     and (india_day(m.ran_out_at) < india_day()) and not (kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, now()) and m.ran_out_at > now() - interval '20 hours' and k.opens_at > k.closes_at);
  get diagnostics v = row_count;
  return v;
end $$;
revoke all on function kitchens_morning_v1() from public, anon, authenticated;
select cron.schedule('goserve-morning', '*/15 * * * *', 'select public.kitchens_morning_v1()');

-- 3 --
alter table orders add column cancel_code text check (cancel_code in ('sold_out', 'too_many', 'no_power', 'closing', 'no_staff', 'other'));   -- why the kitchen said no, for counting; cancel_reason is what the customer reads
grant update (cancel_code) on orders to service_role;   -- every column but status, as before
create function kitchen_decline_v1(p_order uuid, p_code text, p_dishes uuid[] default '{}', p_words text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; v_names text[]; v_words text := nullif(btrim(regexp_replace(coalesce(p_words, ''), '\s+', ' ', 'g')), ''); v_res jsonb;
begin
  select * into o from orders where id = p_order;
  if o.id is null or not coalesce(is_admin() or is_my_kitchen(o.kitchen_id), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this step on this order.'); end if;
  if p_code is null or p_code not in ('sold_out', 'too_many', 'no_power', 'closing', 'no_staff', 'other') then return jsonb_build_object('ok', false, 'error', 'invalid_reason', 'message', 'Tap a reason.'); end if;
  if p_code = 'sold_out' then
    select array_agg(distinct i ->> 'name') into v_names from jsonb_array_elements(o.items) i where (i ->> 'menu_item_id') = any (p_dishes::text[]);
    if v_names is null then return jsonb_build_object('ok', false, 'error', 'which_dish', 'message', 'Tap the dish that is sold out.'); end if;
  elsif p_code = 'other' and (v_words is null or char_length(v_words) not between 5 and 160) then
    return jsonb_build_object('ok', false, 'error', 'words', 'message', 'Write a few words for the customer.');
  end if;
  v_words := case p_code
    when 'sold_out' then 'Sorry, ' || case when cardinality(v_names) = 1 then v_names[1] || ' is' else array_to_string(v_names[1:cardinality(v_names) - 1], ', ') || ' and ' || v_names[cardinality(v_names)] || ' are' end || ' sold out today, so we cannot make this order.'
    when 'too_many' then 'Sorry, we have too many orders right now, so we cannot make this one.'
    when 'no_power' then 'Sorry, our gas or power is out, so we cannot make this order.'
    when 'closing' then 'Sorry, we are closing now, so we cannot make this order.'
    when 'no_staff' then 'Sorry, we do not have enough staff right now, so we cannot make this order.'
    else v_words end;
  if char_length(v_words) > 200 then v_words := 'Sorry, some of these dishes are sold out today, so we cannot make this order.'; end if;
  if o.status = 'cancelled' and o.cancelled_by = 'kitchen' then v_res := jsonb_build_object('ok', true, 'order', to_jsonb(o));   -- the same tap again after a lost answer
  else v_res := act_on_order(o.id, 'cancel', v_words); end if;
  if coalesce((v_res ->> 'ok')::boolean, false) then
    update orders set cancel_code = p_code where id = o.id and cancel_code is null;
  else return v_res; end if;
  if p_code = 'sold_out' then update menu_items set available = false where id = any (p_dishes) and kitchen_id = o.kitchen_id and available and exists (select 1 from jsonb_array_elements(o.items) i where (i ->> 'menu_item_id') = menu_items.id::text); end if;
  return v_res;
end $$;
revoke all on function kitchen_decline_v1(uuid, text, uuid[], text) from public, anon; grant execute on function kitchen_decline_v1(uuid, text, uuid[], text) to authenticated;

-- 4 --
create function kitchen_said_v1(p_kitchen uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then raise exception 'not_staff' using errcode = '42501'; end if;
  return (
    with r as (
      select o.id, o.items, t.food_score as stars, w.reasons, w.words, w.dishes, greatest(t.updated_at, w.updated_at) as at
      from orders o join order_ratings t on t.order_id = o.id left join order_words w on w.order_id = o.id and w.about = 'food'
      where o.kitchen_id = p_kitchen and o.status = 'delivered' and t.food_score is not null and t.updated_at > now() - interval '7 days'
        and (o.session_id !~ '^[0-9a-f-]{36}$' or chose(o.session_id::uuid, 'P6'))
    ), d as (   -- the dish somebody pointed at; an order with one dish needs no pointing
      select r.id, i ->> 'name' as name from r, jsonb_array_elements(r.items) i
      where (i ->> 'menu_item_id') = any (r.dishes::text[]) or (coalesce(cardinality(r.dishes), 0) = 0 and jsonb_array_length(r.items) = 1)
    ), c as (select r.stars = 5 as loved, x as reason, count(distinct r.id) as n from r, unnest(r.reasons) x where x <> 'other' group by 1, 2),
    top as (select distinct on (r.stars = 5, x) r.stars = 5 as loved, x as reason, d.name, count(distinct r.id) as n from r join d on d.id = r.id, unnest(r.reasons) x group by 1, 2, 3 order by 1, 2, 4 desc, 3)
    select jsonb_build_object(
      'orders', (select count(*) from r), 'food', (select round(avg(stars), 1) from r),
      'better', coalesce((select jsonb_agg(jsonb_build_object('reason', c.reason, 'n', c.n, 'dish', t.name, 'dish_n', t.n) order by c.n desc, c.reason) from c left join top t using (loved, reason) where not c.loved), '[]'),
      'loved', coalesce((select jsonb_agg(jsonb_build_object('reason', c.reason, 'n', c.n) order by c.n desc, c.reason) from c where c.loved), '[]'),
      'words', coalesce((select jsonb_agg(jsonb_build_object('stars', stars, 'words', words, 'dish', name, 'reason', reason, 'at', at) order by stars, at desc) from (
        select r.stars, regexp_replace(r.words, '[0-9०-९]{5,}', '…', 'g') as words, (select name from d where d.id = r.id order by name limit 1) as name, (select x from unnest(r.reasons) x where x <> 'other' limit 1) as reason, r.at
        from r where r.words is not null order by r.stars, r.at desc limit 20) q), '[]')));
end $$;
revoke all on function kitchen_said_v1(uuid) from public, anon; grant execute on function kitchen_said_v1(uuid) to authenticated;
