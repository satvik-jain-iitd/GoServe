-- Stage 9, web: the reasons this app already keeps (orders.cancel_code, orders.refuse_code, order_words) flow into the AI part's own tables, so nobody is asked twice.
-- Undo: drop the functions and triggers named ai_*; admin_missed_v1, admin_ai_day_v1, candidate_place_remove_v1.

-- 1. A2: one stop_reasons line for each order that ended early. Our finer word stands beside the code.
create or replace function ai_stop_code(p_by text, p_word text) returns text language sql immutable set search_path = public as $$
  select case p_by
    when 'kitchen' then case p_word when 'sold_out' then 'dish_finished' when 'too_many' then 'too_busy' when 'closing' then 'closing' when 'no_power' then 'kitchen_problem' when 'no_staff' then 'kitchen_problem' else 'other' end
    when 'rider' then case p_word when 'nobody' then 'not_at_home' when 'no_answer' then 'not_at_home' when 'refused' then 'refused_at_door' when 'wrong_address' then 'address_not_found' else 'other' end
    when 'admin' then case p_word when 'twice' then 'ordered_by_mistake' when 'wrong_address' then 'address_not_found' when 'customer_asked' then 'customer_asked' when 'no_rider' then 'no_rider' when 'cannot_cook' then 'kitchen_cannot_cook' else 'other' end
    else case p_word when 'mistake' then 'ordered_by_mistake' when 'too_long' then 'too_slow' when 'changed_mind' then 'changed_mind' else 'other' end end $$;
create or replace function ai_stop_put(p_order uuid, p_by text, p_word text) returns void language plpgsql security definer set search_path = public as $$
declare v_code text := ai_stop_code(p_by, p_word);
begin
  if p_word is null then return; end if;
  update stop_reasons set code = v_code, words = p_word, at = now() where order_id = p_order and by_role = p_by and not is_fix;
  if not found then insert into stop_reasons (order_id, code, words, by_role) values (p_order, v_code, p_word, p_by); end if;
exception when others then raise warning 'ai_stop_put: %', sqlerrm; end $$;   -- the order goes on, whatever happens here
create or replace function ai_on_order_end() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.refuse_code is not null then perform ai_stop_put(new.id, 'rider', new.refuse_code);
  elsif new.cancelled_by in ('kitchen', 'admin') then perform ai_stop_put(new.id, new.cancelled_by, new.cancel_code); end if;
  return null;
end $$;
drop trigger if exists zy_ai_order_end on orders;
create trigger zy_ai_order_end after update of status, cancel_code, refuse_code on orders for each row when (new.status = 'cancelled') execute function ai_on_order_end();
create or replace function ai_on_cancel_words() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.about = 'cancel' then perform ai_stop_put(new.order_id, 'customer', new.reasons[1]); end if; return null; end $$;
drop trigger if exists zy_ai_cancel_words on order_words;
create trigger zy_ai_cancel_words after insert or update of reasons on order_words for each row execute function ai_on_cancel_words();

-- 2. A1: the orders we could not take, as the logic reads them. Who asked is a short code; a person who switched off Learn from my orders is left out.
create or replace function admin_missed_v1(p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_from timestamptz := p_from::timestamp at time zone 'Asia/Kolkata'; v_to timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_to - p_from > 62 or p_to < p_from then raise exception 'invalid_days'; end if;
  return jsonb_build_object(
    'lines', coalesce((select jsonb_agg(jsonb_build_object('id', l.id::text, 'kind', l.kind, 'stage', l.stage, 'kitchenId', l.kitchen_id, 'dishes', l.dishes, 'pin', l.pin, 'at', l.at, 'who', left(md5(l.user_id::text), 12)) order by l.at)
      from lost_demand l where l.at >= v_from and l.at < v_to and chose(l.user_id, 'P4') and not exists (select 1 from kitchens k where k.id = l.kitchen_id and k.synthetic)), '[]'),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('who', left(md5(o.session_id), 12), 'kitchenId', o.kitchen_id, 'at', o.created_at, 'dishIds', (select coalesce(jsonb_agg(e ->> 'menu_item_id'), '[]') from jsonb_array_elements(o.items) e)))
      from orders o where o.created_at >= v_from and o.created_at < v_to + interval '1 hour' and o.status <> 'cancelled' and exists (select 1 from lost_demand l where l.user_id::text = o.session_id and l.at >= v_from and l.at < v_to)), '[]'),
    'dishes', coalesce((select jsonb_object_agg(m.id, m.name) from menu_items m where m.id::text in (select d ->> 'id' from lost_demand l, jsonb_array_elements(l.dishes) d where l.at >= v_from and l.at < v_to)), '{}'));
end $$;
revoke all on function admin_missed_v1(date, date) from public, anon; grant execute on function admin_missed_v1(date, date) to authenticated;

