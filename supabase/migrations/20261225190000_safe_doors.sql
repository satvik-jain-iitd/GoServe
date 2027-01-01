-- The doors a stranger can knock at: placing an order, asking for a code, trying a code (system design review, 24 Dec 2026).
-- 1 place_order_v3. Before: nobody asked who places a cash order, so a guest could fill a kitchen with orders under a stranger's number. Now: only a person who signed in; at most two cash
--   orders on the way at once; the same bag to the same door twice within three minutes is one order. How it will be paid is known from the first second, so an order that is still
--   being paid never rings in the kitchen. The landmark is kept apart from the address, and which app sent it is written down.
-- 2 Codes. Before: 3 codes in 10 minutes for each number and nothing else, so 3,000 numbers were 3,000 paid messages, and any stranger could lock a customer out by asking three times.
--   Now each login, each internet address and the whole day have a ceiling, and an older code still works until it is used or 10 minutes old.

insert into settings (name, value) values ('pay_online_ways', '[]'), ('orders_paused', 'false') on conflict (name) do nothing;   -- paying before the food comes: none, "upi" (the UPI apps), "card" (the payment company's own page: cards, wallets, netbanking); the ways at the door are another list (payment_methods)
alter table settings add constraint settings_orders_paused_rule check (name <> 'orders_paused' or jsonb_typeof(value) = 'boolean');
alter table settings add constraint settings_pay_online_ways_rule check (name <> 'pay_online_ways' or value in ('[]', '["upi"]', '["card"]', '["card", "upi"]'));
alter table orders add column client_version text check (char_length(client_version) <= 40);
grant update (client_version, landmark) on orders to service_role;   -- the service key may change every column but the status (test_order_status_guard)

create function place_order_v3(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_session text := btrim(coalesce(p ->> 'session', '')); v_key text := btrim(coalesce(p ->> 'key', '')); v_kitchen uuid := (p ->> 'kitchen')::uuid; v_method text := coalesce(p ->> 'method', 'cod');
  v_user auth.users; v_out jsonb; v_twin orders; v_address text := btrim(coalesce(p ->> 'address', '')); v_mark text := nullif(btrim(coalesce(p ->> 'landmark', '')), ''); v_id uuid;
begin
  if v_session = '' or v_key = '' or v_kitchen is null or v_method not in ('cod', 'online') then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'The request is not complete.'); end if;
  if length(v_mark) > 120 then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Keep the landmark to 120 characters.'); end if;
  -- An order that exists is answered before anything is asked again.
  select id into v_id from orders where session_id = v_session and client_order_key = v_key;
  if v_id is null then
    begin select * into v_user from auth.users where id = v_session::uuid; exception when invalid_text_representation then null; end;
    if v_user.id is null or coalesce(v_user.is_anonymous, false) then return jsonb_build_object('ok', false, 'error', 'sign_in_first', 'message', 'Sign in to place your order.'); end if;
    if (select value = 'true' from settings where name = 'orders_paused') then return jsonb_build_object('ok', false, 'error', 'kill_switch', 'message', 'Orders are paused. Please try again soon.'); end if;
    if v_method = 'online' and coalesce((select value from settings where name = 'pay_online_ways'), '[]') = '[]' then return jsonb_build_object('ok', false, 'error', 'way_closed', 'message', 'Paying online is off right now.'); end if;
    perform pg_advisory_xact_lock(hashtextextended('place:' || v_session, 0));   -- two taps at the same moment stand in a line
    -- The page lost its key (closed, reloaded, another tab) and the person tapped again.
    select * into v_twin from orders o where o.session_id = v_session and o.kitchen_id = v_kitchen and o.status = 'placed' and o.payment_method = v_method and o.created_at > now() - interval '3 minutes' and o.address = v_address
       and o.total_paise = (p -> 'bill' ->> 'to_pay_paise')::integer
       and (select jsonb_agg(jsonb_build_array(l ->> 'menu_item_id', (l ->> 'qty')::integer, coalesce(l -> 'option_ids', '[]'::jsonb)) order by l ->> 'menu_item_id', l ->> 'qty', l ->> 'option_ids') from jsonb_array_elements(o.items) l)
         = (select jsonb_agg(jsonb_build_array(l ->> 'menu_item_id', (l ->> 'qty')::integer, coalesce(l -> 'option_ids', '[]'::jsonb)) order by l ->> 'menu_item_id', l ->> 'qty', l ->> 'option_ids') from jsonb_array_elements(p -> 'lines') l)
     order by o.created_at desc limit 1;
    if v_twin.id is not null then return jsonb_build_object('ok', true, 'created', false, 'order', to_jsonb(v_twin)); end if;
    if v_method = 'cod' and (select count(*) from orders o where o.payment_method = 'cod' and o.paid_at is null and o.status not in ('delivered', 'cancelled') and o.created_at > now() - interval '12 hours'
         and (o.session_id = v_session or (v_user.phone is not null and right(o.customer_phone, 10) = right(v_user.phone, 10)))) >= 2 then
      return jsonb_build_object('ok', false, 'error', 'two_on_the_way', 'message', 'Two orders are on the way. Place the next one when one has come.');
    end if;
  end if;
  -- What stands beside the order is written with it, not after it: the kitchen's ring reads the row in the same moment.
  perform set_config('goserve.order_more', jsonb_build_object('method', v_method, 'landmark', v_mark, 'platform', case when p ->> 'platform' in ('ios', 'android', 'other') then p ->> 'platform' end, 'version', left(p ->> 'version', 40))::text, true);
  v_out := place_order_v2(v_session, v_key, v_kitchen, p -> 'lines', v_address, (p ->> 'item_total')::integer, p -> 'bill', (p ->> 'drop_lat')::double precision, (p ->> 'drop_lng')::double precision, p ->> 'instructions', p ->> 'pin');
  perform set_config('goserve.order_more', '', true);
  return v_out;
end $$;
revoke all on function place_order_v3(jsonb) from public, anon, authenticated;
grant execute on function place_order_v3(jsonb) to service_role;

create function orders_more() returns trigger   -- the first of the insert triggers: the others read what it writes
language plpgsql set search_path = public as $$
declare v text := current_setting('goserve.order_more', true); v_m jsonb;
begin
  if coalesce(v, '') = '' then return new; end if;
  v_m := v::jsonb;
  new.payment_method := v_m ->> 'method'; new.landmark := v_m ->> 'landmark'; new.client_platform := coalesce(v_m ->> 'platform', new.client_platform); new.client_version := v_m ->> 'version';
  return new;
end $$;
revoke all on function orders_more() from public, anon, authenticated;
create trigger a_orders_more before insert on orders for each row execute function orders_more();

-- 2. Codes ---------------------------------------------------------------------------------------------------------------------------------------------------------------
insert into settings (name, value) values ('otp_day_cap', '1500') on conflict (name) do nothing;   -- messages for the whole city in one day; each one costs money
insert into notice_kinds values ('codes_many', '021', 'admin', 'sound', null, 1, 3600, 'Many sign-in codes today') on conflict do nothing;

alter table settings add constraint settings_otp_day_cap_rule check (name <> 'otp_day_cap' or (jsonb_typeof(value) = 'number' and (value #>> '{}')::numeric between 1 and 100000));

create table otp_asks (   -- who asked, for the ceilings only: no number and no address in clear, gone after two days
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('send', 'wrong')),
  phone text not null, person uuid not null, place text not null,
  at timestamptz not null default clock_timestamp()
);
create index otp_asks_at on otp_asks (at);
create index otp_asks_person on otp_asks (person, at);
create index otp_asks_place on otp_asks (place, at);
create index otp_asks_phone on otp_asks (phone, at);
alter table otp_asks enable row level security;
revoke all on otp_asks from public, anon, authenticated;

-- An internet address, cut to what one phone or one house has: IPv4 whole, IPv6 its first 64 bits. Behind one IPv4 of an Indian mobile network stand hundreds of phones, so its ceiling is wide.
create function ip_mark(p_ip text) returns text language plpgsql immutable set search_path = public as $$
begin
  if p_ip is null then return 'none'; end if;
  return encode(sha256(convert_to(case when family(p_ip::inet) = 6 then network(set_masklen(p_ip::inet, 64))::text else host(p_ip::inet) end, 'UTF8')), 'hex');
exception when others then return 'none'; end $$;
revoke all on function ip_mark(text) from public, anon, authenticated;

create function otp_send_v3(p_phone text, p_person uuid, p_ip text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_phone text := '91' || p_phone; v_mark text; v_place text := ip_mark(p_ip); v_code text; v_day integer; v_cap integer := coalesce((select (value #>> '{}')::integer from settings where name = 'otp_day_cap'), 1500); v_id bigint;
  c_wait constant jsonb := jsonb_build_object('ok', false, 'error', 'too_many_sends', 'message', 'Too many codes. Try again in a few minutes.');
begin
  if p_phone is null or p_phone !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok', false, 'error', 'invalid_phone', 'message', 'Enter a ten digit mobile number.'); end if;
  if p_person is null then return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.'); end if;
  v_mark := encode(sha256(convert_to(v_phone, 'UTF8')), 'hex');
  perform pg_advisory_xact_lock(hashtextextended('otp', 0));   -- the ceilings are counted one after another; this is a few milliseconds
  select count(*) into v_day from otp_asks where kind = 'send' and at > now() - interval '24 hours';
  if v_day >= v_cap                                                                                                                                  -- the whole city, a day
     or (select count(*) from otp_asks where kind = 'send' and person = p_person and phone = v_mark and at > now() - interval '10 minutes') >= 3          -- this person for this number
     or (select count(*) from otp_asks where kind = 'send' and person = p_person and at > now() - interval '1 hour') >= 6                                 -- this person, any number
     or (select count(*) from otp_asks where kind = 'send' and phone = v_mark and at > now() - interval '10 minutes') >= 6                                -- this number, whoever asks
     or (select count(*) from otp_asks where kind = 'send' and phone = v_mark and at > now() - interval '24 hours') >= 15
     or (v_place <> 'none' and (select count(*) from otp_asks where kind = 'send' and place = v_place and at > now() - interval '1 hour') >= 60) then    -- one internet address
    return c_wait;
  end if;
  insert into otp_asks (kind, phone, person, place) values ('send', v_mark, p_person, v_place);
  if v_day + 1 = ceil(v_cap * 0.8) then
    perform notice_admins('codes_many', 'codes', 'day:' || current_date, null, null, jsonb_build_object('title', 'Many sign-in codes today', 'said', 'x', 'body', (v_day + 1) || ' of ' || v_cap || '. After that nobody new can sign in.', 'bad', true, 'url', '/admin/'), ms(now()), now() + interval '12 hours');
  end if;
  v_code := lpad((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into otp_codes (phone, code_hash, expires_at) values (v_phone, encode(sha256(convert_to(v_phone || ':' || v_code, 'UTF8')), 'hex'), now() + interval '10 minutes') returning id into v_id;
  return jsonb_build_object('ok', true, 'code', v_code, 'expires_in_s', 600);
end $$;
alter function otp_send_v3(text, uuid, text) set search_path = public, extensions;

-- Any code of the last ten minutes counts: the first message is often the slow one. Wrong tries are counted for the person, the number and the internet address, not for one code.
create function otp_verify_v3(p_phone text, p_code text, p_person uuid, p_ip text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_phone text := '91' || p_phone; v_mark text; v_place text := ip_mark(p_ip); v_id bigint; v_left integer;
begin
  if p_phone is null or p_phone !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok', false, 'error', 'invalid_phone', 'message', 'Enter a ten digit mobile number.'); end if;
  if p_person is null then return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.'); end if;
  v_mark := encode(sha256(convert_to(v_phone, 'UTF8')), 'hex');
  perform pg_advisory_xact_lock(hashtextextended('otp:' || v_phone, 0));   -- a hundred guesses at once are counted one after another
  if not exists (select 1 from otp_codes where phone = v_phone and consumed_at is null) then return jsonb_build_object('ok', false, 'error', 'no_code', 'message', 'Ask for a new code.'); end if;
  if not exists (select 1 from otp_codes where phone = v_phone and consumed_at is null and expires_at > now()) then return jsonb_build_object('ok', false, 'error', 'code_expired', 'message', 'The code has expired. Ask for a new one.'); end if;
  v_left := 5 - (select count(*) from otp_asks a where a.kind = 'wrong' and a.person = p_person and a.phone = v_mark and a.at > greatest(now() - interval '10 minutes', (select max(created_at) from otp_codes where phone = v_phone)));
  if v_left <= 0
     or (select count(*) from otp_asks where kind = 'wrong' and person = p_person and at > now() - interval '1 hour') >= 20
     or (select count(*) from otp_asks where kind = 'wrong' and phone = v_mark and at > now() - interval '1 hour') >= 30
     or (v_place <> 'none' and (select count(*) from otp_asks where kind = 'wrong' and place = v_place and at > now() - interval '1 hour') >= 120) then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts', 'message', 'Too many wrong tries. Ask for a new code.');
  end if;
  select id into v_id from otp_codes where phone = v_phone and consumed_at is null and expires_at > now() and code_hash = encode(sha256(convert_to(v_phone || ':' || coalesce(p_code, ''), 'UTF8')), 'hex') order by id desc limit 1;
  if v_id is null then
    insert into otp_asks (kind, phone, person, place) values ('wrong', v_mark, p_person, v_place);
    return jsonb_build_object('ok', false, 'error', 'wrong_code', 'message', 'That code is not right.', 'attempts_left', v_left - 1);
  end if;
  update otp_codes set consumed_at = now() where phone = v_phone and consumed_at is null;   -- one of them was right: all of them are used up
  return jsonb_build_object('ok', true, 'phone', v_phone);
end $$;
revoke all on function otp_send_v3(text, uuid, text), otp_verify_v3(text, text, uuid, text) from public, anon, authenticated;
grant execute on function otp_send_v3(text, uuid, text), otp_verify_v3(text, text, uuid, text) to service_role;

-- 3. Doors nobody uses any more -------------------------------------------------------------------------------------------------------------------------------------
drop policy if exists waitlist_add on waitlist;   -- anybody could write any number of rows without a login; Tell me when you come is area_request_add_v2
revoke insert on waitlist from anon, authenticated;
