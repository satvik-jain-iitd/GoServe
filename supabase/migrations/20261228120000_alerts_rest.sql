-- Stage 8 of the locked design: the lines of CR-0175's list that nobody sent yet. 010 we deliver there now · 011 the test ring · 020 what was wrong with a bad meal · 021 orders cannot come in ·
-- 025 we fixed it, written by a person · 006 the rider hears "I am coming" (his own right to read it stands since 20261225170000).
-- Undo: drop the functions and the table made here, the columns area_requests.told_at, the kind orders_stopped; tick_steps and notices_on_rating of 20261225180000.

-- 1. The test ring: the cook taps Ring once, or opens the kitchen. It goes the whole way: our server, Google, the phone.
create function ring_test_v1() returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me text := auth.uid()::text; v_kitchen uuid;
begin
  select kitchen_id into v_kitchen from kitchen_staff where user_id = auth.uid() limit 1;
  if v_kitchen is null then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only the kitchen''s staff can do this.'); end if;
  if not exists (select 1 from notice_devices where person = v_me and app = 'kitchen' and dead_at is null) then return jsonb_build_object('ok', false, 'error', 'no_phone', 'message', 'Turn on alerts first.'); end if;
  if exists (select 1 from notices where person = v_me and app = 'kitchen' and kind = 'kitchen_ring' and closed_at is null) then return jsonb_build_object('ok', true, 'rings_already', true); end if;   -- a real order is ringing: no test over it
  if (select count(*) from notices where person = v_me and kind = 'ring_test' and created_at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('ok', false, 'error', 'too_many', 'message', 'Wait a few minutes.'); end if;
  perform notice_put(v_me, 'kitchen', 'ring_test', 'ring_test', 'at:' || ms(clock_timestamp()), null, v_kitchen, jsonb_build_object('title', 'This phone rings', 'said', 'x', 'body', 'A new order sounds like this.', 'status', 'kitchen_test', 'url', '/kitchen/'), ms(clock_timestamp()), now() + interval '1 minute');
  perform notice_rounds(); perform notice_call();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function ring_test_v1() from public, anon; grant execute on function ring_test_v1() to authenticated;

-- 2. A bad meal: the stars at once, what was wrong as soon as he says it. The same line, silent.
create function notice_bad_meal(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
declare o orders; v_n integer; v_why text; v_t text;
begin
  select food_score into v_n from order_ratings where order_id = p_order;
  if v_n is null or v_n > 2 then return; end if;
  select * into o from orders where id = p_order;
  if o.id is null or exists (select 1 from kitchens where id = o.kitchen_id and synthetic) then return; end if;
  select case w.reasons[1] when 'bad_taste' then 'bad taste' when 'not_fresh' then 'not fresh' when 'cold' then 'came cold' when 'missing' then 'wrong or missing' when 'spilled' then 'spilled or open' end into v_why from order_words w where w.order_id = o.id and w.about = 'food';
  v_t := v_n || case when v_n = 1 then ' star' else ' stars' end || coalesce(': ' || v_why, ' for the food');
  perform notice_admins('bad_rating', 'rating:' || o.id, 'stars', o.id, o.kitchen_id, jsonb_build_object('title', v_t, 'said', v_t, 'body', dish_line(o.items, false) || ', ' || (select name from kitchens where id = o.kitchen_id) || '.', 'url', '/admin/?order_id=' || o.id), ms(clock_timestamp()));
  if notice_rounds(o.id) > 0 then perform notice_call(); end if;
end $$;
create or replace function notices_on_rating() returns trigger language plpgsql security definer set search_path = public as $$
begin perform notice_bad_meal(new.order_id); return null;
exception when others then raise warning 'notices_on_rating: %', sqlerrm; return null; end $$;
create function notices_on_words() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.about = 'food' then perform notice_bad_meal(new.order_id); end if; return null;
exception when others then raise warning 'notices_on_words: %', sqlerrm; return null; end $$;
create trigger zz_words_notices after insert or update of reasons on order_words for each row execute function notices_on_words();

-- 3. We deliver there now: one button of the admin's, then ten people a day, the longest wait first, only while it is true.
create table area_opens (pin text primary key check (pin ~ '^[0-9]{6}$'), place text not null check (char_length(place) between 2 and 40), at timestamptz not null default now());
alter table area_opens enable row level security; revoke all on area_opens from public, anon, authenticated;
alter table area_requests add column told_at timestamptz;
create function area_served(a area_requests) returns uuid language sql stable security definer set search_path = public as $$   -- a kitchen that cooks and reaches him, or null
  select k.id from kitchens k where k.active and not k.synthetic and (a.pin = any (k.pin_codes) or (a.lat is not null and k.lat is not null and distance_m(k.lat, k.lng, a.lat, a.lng) <= k.radius_m)) order by k.open desc, k.id limit 1 $$;
create function area_open_v1(p_pin text, p_place text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_wait integer;
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  if coalesce(p_pin, '') !~ '^[0-9]{6}$' or char_length(btrim(coalesce(p_place, ''))) not between 2 and 40 then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Name the place and its pin code.'); end if;
  if not exists (select 1 from area_requests a where a.pin = p_pin and area_served(a) is not null) then
    return jsonb_build_object('ok', false, 'error', 'not_served', 'message', case when exists (select 1 from area_requests where pin = p_pin) then 'No kitchen reaches this place yet.' else 'Nobody has asked for this place.' end); end if;
  insert into area_opens (pin, place) values (p_pin, btrim(p_place)) on conflict (pin) do update set place = excluded.place;
  select count(*) into v_wait from area_requests where pin = p_pin and told_at is null;
  return jsonb_build_object('ok', true, 'waiting', v_wait);
end $$;
revoke all on function area_open_v1(text, text) from public, anon; grant execute on function area_open_v1(text, text) to authenticated;
create function notices_area(p_now timestamptz default now()) returns void language plpgsql security definer set search_path = public as $$
declare a record; v_kitchen uuid; v_left integer;
begin
  if (p_now at time zone 'Asia/Kolkata')::time not between time '10:00' and time '21:00' then return; end if;
  for a in select x.*, p.place, row_number() over (partition by x.pin order by x.created_at, x.user_id) as n,
                  10 - (select count(*) from area_requests y where y.pin = x.pin and y.told_at >= (p_now at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata') as room
             from area_opens p join area_requests x on x.pin = p.pin and x.told_at is null and exists (select 1 from notice_devices d where d.person = x.user_id::text and d.app = 'customer' and d.dead_at is null) loop
    if a.n > a.room then continue; end if;
    v_kitchen := area_served((select z from area_requests z where z.user_id = a.user_id and z.pin = a.pin));
    if v_kitchen is null then continue; end if;   -- not true any more, or not for his house: nothing is said
    update area_requests set told_at = p_now where user_id = a.user_id and pin = a.pin;
    perform notice_put(a.user_id::text, 'customer', 'area', 'area:' || a.pin, 'open', null, v_kitchen, jsonb_strip_nulls(jsonb_build_object('title', 'We deliver in ' || a.place || ' now', 'said', 'x',
      'body', 'You asked us to tell you.' || case when a.offer_paise > 0 and a.offer_order_id is null then ' Your first order is ' || rupees(a.offer_paise) || ' off.' else '' end, 'status', 'area',
      'photo', (select image_url from menu_items where kitchen_id = v_kitchen and available and image_url is not null order by sort limit 1), 'url', '/customer/')), ms(now()));
  end loop;
end $$;

-- 4. We fixed it: written and sent by a person, to one customer about one order, once.
create function admin_fixed_v1(p_order uuid, p_title text, p_body text) returns jsonb language plpgsql security definer set search_path = public as $$
declare o orders; v_t text := btrim(coalesce(p_title, '')); v_b text := btrim(coalesce(p_body, ''));
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  select * into o from orders where id = p_order;
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  if char_length(v_t) not between 3 and 60 or char_length(v_b) not between 3 and 140 then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Write a title of 60 letters at most, and one line of 140.'); end if;
  if exists (select 1 from notices where person = o.session_id and kind = 'fixed' and order_id = o.id) then return jsonb_build_object('ok', false, 'error', 'already_done', 'message', 'He was told already.'); end if;
  if not exists (select 1 from notice_devices where person = o.session_id and app = 'customer' and dead_at is null) then return jsonb_build_object('ok', false, 'error', 'no_phone', 'message', 'Alerts are off on his phone. Call him.'); end if;
  perform notice_put(o.session_id, 'customer', 'fixed', 'fixed:' || o.id, 'fixed', o.id, o.kitchen_id, jsonb_build_object('title', v_t, 'said', 'x', 'body', v_b, 'status', 'fixed', 'url', '/customer/?order_id=' || o.id), ms(now()));
  if notice_rounds(o.id) > 0 then perform notice_call(); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function admin_fixed_v1(uuid, text, text) from public, anon; grant execute on function admin_fixed_v1(uuid, text, text) to authenticated;

-- 5. Orders cannot come in: one sound, again after 5 minutes until it is seen; then the same line says that it works again.
insert into notice_kinds values ('orders_stopped', '021', 'admin', 'sound', 300, 12, 600, 'Customers cannot order');
create function notices_stopped() returns void language plpgsql security definer set search_path = public as $$
declare v timestamptz := orders_stopped_since(); n notices;
begin
  if v is not null then
    if not exists (select 1 from notices where kind = 'orders_stopped' and closed_at is null) then
      perform notice_admins('orders_stopped', 'stopped', 'since:' || ms(v), null, null, jsonb_build_object('title', 'Customers cannot order', 'said', 'x', 'body', 'Since ' || btrim(to_char(v at time zone 'Asia/Kolkata', 'FMHH12:MI am')) || '. Tap for what to do.', 'bad', true, 'url', '/admin/?see=working'), ms(now()), now() + interval '6 hours');
    end if;
    return;
  end if;
  for n in select * from notices where kind = 'orders_stopped' and closed_at is null loop
    perform notice_put(n.person, 'admin', 'works_again', 'stopped', n.step, null, null, jsonb_build_object('title', 'Customers can order again', 'said', 'x', 'body', 'It was stopped for ' || greatest(1, round(extract(epoch from now() - to_timestamp(split_part(n.step, ':', 2)::numeric / 1000)) / 60)) || ' min.', 'url', '/admin/?see=working'), greatest(ms(now()), n.version));
  end loop;
end $$;
create function notice_seen_v1(p_kind text) returns void language sql security definer set search_path = public as $$   -- he opened the page: the reminders stop, the line stays till it works again
  update notices set next_at = null where person = auth.uid()::text and app = 'admin' and kind = p_kind and p_kind = 'orders_stopped' and closed_at is null $$;
revoke all on function notice_seen_v1(text) from public, anon; grant execute on function notice_seen_v1(text) to authenticated;

create or replace function tick_steps() returns table (part text, id uuid) language sql stable security definer set search_path = public as $$
  select x.part, x.id from (
    select 1 as n, 'notices_order_step' as part, o.id from orders o where o.status not in ('delivered', 'cancelled')
    union all select 1, 'notices_order_step', o.id from orders o where o.status in ('delivered', 'cancelled') and o.created_at > now() - interval '6 hours' and o.updated_at > now() - interval '15 minutes'
    union all select 2, 'notices_kitchen', k.id from (select distinct kitchen_id as id from orders where status = 'placed' union select kitchen_id from notices where closed_at is null and kind in ('kitchen_ring', 'no_answer')) k
    union all select 3, 'notices_left_step', null union all select 4, 'notices_wishes', null union all select 4, 'notices_area', null union all select 5, 'notices_admin', null union all select 5, 'notices_stopped', null union all select 6, 'notices_send_step', null
    union all select 7, 'order_ends_step', null union all select 8, 'order_riders_step', null union all select 9, 'order_alarms_step', null union all select 10, 'money_tend_v1', null) x order by x.n
$$;

-- 6. When the customer tapped I am coming, for the rider's page At the door.
create function rider_coming_at_v1(p_order uuid) returns timestamptz language sql stable security definer set search_path = public as $$
  select min(e.created_at) from order_events e join orders o on o.id = e.order_id where e.order_id = p_order and e.event = 'order.coming' and o.rider_id = auth.uid() $$;
revoke all on function rider_coming_at_v1(uuid) from public, anon; grant execute on function rider_coming_at_v1(uuid) to authenticated;
do $$ declare f text; begin foreach f in array array['notice_bad_meal(uuid)', 'notices_on_words()', 'notices_on_rating()', 'area_served(area_requests)', 'notices_area(timestamptz)', 'notices_stopped()'] loop execute 'revoke all on function ' || f || ' from public, anon, authenticated'; end loop; end $$;