-- 3. F5, F3, 6: what a day's page adds to its numbers: why orders ended, what is missing in the record, the food left over.
create or replace function admin_ai_day_v1(p_day date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_from timestamptz := p_day::timestamp at time zone 'Asia/Kolkata'; v_to timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  return (with o as (select o.* from orders o join kitchens k on k.id = o.kitchen_id where o.created_at >= v_from and o.created_at < v_to and not k.synthetic),
    ended as (select case when o.refuse_code is not null then 'rider' when o.cancelled_by in ('kitchen', 'admin', 'customer') then o.cancelled_by else 'none' end as who,
        case when o.refuse_code is not null then o.refuse_code when o.cancelled_by in ('kitchen', 'admin') then coalesce(o.cancel_code, 'other') when o.cancelled_by = 'customer' then coalesce((select w.reasons[1] from order_words w where w.order_id = o.id and w.about = 'cancel'), 'unsaid')
             when o.cancel_reason like 'The kitchen did not answer%' then 'no_answer_kitchen' else 'other' end as why from o where o.status = 'cancelled'),
    ready as (select o.kitchen_id, count(*) as n from o where o.status = 'delivered' and not exists (select 1 from order_events e where e.order_id = o.id and e.event = 'order.ready') group by 1),
    trips as (select o.rider_id, min(e.created_at) filter (where e.event = 'order.picked_up') as a, min(e.created_at) filter (where e.event = 'order.delivered') as b from o join order_events e on e.order_id = o.id where o.rider_id is not null and o.status = 'delivered' group by o.id, o.rider_id),
    marks as (select rider_id, a as at from trips where a is not null and b is not null union select rider_id, b from trips where a is not null and b is not null
              union select t.rider_id, p.at from trips t join rider_pings p on p.user_id = t.rider_id and p.at between t.a and t.b),
    steps as (select rider_id, at as b, lag(at) over (partition by rider_id order by at) as a from marks),
    dark as (select distinct on (s.rider_id) s.rider_id, s.a, s.b from steps s where s.b - s.a >= interval '5 minutes' and exists (select 1 from trips t where t.rider_id = s.rider_id and s.a >= t.a and s.b <= t.b) order by s.rider_id, s.b - s.a desc),
    counts as (select distinct on (c.kitchen_id, c.dish_id) c.cooked, c.left_over from dish_day_counts c join kitchens k on k.id = c.kitchen_id where c.day = p_day and not k.synthetic order by c.kitchen_id, c.dish_id, c.saved_at desc, c.id desc)
    select jsonb_build_object('day', p_day,
      'ended', coalesce((select jsonb_agg(jsonb_build_object('who', who, 'why', why, 'n', n) order by n desc, who, why) from (select who, why, count(*) as n from ended group by 1, 2) x), '[]'),
      'no_ready', coalesce((select jsonb_agg(jsonb_build_object('kitchen_id', k.id, 'kitchen', k.name, 'n', r.n) order by r.n desc, k.name) from ready r join kitchens k on k.id = r.kitchen_id), '[]'),
      'dark', coalesce((select jsonb_agg(jsonb_build_object('rider_id', d.rider_id, 'name', r.name, 'from', d.a, 'to', d.b) order by d.b - d.a desc) from dark d join riders r on r.user_id = d.rider_id), '[]'),
      'plates', (select coalesce(sum(cooked), 0) from counts), 'left', (select coalesce(sum(left_over), 0) from counts)));
end $$;
revoke all on function admin_ai_day_v1(date) from public, anon; grant execute on function admin_ai_day_v1(date) to authenticated;

-- 4. 9: a place he does not want any more.
create or replace function candidate_place_remove_v1(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from candidate_places where id = p_id;
  return jsonb_build_object('ok', found);
end $$;
revoke all on function candidate_place_remove_v1(uuid) from public, anon; grant execute on function candidate_place_remove_v1(uuid) to authenticated;
do $$ declare f text; begin foreach f in array array['ai_stop_code(text, text)', 'ai_stop_put(uuid, text, text)', 'ai_on_order_end()', 'ai_on_cancel_words()'] loop execute 'revoke all on function ' || f || ' from public, anon, authenticated'; end loop; end $$;

-- 5. Whoever switched off Learn from my orders leaves no line here at all.
create or replace function ai_lost_asks() returns trigger language plpgsql security definer set search_path = public as $$ begin return case when chose(new.user_id, 'P4') then new end; end $$;
revoke all on function ai_lost_asks() from public, anon, authenticated;
drop trigger if exists a_ai_lost_asks on lost_demand;
create trigger a_ai_lost_asks before insert on lost_demand for each row execute function ai_lost_asks();

-- 6. 9: everything the page Where to open next stands on, in one read: people for each pin and day, where the pins lie, the places he added.
create or replace function admin_next_v1() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_to date := india_day(); v_days jsonb;
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('pin', d.pin, 'day', d.day, 'lookedNotAsked', d.looked_not_asked, 'askers', d.askers)), '[]') into v_days from next_kitchen_demand_v1(v_to - 60, v_to) d;
  return jsonb_build_object('pinDays', v_days,
    -- Our list of pins is an old one and misses many (all of Noida's new sectors): there the middle of those who asked stands in, rounded to about a kilometre, so that it is nobody's home.
    'centres', coalesce((select jsonb_object_agg(w.pin, jsonb_build_object('lat', coalesce(p.lat, w.lat), 'lng', coalesce(p.lng, w.lng))) from (
        select d.pin, (select round(avg(r.lat)::numeric, 2)::float8 from area_requests r where r.pin = d.pin) as lat, (select round(avg(r.lng)::numeric, 2)::float8 from area_requests r where r.pin = d.pin) as lng
          from (select x ->> 'pin' as pin from jsonb_array_elements(v_days) x union select r.pin from area_requests r where r.told_at is null) d) w
        left join pincodes p on p.pin = w.pin where coalesce(p.lat, w.lat) is not null and coalesce(p.lng, w.lng) is not null), '{}'),
    'waiting', coalesce((select jsonb_object_agg(pin, n) from (select pin, count(*) as n from area_requests where told_at is null group by pin) w), '{}'),
    'places', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'lat', c.lat, 'lng', c.lng, 'rentPaise', c.rent_paise) order by c.added_at) from candidate_places c), '[]'));
end $$;
revoke all on function admin_next_v1() from public, anon; grant execute on function admin_next_v1() to authenticated;
