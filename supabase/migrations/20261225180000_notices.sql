-- One place decides who is told, when, how loud and with which words (CR-0175), for all four apps alike. It takes the place of push_outbox, push_jobs and the two ways through n8n.
-- Why: a message used to be written once, by the event, one row for all phones of a person, and n8n could take the kitchen's row and drop it. The rider had no message at all.
-- How it works now:
--   notices_for_order(order) looks at how the order stands and writes what each person must know: one open line for each person, app and tag. It runs at every change AND every 15 seconds for
--   every live order, so a phone that comes late, a lost event or an outage changes nothing: the state is asked again and again, not the event.
--   notice_sends holds one row for each phone and each round. The sender (functions/push, route send) takes them, 20 at once, and says how each one went.
--   A phone answers "heard" with the receipt that came in its message. The same receipt lets one tap on the alert do one thing (Ready, OK, I am coming) while the app stays closed; it opens nothing else.
-- A message says how things stand, never only what happened, and carries its number, its time and its end, so old news never covers new. No phone number, no address, no code in any of them.

-- 1. Phones ---------------------------------------------------------------------------------------------------------------------------------------------------------------
create table notice_devices (
  id bigint generated always as identity primary key,
  person text not null,                                     -- the login's id
  app text not null check (app in ('customer', 'kitchen', 'rider', 'admin')),
  kind text not null check (kind in ('web', 'android', 'ios', 'telegram')),
  address text not null check (char_length(address) between 1 and 4096),
  p256dh text, auth text,                                   -- a browser's own keys
  version text,                                             -- of our app; empty: an app from before these messages
  key_hash text,                                            -- the phone key: says "I am here" and nothing else
  beats boolean not null default false,                     -- this phone says "I am here" by itself, also with the app closed
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  heard_at timestamptz,
  dead_at timestamptz,
  unique (app, address)
);
create index notice_devices_person on notice_devices (person, app) where dead_at is null;
alter table notice_devices enable row level security;
revoke all on notice_devices from public, anon, authenticated;

create function person_in_app(p_person uuid, p_app text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_app when 'customer' then true
    when 'kitchen' then exists (select 1 from kitchen_staff where user_id = p_person)
    when 'rider' then exists (select 1 from riders where user_id = p_person)
    when 'admin' then exists (select 1 from admins where user_id = p_person) or exists (select 1 from auth.users u where u.id = p_person and u.email_confirmed_at is not null and lower(u.email) = owner_email() and staff_ok_v1(u.id))
    else false end
$$;
revoke all on function person_in_app(uuid, text) from public, anon, authenticated;

create function phone_key_hash(p_key text) returns text language sql immutable set search_path = public, extensions as $$ select encode(digest(p_key, 'sha256'), 'hex') $$;
revoke all on function phone_key_hash(text) from public, anon, authenticated;

-- This phone wants the messages of this app. An installed app gets its phone key once, in the answer.
create function device_save_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_me uuid := auth.uid(); v_app text := p ->> 'app'; v_kind text := p ->> 'kind'; v_key text; v_id bigint;
begin
  if v_me is null then return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.'); end if;
  if v_app is null or v_kind is null or v_app not in ('customer', 'kitchen', 'rider', 'admin') or v_kind not in ('web', 'android', 'ios') or coalesce(btrim(p ->> 'address'), '') = '' or length(p ->> 'address') > 4096
     or (v_kind = 'web' and (coalesce(p ->> 'p256dh', '') = '' or coalesce(p ->> 'auth', '') = '')) then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'This phone cannot be saved.');
  end if;
  if not person_in_app(v_me, v_app) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'This account does not belong to this app.'); end if;
  if v_kind <> 'web' then v_key := encode(gen_random_bytes(24), 'hex'); end if;
  insert into notice_devices as d (person, app, kind, address, p256dh, auth, version, key_hash)
  values (v_me::text, v_app, v_kind, btrim(p ->> 'address'), p ->> 'p256dh', p ->> 'auth', left(p ->> 'version', 40), case when v_key is not null then phone_key_hash(v_key) end)
  on conflict (app, address) do update set person = excluded.person, kind = excluded.kind, p256dh = excluded.p256dh, auth = excluded.auth, version = coalesce(excluded.version, d.version), key_hash = excluded.key_hash, seen_at = now(), dead_at = null
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id) || case when v_key is not null then jsonb_build_object('key', v_key) else '{}'::jsonb end;
end $$;
-- Signed out, or alerts off: this phone is told nothing more. The answer says how many of our apps still use this address, so a browser knows when to give it back.
create function device_forget_v1(p_address text, p_app text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_a text := btrim(coalesce(p_address, '')); v_me text := auth.uid()::text;
begin
  delete from notice_devices where address = v_a and person = v_me and (p_app is null or app = p_app);
  if p_app is null or p_app = 'customer' then   -- the rows the pages of before saved
    delete from push_subscriptions where endpoint = v_a and session_id = v_me; delete from push_devices where token = v_a and session_id = v_me;
  end if;
  return jsonb_build_object('ok', true, 'left', (select count(*) from notice_devices where address = v_a and dead_at is null));
end $$;
-- A browser changed its address by itself. Who knows the old one is that browser: nobody else ever sees it.
create function device_renew_v1(p_old text, p_new text, p_p256dh text, p_auth text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(btrim(p_old), '') = '' or coalesce(btrim(p_new), '') = '' or length(p_new) > 4096 or p_new !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then return false; end if;
  update notice_devices set address = btrim(p_new), p256dh = p_p256dh, auth = p_auth, seen_at = now(), dead_at = null where address = btrim(p_old) and kind = 'web' and not exists (select 1 from notice_devices x where x.address = btrim(p_new) and x.app = notice_devices.app);
  return found;
end $$;
revoke all on function device_save_v1(jsonb), device_forget_v1(text, text), device_renew_v1(text, text, text, text) from public, anon;
grant execute on function device_save_v1(jsonb), device_forget_v1(text, text) to authenticated;
grant execute on function device_renew_v1(text, text, text, text) to anon, authenticated;

-- The pages and apps of today save their phones the old way. Until they are gone, each such row is copied: into the app of the person's work, and the customer's.
create function notice_device_copy() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_app text; v_person uuid;
begin
  if tg_op in ('DELETE', 'UPDATE') then
    if tg_table_name = 'push_subscriptions' then delete from notice_devices where address = old.endpoint and version is null and (tg_op = 'DELETE' or old.endpoint is distinct from new.endpoint or old.session_id is distinct from new.session_id);
    else delete from notice_devices where address = old.token and version is null and (tg_op = 'DELETE' or old.token is distinct from new.token or old.session_id is distinct from new.session_id); end if;
    if tg_op = 'DELETE' then return null; end if;
  end if;
  begin v_person := new.session_id::uuid; exception when others then v_person := null; end;
  foreach v_app in array array['customer', 'kitchen', 'rider', 'admin'] loop
    if v_app = 'customer' or (v_person is not null and person_in_app(v_person, v_app) and not (tg_table_name = 'push_devices' and v_app <> 'kitchen')) then
      if tg_table_name = 'push_subscriptions' then
        insert into notice_devices (person, app, kind, address, p256dh, auth) values (new.session_id, v_app, 'web', new.endpoint, new.p256dh, new.auth)
        on conflict (app, address) do update set person = excluded.person, p256dh = excluded.p256dh, auth = excluded.auth, seen_at = now(), dead_at = null;
      else
        insert into notice_devices (person, app, kind, address) values (new.session_id, v_app, new.platform, new.token)
        on conflict (app, address) do update set person = excluded.person, seen_at = now(), dead_at = null;
      end if;
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'notice_device_copy: %', sqlerrm; return null;   -- saving a phone the old way never fails because of the copy
end $$;
revoke all on function notice_device_copy() from public, anon, authenticated;
create trigger push_subscriptions_copy after insert or update or delete on push_subscriptions for each row execute function notice_device_copy();
create trigger push_devices_copy after insert or update or delete on push_devices for each row execute function notice_device_copy();
update push_subscriptions set session_id = session_id;   -- the phones that are saved today
update push_devices set session_id = session_id;

-- 2. The lines --------------------------------------------------------------------------------------------------------------------------------------------------------------
-- The list. Nothing is sent that is not on it. ttl: how long a message may wait for a phone that is offline.
create table notice_kinds (kind text primary key, notn text not null, app text not null, level text not null check (level in ('ring', 'sound', 'silent')), every_s integer, rounds integer not null default 1, ttl_s integer not null, what text not null);
insert into notice_kinds values
  ('step', '001 002 005', 'customer', 'sound', null, 1, 3600, 'A step of the order'),
  ('door', '006', 'customer', 'sound', null, 1, 900, 'The rider is at the door'),
  ('door_wait', '006', 'customer', 'sound', null, 1, 900, 'He is still waiting, after 5 minutes'),
  ('late', '001 005', 'customer', 'sound', null, 1, 1800, '10 minutes over the time'),
  ('no', '007', 'customer', 'sound', null, 1, 28800, 'We could not take it, and what happens to the money'),
  ('done', '001 002', 'customer', 'silent', null, 1, 28800, 'Delivered: the card ends'),
  ('how', '008', 'customer', 'silent', null, 1, 14400, 'How was it?'),
  ('open', '009', 'customer', 'sound', null, 1, 3600, 'We are open: asked for'),
  ('area', '010', 'customer', 'silent', null, 1, 43200, 'We deliver there now: asked for'),
  ('dish', '024', 'customer', 'silent', null, 1, 7200, 'A dish is back: asked for'),
  ('fixed', '025', 'customer', 'silent', null, 1, 86400, 'We fixed it: written by a person'),
  ('money_back', '025', 'customer', 'silent', null, 1, 86400, 'Your money is back'),
  ('kitchen_ring', '011', 'kitchen', 'ring', 15, 200, 60, 'An order nobody has answered'),
  ('not_ready', '012', 'kitchen', 'sound', null, 1, 600, 'Is it ready?'),
  ('stop_cooking', '013', 'kitchen', 'sound', null, 1, 1800, 'Cancelled after the kitchen had said yes'),
  ('ring_test', '011', 'kitchen', 'ring', null, 1, 60, 'Tapping Open rings once'),
  ('delivery', '016', 'rider', 'sound', 30, 3, 60, 'A new delivery'),
  ('delivery_over', '019', 'rider', 'sound', null, 1, 1800, 'It was cancelled'),
  ('place_off', '019', 'rider', 'sound', null, 1, 300, 'The phone stopped sending the place'),
  ('no_answer', '020', 'admin', 'ring', 30, 60, 60, 'A kitchen gives no answer'),
  ('no_rider', '020', 'admin', 'sound', null, 1, 600, 'A rider gives no sign, or there is none'),
  ('paid_or_not', '020', 'admin', 'sound', null, 1, 1800, 'He says it is paid'),
  ('bad_rating', '020', 'admin', 'silent', null, 1, 43200, 'One or two stars'),
  ('kitchen_silent', '021', 'admin', 'sound', 300, 12, 300, 'No sign of a kitchen''s phone'),
  ('works_again', '021', 'admin', 'silent', null, 1, 3600, 'It was stopped'),
  ('money_stuck', '020', 'admin', 'sound', null, 1, 43200, 'Money back that did not go'),
  ('yesterday', '022', 'admin', 'silent', null, 1, 43200, 'Yesterday in one line');
alter table notice_kinds enable row level security;
revoke all on notice_kinds from public, anon, authenticated;

create table notices (
  id bigint generated always as identity primary key,
  person text not null, app text not null, kind text not null references notice_kinds(kind),
  tag text not null,                      -- on the phone the newer line with the same tag takes the older one's place
  step text not null default '',
  order_id uuid references orders(id) on delete cascade, kitchen_id uuid,
  level text not null check (level in ('ring', 'sound', 'silent')),
  words jsonb not null,                   -- title, body, buttons, url, photo and what the phone draws with
  version bigint not null,                -- the time of the state it tells, in milliseconds: only goes up
  round integer not null default 0,
  next_at timestamptz,                    -- when it is sent (again); empty: it has been
  told_at timestamptz,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  heard_at timestamptz, acted_at timestamptz, action text,
  closed_at timestamptz, why text
);
create unique index notices_open on notices (person, app, tag) where closed_at is null;
create unique index notices_once on notices (person, app, tag, kind, step);     -- the same thing is told once
create index notices_due on notices (next_at) where closed_at is null and next_at is not null;
create index notices_order on notices (order_id);
create index notices_old on notices (created_at);
alter table notices enable row level security;
revoke all on notices from public, anon, authenticated;

create table notice_sends (
  id bigint generated always as identity primary key,
  notice_id bigint not null references notices(id) on delete cascade,
  device_id bigint not null references notice_devices(id) on delete cascade,
  round integer not null,
  quiet boolean not null default false,   -- only the words changed
  stop boolean not null default false,    -- take it away
  receipt uuid not null default gen_random_uuid(),
  made_at timestamptz not null default clock_timestamp(),
  taken_at timestamptz, sent_at timestamptz, heard_at timestamptz,
  tries integer not null default 0, error text,
  unique (notice_id, device_id, round, stop)
);
create index notice_sends_open on notice_sends (made_at) where sent_at is null and error is null;
create index notice_sends_pair on notice_sends (device_id, notice_id);
alter table notice_sends enable row level security;
revoke all on notice_sends from public, anon, authenticated;

-- "I am on it": the ring on your phone stops, and the order gets 15 minutes instead of 10.
create table order_claims (order_id uuid primary key references orders(id) on delete cascade, by_user uuid not null, at timestamptz not null default now());
alter table order_claims enable row level security;
revoke all on order_claims from public, anon, authenticated;

-- What a person switched off himself (Ask me how it was) and what he asked for (Tell me).
create table notice_choices (session_id text not null, purpose text not null check (purpose in ('how')), is_on boolean not null, at timestamptz not null default now(), primary key (session_id, purpose));
create table notice_wishes (session_id text not null, dish_id uuid not null references menu_items(id) on delete cascade, created_at timestamptz not null default now(), primary key (session_id, dish_id));
alter table notice_choices enable row level security; alter table notice_wishes enable row level security;
revoke all on notice_choices, notice_wishes from public, anon, authenticated;

-- When the customer was told it comes, and when the cook should be done: fixed at the kitchen's yes, so "late" means late for him.
alter table orders add column ready_by timestamptz, add column arrive_by timestamptz;
grant update (ready_by, arrive_by) on orders to service_role;   -- the service key may change every column but the status (test_order_status_guard)
create function orders_times() returns trigger
language plpgsql security definer set search_path = public as $$
declare k kitchens; d pin_points; v jsonb; v_ride numeric := 0;
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' and new.ready_by is null then
    select * into k from kitchens where id = new.kitchen_id;
    select * into d from pin_points where pin = new.pin_code;
    v := eta_rules();
    if k.lat is not null and coalesce(new.drop_lat, d.lat) is not null then
      v_ride := distance_m(k.lat, k.lng, coalesce(new.drop_lat, d.lat), coalesce(new.drop_lng, d.lng)) * (v ->> 'detour')::numeric / (v ->> 'speed_m_min')::numeric;
    end if;
    new.ready_by := now() + make_interval(mins => coalesce(k.prep_minutes, 20));
    new.arrive_by := new.ready_by + make_interval(mins => ceil(v_ride)::integer);
  end if;
  return new;
end $$;
revoke all on function orders_times() from public, anon, authenticated;
create trigger orders_times before update of status on orders for each row execute function orders_times();

-- 3. Words. One list for the card, the alert and the app ------------------------------------------------------------------------------------------------------
create function rupees(p integer) returns text language sql immutable as $$ select '₹' || case when p % 100 = 0 then (p / 100)::text else to_char(p / 100.0, 'FM9999990.00') end $$;
create function order_no(p uuid) returns text language sql immutable as $$ select left(p::text, 4) $$;
create function first_name(p text, p_else text) returns text language sql immutable as $$ select coalesce(nullif(split_part(btrim(coalesce(p, '')), ' ', 1), ''), p_else) $$;
create function dish_line(p_items jsonb, p_qty boolean default true) returns text language sql immutable as $$
  select coalesce(string_agg(case when p_qty then coalesce(nullif(e ->> 'qty', ''), '1') || ' ' else '' end || coalesce(e ->> 'name', 'dish'), ', ' order by n), '')
    from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) with ordinality x(e, n) where jsonb_typeof(e) = 'object'
$$;
create function sentence(p text) returns text language sql immutable as $$ select case when coalesce(btrim(p), '') = '' then '' else regexp_replace(btrim(p), '[.\s]+$', '') || '.' end $$;
create function button(p_do text, p_words text) returns jsonb language sql immutable as $$ select jsonb_build_object('do', p_do, 'words', p_words) $$;

-- 4. Writing a line --------------------------------------------------------------------------------------------------------------------------------------------------
create function notice_close(p_person text, p_app text, p_tag text, p_why text) returns void
language plpgsql security definer set search_path = public as $$
declare n notices;
begin
  update notices set closed_at = now(), why = p_why, next_at = null where person = p_person and app = p_app and tag = p_tag and closed_at is null returning * into n;
  if n.id is null or p_why = 'replaced' then return; end if;
  -- An installed app takes the line away. A browser must show something for every message, so it hears only that a ring is over, and says so without a sound.
  insert into notice_sends (notice_id, device_id, round, stop) select n.id, d.id, n.round + 1, true from notice_devices d
   where d.dead_at is null and (d.kind in ('android', 'ios') or d.kind = 'web' and n.level = 'ring') and exists (select 1 from notice_sends s where s.notice_id = n.id and s.device_id = d.id and s.taken_at is not null) on conflict do nothing;
end $$;

create function notice_put(p_person text, p_app text, p_kind text, p_tag text, p_step text, p_order uuid, p_kitchen uuid, p_words jsonb, p_version bigint, p_ends timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
declare k notice_kinds; n notices;
begin
  if p_person is null or not exists (select 1 from notice_devices where person = p_person and app = p_app and dead_at is null) then return; end if;   -- nobody to tell; the job asks again in 15 seconds
  select * into k from notice_kinds where kind = p_kind;
  select * into n from notices where person = p_person and app = p_app and tag = p_tag and closed_at is null for no key update;
  if n.id is not null and n.kind = p_kind and n.step = p_step then
    if n.words <> p_words and p_version >= n.version then
      -- The same step with other words: no sound. Sent when the words a person reads have changed, or the minutes have moved and the last message is 4 minutes old.
      update notices set words = p_words, version = p_version, next_at = case when next_at is not null then next_at
          when (n.words -> 'title', n.words -> 'body', n.words -> 'said') is distinct from (p_words -> 'title', p_words -> 'body', p_words -> 'said') and (n.words -> 'said' is distinct from p_words -> 'said' or n.told_at < now() - interval '4 minutes') then now() end where id = n.id;
    end if;
    return;
  end if;
  if exists (select 1 from notices where person = p_person and app = p_app and tag = p_tag and kind = p_kind and step = p_step) then return; end if;   -- told before
  if n.id is not null then
    if n.version > p_version then return; end if;   -- old news never covers new
    perform notice_close(p_person, p_app, p_tag, 'replaced');
  end if;
  insert into notices (person, app, kind, tag, step, order_id, kitchen_id, level, words, version, next_at, ends_at)
  values (p_person, p_app, p_kind, p_tag, p_step, p_order, p_kitchen, k.level, p_words, p_version, now(), coalesce(p_ends, now() + make_interval(secs => k.ttl_s)))
  on conflict do nothing;
end $$;

create function notice_admin_people() returns setof text
language sql stable security definer set search_path = public as $$
  select user_id::text from admins union select u.id::text from auth.users u where u.email_confirmed_at is not null and lower(u.email) = owner_email() and staff_ok_v1(u.id)
$$;
create function notice_admins(p_kind text, p_tag text, p_step text, p_order uuid, p_kitchen uuid, p_words jsonb, p_version bigint, p_ends timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
declare v text; begin for v in select notice_admin_people() loop perform notice_put(v, 'admin', p_kind, p_tag, p_step, p_order, p_kitchen, p_words, p_version, p_ends); end loop; end $$;

-- 5. What each person must know, from how things stand --------------------------------------------------------------------------------------------------------
create function ms(p timestamptz) returns bigint language sql immutable as $$ select floor(extract(epoch from p) * 1000)::bigint $$;

create function notices_customer(o orders) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_tag text := 'order:' || o.id; v_ver bigint := ms(o.updated_at); v_eta integer; v_rider text; v_door timestamptz; v_name text; v_kind text := 'step'; v_step text := o.status; v_t text; v_b text; v_btn jsonb := '[]'; v_photo text; v_pay text; v_ends timestamptz; v_no boolean;
begin
  if not exists (select 1 from notice_devices where person = o.session_id and app = 'customer' and dead_at is null) then return; end if;
  if o.status = 'cancelled' and o.cancelled_by = 'customer' then perform notice_close(o.session_id, 'customer', v_tag, 'order_over'); return; end if;   -- he knows: he did it
  if o.status in ('delivered', 'cancelled') and o.updated_at < now() - interval '30 minutes' then return; end if;
  select ceil(t.eta_min)::integer into v_eta from order_tracking t where t.order_id = o.id;
  select r.name into v_name from riders r where r.user_id = o.rider_id;
  v_rider := first_name(v_name, 'Your rider');
  select m.image_url into v_photo from menu_items m where m.id::text = o.items -> 0 ->> 'menu_item_id';
  v_pay := case when o.paid_at is not null then '' else 'Keep ' || rupees(o.total_paise) || ' ready. ' end;
  if o.status = 'out_for_delivery' then select min(created_at) into v_door from order_events where order_id = o.id and event = 'order.arriving'; end if;
  if v_door is not null then
    v_ver := greatest(v_ver, ms(v_door));
    v_btn := jsonb_build_array(button('call_rider', 'Call the rider'), button('coming', 'I am coming'));
    if v_door < now() - interval '5 minutes' then
      v_kind := 'door_wait'; v_step := 'door_wait'; v_t := v_rider || ' is still waiting'; v_b := 'Please come to the door, or call.'; v_ver := v_ver + 1;
    else
      v_kind := 'door'; v_step := 'arriving'; v_t := v_rider || ' is at your door'; v_b := btrim(v_pay || case when drop_code_on() then 'Tap for delivery code.' else '' end);
    end if;
    if exists (select 1 from order_events where order_id = o.id and event = 'order.coming') then
      v_b := v_rider || ' knows you are coming.'; v_btn := jsonb_build_array(button('call_rider', 'Call the rider'));
    end if;
    v_ends := now() + interval '1 hour';
  elsif o.status not in ('delivered', 'cancelled') and o.arrive_by < now() - interval '10 minutes' then
    v_kind := 'late'; v_step := 'late'; v_t := 'A little late'; v_btn := jsonb_build_array(button('call_support', 'Call support'));
    v_b := case o.status when 'ready' then 'Food is ready. Waiting on the rider.' when 'out_for_delivery' then 'On the way. Waiting on the rider.' else 'Cooking now. Waiting on the kitchen.' end;
    v_ends := now() + interval '2 hours';
  elsif o.status = 'placed' then
    v_t := 'Order placed'; v_b := 'Working out the time.'; v_ends := o.created_at + interval '40 minutes'; v_eta := null;
  elsif o.status in ('accepted', 'preparing') then
    v_step := 'accepted'; v_t := case when o.status = 'accepted' then 'Accepted' else 'Cooking now' end; v_b := case when o.status = 'accepted' then 'The kitchen accepted your order.' else 'Your order is being cooked.' end;
  elsif o.status = 'ready' then v_t := 'Food is ready'; v_b := 'Your order is ready.';
  elsif o.status = 'out_for_delivery' then v_t := 'On the way'; v_b := v_rider || ' is bringing your order.';
  elsif o.status = 'delivered' then
    v_kind := 'done'; v_t := 'Delivered'; v_b := 'Enjoy your meal.'; v_ends := coalesce(o.delivered_at, o.updated_at) + interval '20 minutes';
  else
    v_kind := 'no';
    v_no := o.cancel_reason like 'The kitchen did not answer%';
    v_t := case when v_no or o.cancelled_by = 'rider' or o.accepted_at is not null then 'We cancelled your order' else 'We could not take your order' end;
    v_b := case when v_no then 'The kitchen did not answer.' when o.cancel_reason = 'refused_at_door' then 'It could not be handed over.' when o.cancel_reason like 'The payment was not finished%' then 'The payment was not finished.' else regexp_replace(sentence(o.cancel_reason), ', so we cannot make this( order| one)\.$', '.') end;   -- the title says it already
    -- Paid: the way of the money comes first, and only once it is really written down as owed back.
    v_b := btrim(case when exists (select 1 from refunds r where r.order_id = o.id) then 'Your ' || rupees(o.total_paise) || ' comes back in 5 to 7 days. ' || regexp_replace(upper(left(regexp_replace(v_b, '^Sorry, ', ''), 1)) || substr(regexp_replace(v_b, '^Sorry, ', ''), 2), '\s+$', '') when o.paid_at is null then v_b || ' Nothing to pay.' else v_b end);
    v_btn := jsonb_build_array(case when v_no then button('tell_open', 'Tell me when it opens') else button('order_else', 'Order something else') end);
    v_ends := now() + interval '8 hours';
  end if;
  if v_kind = 'step' and coalesce(v_eta, 0) > 0 then v_t := v_eta || ' min • ' || v_t; end if;
  perform notice_put(o.session_id, 'customer', v_kind, v_tag, v_step, o.id, o.kitchen_id,
    jsonb_strip_nulls(jsonb_build_object('title', v_t, 'body', v_b, 'said', regexp_replace(v_t, '^\d+ min • ', ''), 'status', case when v_kind in ('door', 'door_wait') then 'arriving' else o.status end, 'late', case when v_kind = 'late' then true end,
      'eta_min', case when v_kind = 'step' and v_eta > 0 then v_eta end, 'arrive_at', case when v_kind = 'step' and v_eta > 0 then ms(now() + make_interval(mins => v_eta)) end, 'rider', case when v_name is not null and o.status in ('ready', 'out_for_delivery') then v_rider end,
      'photo', v_photo, 'buttons', case when jsonb_array_length(v_btn) > 0 then v_btn end, 'url', '/customer/?order_id=' || o.id)),
    v_ver, coalesce(v_ends, now() + interval '3 hours'));
end $$;

-- The kitchen's ring is one line for the whole kitchen: how many orders wait, since when, and what is in them.
create function notices_kitchen(p_kitchen uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  k kitchens; v_n integer; v_since timestamptz; v_orders jsonb; v_words jsonb; v_person text; v_tag text := 'ring:' || p_kitchen; v_step text; v_ver bigint; v_heard boolean; v_claimed boolean; v_was notices;
begin
  select * into k from kitchens where id = p_kitchen;
  if k.id is null or k.synthetic then return; end if;
  select count(*), min(w), jsonb_agg(jsonb_build_object('id', id, 'no', order_no(id), 'since', ms(w), 'dishes', dish_line(items), 'note', nullif(btrim(coalesce(instructions, '')), '')) order by w), min(id::text) filter (where w = first), max(ms(updated_at)),
         bool_and(exists (select 1 from order_claims c where c.order_id = x.id))
    into v_n, v_since, v_orders, v_step, v_ver, v_claimed
    from (select o.*, kitchen_waits_since(o) as w, min(kitchen_waits_since(o)) over () as first from orders o where o.kitchen_id = p_kitchen and o.status = 'placed' and kitchen_can_accept(o)) x;
  if v_n > 0 then
    v_words := jsonb_build_object('title', case when v_n = 1 then 'New order' else v_n || ' new orders' end, 'said', v_n,
      'body', case when v_n = 1 then sentence(v_orders -> 0 ->> 'dishes') || coalesce(E'\nNote: ' || (v_orders -> 0 ->> 'note'), '') else (select string_agg(e ->> 'dishes', E'\n' order by n) from jsonb_array_elements(v_orders) with ordinality y(e, n) where n <= 4) end,
      'orders', case when v_n <= 5 then v_orders else (select jsonb_agg(e order by n) from jsonb_array_elements(v_orders) with ordinality y(e, n) where n <= 5) end, 'waiting', v_n, 'since', ms(v_since),
      'status', 'kitchen_new', 'buttons', jsonb_build_array(button('open', case when v_n = 1 then 'See the order' else 'See the orders' end)), 'url', '/kitchen/');
    for v_person in select user_id::text from kitchen_staff where kitchen_id = p_kitchen loop
      -- One line rings on while any order waits: it keeps the step it began with, so a new order changes its words and does not start another line.
      select * into v_was from notices where person = v_person and app = 'kitchen' and tag = v_tag and closed_at is null;
      perform notice_put(v_person, 'kitchen', 'kitchen_ring', v_tag, coalesce(v_was.step, v_step || ':' || ms(v_since)), null, p_kitchen, v_words, greatest(v_ver, coalesce(v_was.version, 0)), v_since + interval '40 minutes');
    end loop;
  else
    for v_person in select person from notices where app = 'kitchen' and tag = v_tag and closed_at is null loop perform notice_close(v_person, 'kitchen', v_tag, 'answered'); end loop;
  end if;
  -- Your phone: after 4 minutes, or after 1 when no phone of the kitchen has said "heard".
  v_heard := exists (select 1 from notices n where n.kitchen_id = p_kitchen and n.kind = 'kitchen_ring' and n.closed_at is null and n.heard_at is not null);
  v_tag := 'no_answer:' || p_kitchen;
  if v_n > 0 and not v_claimed and v_since < now() - (case when v_heard then interval '4 minutes' else interval '1 minute' end) then
    for v_person in select notice_admin_people() loop
      select * into v_was from notices where person = v_person and app = 'admin' and tag = v_tag and closed_at is null and kind = 'no_answer';
      perform notice_put(v_person, 'admin', 'no_answer', v_tag, coalesce(v_was.step, 'since:' || ms(v_since)), null, p_kitchen, jsonb_build_object('title', k.name || ': no answer', 'said', v_n, 'body', v_n || case when v_n = 1 then ' order' else ' orders' end || ', waiting since ' || btrim(to_char(v_since at time zone 'Asia/Kolkata', 'FMHH12:MI am')) || '.',
        'bad', true, 'buttons', jsonb_build_array(button('on_it', 'I am on it'), button('call_kitchen', 'Call the kitchen')), 'url', '/admin/'), greatest(v_ver, coalesce(v_was.version, 0)), v_since + interval '40 minutes');
    end loop;
  elsif v_n = 0 then   -- answered: the same line changes its words, without a sound
    for v_was in select * from notices where app = 'admin' and tag = v_tag and kind = 'no_answer' and closed_at is null loop
      if exists (select 1 from orders o where o.kitchen_id = p_kitchen and o.accepted_at >= v_was.created_at) then
        perform notice_put(v_was.person, 'admin', 'works_again', v_tag, v_was.step, null, p_kitchen, jsonb_build_object('title', k.name || ' has answered', 'said', 'a', 'body', 'After ' || greatest(1, round(extract(epoch from now() - to_timestamp(split_part(v_was.step, ':', 2)::numeric / 1000)) / 60)) || ' min. Nothing to do.', 'url', '/admin/'), greatest(ms(now()), v_was.version));
      else perform notice_close(v_was.person, 'admin', v_tag, 'over'); end if;
    end loop;
  end if;
end $$;

create function notices_staff(o orders) returns void
language plpgsql security definer set search_path = public as $$
declare v_tag text := 'order:' || o.id; v_ver bigint := ms(o.updated_at); v_person text; v_no text := 'No. ' || order_no(o.id); r order_riders; v_was notices; v_rname text; k kitchens; v_late integer;
begin
  select * into k from kitchens where id = o.kitchen_id;
  -- Kitchen: the cooking time is over by 3 minutes and nobody tapped Ready. Or: cancelled, stop.
  if o.status in ('accepted', 'preparing') and o.ready_by < now() - interval '3 minutes' then
    v_late := floor(extract(epoch from now() - o.ready_by) / 60);
    for v_person in select user_id::text from kitchen_staff where kitchen_id = o.kitchen_id loop
      if not exists (select 1 from notices where person = v_person and app = 'kitchen' and tag = v_tag and kind = 'not_ready') then
        perform notice_put(v_person, 'kitchen', 'not_ready', v_tag, 'not_ready', o.id, o.kitchen_id, jsonb_build_object('title', v_no || ' is ' || v_late || ' min late', 'said', 'x', 'body', sentence(dish_line(o.items, false)) || ' Packed? Tap Ready.', 'buttons', jsonb_build_array(button('ready', 'Ready')), 'status', 'kitchen_late', 'url', '/kitchen/?order_id=' || o.id), v_ver, now() + interval '30 minutes');
      end if;
    end loop;
  elsif o.status = 'cancelled' and o.accepted_at is not null and o.cancelled_by is distinct from 'kitchen' and o.updated_at > now() - interval '15 minutes' and not exists (select 1 from order_events where order_id = o.id and event = 'order.picked_up') then
    for v_person in select user_id::text from kitchen_staff where kitchen_id = o.kitchen_id loop
      perform notice_put(v_person, 'kitchen', 'stop_cooking', v_tag, 'stop', o.id, o.kitchen_id, jsonb_build_object('title', 'Cancelled. Stop cooking', 'said', 'x', 'body', v_no || ': ' || sentence(dish_line(o.items)), 'bad', true, 'status', 'kitchen_stop', 'url', '/kitchen/?order_id=' || o.id), v_ver, now() + interval '2 hours');
    end loop;
  else
    for v_person in select person from notices where app = 'kitchen' and tag = v_tag and closed_at is null and kind = 'not_ready' loop perform notice_close(v_person, 'kitchen', v_tag, 'answered'); end loop;
  end if;

  -- Rider: named and the food is ready. It sounds at 0, 30 and 60 seconds until he gives a sign. Taken away: he is told, with what to do with the food.
  select * into r from order_riders where order_id = o.id order by id desc limit 1;
  if o.status = 'ready' and r.left_at is null and r.rider_id is not null and r.signed_at is null then
    perform notice_put(r.rider_id::text, 'rider', 'delivery', v_tag, 'named:' || r.id, o.id, o.kitchen_id, jsonb_build_object('title', 'New delivery · ' || v_no, 'said', 'x', 'body', '1 packet is ready at the kitchen.', 'status', 'rider_new', 'buttons', jsonb_build_array(button('ok', 'OK'), button('kitchen_way', 'Kitchen ka raasta')),
      'lat', k.lat, 'lng', k.lng, 'url', '/rider/?order_id=' || o.id), greatest(v_ver, ms(r.named_at)), now() + interval '30 minutes');
  end if;
  for v_was in select * from notices where app = 'rider' and tag = v_tag and closed_at is null and kind = 'delivery' loop
    if exists (select 1 from order_riders x where 'named:' || x.id = v_was.step and x.signed_at is not null) and o.status not in ('cancelled') then perform notice_close(v_was.person, 'rider', v_tag, 'seen');
    elsif o.status = 'cancelled' or r.rider_id::text <> v_was.person or r.left_at is not null then
      perform notice_put(v_was.person, 'rider', 'delivery_over', v_tag, 'over:' || v_was.step, o.id, o.kitchen_id, jsonb_build_object('title', 'Cancelled · ' || v_no, 'said', 'x', 'body', 'Do not pick it up.', 'bad', true, 'status', 'rider_over', 'buttons', jsonb_build_array(button('ok', 'OK')), 'url', '/rider/'), greatest(ms(now()), v_was.version), now() + interval '1 hour');
    end if;
  end loop;
  if o.status = 'cancelled' and o.cancelled_by is distinct from 'rider' and o.rider_id is not null and o.updated_at > now() - interval '15 minutes' then
    v_was.words := case when exists (select 1 from order_events where order_id = o.id and event = 'order.picked_up') then jsonb_build_object('body', 'Take the food back to the kitchen.', 'buttons', jsonb_build_array(button('kitchen_way', 'Kitchen ka raasta')), 'lat', k.lat, 'lng', k.lng)
                        else jsonb_build_object('body', 'Do not pick it up.', 'buttons', jsonb_build_array(button('ok', 'OK'))) end;
    if not exists (select 1 from notices where person = o.rider_id::text and app = 'rider' and tag = v_tag and kind = 'delivery_over') then
      perform notice_put(o.rider_id::text, 'rider', 'delivery_over', v_tag, 'over', o.id, o.kitchen_id, jsonb_build_object('title', 'Cancelled · ' || v_no, 'said', 'x', 'bad', true, 'status', 'rider_over', 'url', '/rider/') || v_was.words, v_ver, now() + interval '2 hours');
    end if;
  end if;
  -- Only an installed app: a web page sends no place while Maps is in front, and it would be told a thing that is not true.
  if o.status = 'out_for_delivery' and exists (select 1 from notice_devices where person = o.rider_id::text and app = 'rider' and kind <> 'web' and dead_at is null) then
    if exists (select 1 from riders where user_id = o.rider_id and coalesce(located_at, o.updated_at) < now() - interval '90 seconds') then
      perform notice_put(o.rider_id::text, 'rider', 'place_off', 'place', 'off:' || ms((select coalesce(located_at, o.updated_at) from riders where user_id = o.rider_id)), o.id, null, jsonb_build_object('title', 'Location band hai', 'said', 'x', 'body', 'Location allow karein, tabhi customer ko aap dikhenge.', 'status', 'rider_place', 'buttons', jsonb_build_array(button('settings', 'Open settings')), 'url', '/rider/'), ms(now()), now() + interval '1 hour');
    else perform notice_close(o.rider_id::text, 'rider', 'place', 'over'); end if;
  end if;

  -- You: a rider without a sign for 2 minutes, or none at all for 5; money that is disputed. The same line goes when it is settled.
  if exists (select 1 from order_waits w where w.order_id = o.id and w.kind in ('rider_quiet', 'no_rider') and w.due < now()) then
    select first_name(name, 'The rider') into v_rname from riders where user_id = o.rider_id;
    perform notice_admins('no_rider', v_tag, 'no_rider:' || coalesce(r.id::text, '0'), o.id, o.kitchen_id, jsonb_build_object('title', 'No rider for ' || v_no, 'said', 'x', 'body', case when o.rider_id is not null then v_rname || ' has not answered. The food is ready.' else 'Nobody is free. The food is ready.' end, 'bad', true,
      'buttons', case when o.rider_id is not null then jsonb_build_array(button('call_rider', 'Call ' || v_rname)) else '[]'::jsonb end, 'url', '/admin/?order_id=' || o.id), v_ver, now() + interval '1 hour');
  elsif o.status = 'delivered' and o.money_due_reason = 'says_already_paid' and o.updated_at > now() - interval '1 hour' then
    perform notice_admins('paid_or_not', v_tag, 'paid_or_not', o.id, o.kitchen_id, jsonb_build_object('title', rupees(o.total_paise) || ': paid or not?', 'said', 'x', 'body', 'The customer says yes. We see no payment.', 'buttons', jsonb_build_array(button('call_rider', 'Call the rider')), 'url', '/admin/?order_id=' || o.id), v_ver, now() + interval '3 hours');
  else
    for v_person in select person from notices where app = 'admin' and tag = v_tag and closed_at is null and kind in ('no_rider', 'paid_or_not') loop perform notice_close(v_person, 'admin', v_tag, 'over'); end loop;
  end if;
end $$;

create function notices_for_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order;
  if o.id is null or exists (select 1 from kitchens where id = o.kitchen_id and synthetic) then return; end if;   -- the simulator's city tells nobody
  perform notices_customer(o);
  perform notices_staff(o);
end $$;

-- 6. Rounds: which phone gets it now ---------------------------------------------------------------------------------------------------------------------------------
-- After a change of one order: only its own lines and its kitchen's, so two orders never wait for each other here. The clock's step takes all.
create function notice_rounds(p_order uuid default null, p_kitchen uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare v_n integer; v_more integer;
begin
  update notices set closed_at = now(), why = 'too_old', next_at = null where closed_at is null and ends_at < now();
  with due as (
    select n.*, k.every_s, k.rounds from notices n join notice_kinds k on k.kind = n.kind where n.closed_at is null and n.next_at <= now()
       and (p_order is null or n.order_id = p_order or n.order_id is null and n.kitchen_id = p_kitchen) for no key update of n skip locked
  ), made as (
    insert into notice_sends (notice_id, device_id, round, quiet)
    select due.id, d.id, due.round + 1, due.told_at is not null and due.every_s is null
      from due join notice_devices d on d.person = due.person and d.app = due.app and d.dead_at is null
     where (due.app <> 'customer' or d.kind <> 'web' or not exists (select 1 from notice_devices x where x.person = due.person and x.app = due.app and x.dead_at is null and x.kind <> 'web'))   -- who has the app gets nothing from the browser
       -- A phone that said "heard" rings by itself until the answer: it is reminded once a minute, the others every 15 seconds.
       and (due.level <> 'ring' or d.kind = 'web' or not exists (select 1 from notice_sends s where s.notice_id = due.id and s.device_id = d.id and s.heard_at is not null and s.made_at > now() - interval '55 seconds'))
    on conflict do nothing returning notice_id)
  update notices n set round = n.round + 1, told_at = now(), next_at = case when due.every_s is not null and n.round + 1 < due.rounds then now() + make_interval(secs => due.every_s) end from due where n.id = due.id;
  get diagnostics v_n = row_count;
  if p_order is not null then return v_n; end if;
  -- A phone that came later gets what stands now.
  insert into notice_sends (notice_id, device_id, round)
  select n.id, d.id, n.round from notices n join notice_devices d on d.person = n.person and d.app = n.app and d.dead_at is null and d.created_at > n.created_at
   where n.closed_at is null and n.round > 0 and n.level <> 'silent' and n.told_at > now() - interval '15 minutes' and not exists (select 1 from notice_sends s where s.notice_id = n.id and s.device_id = d.id)
  on conflict do nothing;
  get diagnostics v_more = row_count;
  return v_n + v_more;
end $$;

create function notice_call() returns void   -- the sender is called only when there is something to send
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from notice_sends where sent_at is null and error is null and made_at > now() - interval '10 minutes' and (taken_at is null or taken_at < clock_timestamp() - interval '30 seconds')) then return; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_notify_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_notify_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then return; end if;
  perform net.http_post(url := regexp_replace(v_url, '/[^/]*$', '/send'), body := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', v_secret), timeout_milliseconds := 20000);
exception when others then raise warning 'notice_call: %', sqlerrm;
end $$;

-- What the sender takes. A row is his for 30 seconds; three tries, then it is given up. A line that is over by now is not sent any more.
create function notice_sends_take_v1(p_n integer default 100) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  update notice_sends s set error = 'over' from notices n where n.id = s.notice_id and s.sent_at is null and s.error is null and (s.made_at < now() - interval '10 minutes' or (not s.stop and n.closed_at is not null)
      or exists (select 1 from notice_sends y where y.notice_id = s.notice_id and y.device_id = s.device_id and y.round > s.round));
  with mine as (
    update notice_sends s set taken_at = clock_timestamp(), tries = s.tries + 1 from (
      select id from notice_sends where sent_at is null and error is null and tries < 3 and (taken_at is null or taken_at < clock_timestamp() - interval '30 seconds') order by id limit least(greatest(p_n, 1), 500) for update skip locked) x
    where s.id = x.id returning s.*)
  select coalesce(jsonb_agg(jsonb_build_object('send', m.id, 'kind', d.kind, 'address', d.address, 'p256dh', d.p256dh, 'auth', d.auth, 'old', d.version is null,
      'ttl', case when m.stop then 3600 else greatest(30, least(k.ttl_s, extract(epoch from n.ends_at - now())::integer)) end,
      'message', (n.words - 'said') || jsonb_strip_nulls(jsonb_build_object('v', 2, 'send', m.id, 'receipt', m.receipt, 'kind', n.kind, 'app', n.app, 'tag', n.tag, 'step', n.step, 'level', case when m.quiet then 'silent' else n.level end, 'round', m.round,
         'version', n.version, 'at', ms(now()), 'ends', ms(n.ends_at), 'order_id', n.order_id, 'kitchen_id', n.kitchen_id, 'stop', case when m.stop then true end))
        -- The customer app from before 24 Dec dials a number that was made up when it gets none, so it still gets ours.
        || case when d.version is null and d.kind = 'android' and n.app = 'customer' and n.order_id is not null then (push_job_v2(n.order_id) - 'devices' - 'ok' - 'status') || jsonb_build_object('line', n.words -> 'body') else '{}'::jsonb end) order by m.id), '[]'::jsonb) into v
    from mine m join notices n on n.id = m.notice_id join notice_kinds k on k.kind = n.kind join notice_devices d on d.id = m.device_id;
  return v;
end $$;
create function notice_sends_done_v1(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare e jsonb;
begin
  for e in select * from jsonb_array_elements(p) loop
    if (e ->> 'gone')::boolean then
      update notice_devices set dead_at = now() where id = (select device_id from notice_sends where id = (e ->> 'send')::bigint);
      update notice_sends set error = 'gone' where id = (e ->> 'send')::bigint;
    elsif (e ->> 'ok')::boolean then update notice_sends set sent_at = clock_timestamp(), error = null where id = (e ->> 'send')::bigint;
    else update notice_sends set error = case when tries >= 3 then left(coalesce(e ->> 'error', 'failed'), 120) end, taken_at = case when tries >= 3 then taken_at else clock_timestamp() - interval '30 seconds' + make_interval(secs => 5 * tries) end where id = (e ->> 'send')::bigint; end if;
  end loop;
end $$;

-- 7. What a phone says back. The receipt came only in its own message --------------------------------------------------------------------------------------------
create function notice_heard_v1(p_send bigint, p_receipt uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare s notice_sends;
begin
  update notice_sends set heard_at = coalesce(heard_at, clock_timestamp()) where id = p_send and receipt = p_receipt returning * into s;
  if s.id is null then return false; end if;
  update notices set heard_at = coalesce(heard_at, clock_timestamp()) where id = s.notice_id;
  update notice_devices set heard_at = clock_timestamp(), seen_at = clock_timestamp() where id = s.device_id;
  return true;
end $$;

-- The phone key: "I am here". The answer says whether something rings, so a phone hears of an order within a minute also when Google's messages do not come through.
create function device_beat_v1(p_device bigint, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d notice_devices; v jsonb;
begin
  select * into d from notice_devices where id = p_device and key_hash is not null and key_hash = phone_key_hash(coalesce(p_key, '')) and dead_at is null;
  if d.id is null or not person_in_app(d.person::uuid, d.app) then return jsonb_build_object('ok', false, 'error', 'unknown_phone'); end if;   -- removed from the team, or signed in elsewhere: the key is dead
  update notice_devices set seen_at = clock_timestamp(), beats = true where id = d.id;
  select n.words - 'said' || jsonb_build_object('v', 2, 'kind', n.kind, 'app', n.app, 'tag', n.tag, 'level', n.level, 'version', n.version, 'ends', ms(n.ends_at)) into v from notices n where n.person = d.person and n.app = d.app and n.level = 'ring' and n.closed_at is null order by n.id desc limit 1;
  return jsonb_build_object('ok', true, 'ring', v);
end $$;

-- One tap on the alert, the app stays closed. It does this one thing, for this one line, as this one person, and only while the line stands and he still belongs to the app.
create function notice_act_v1(p_send bigint, p_receipt uuid, p_do text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s notice_sends; n notices; v jsonb; v_o orders; v_was text := current_setting('request.jwt.claims', true);
begin
  select * into s from notice_sends where id = p_send and receipt = p_receipt;
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'unknown', 'message', 'Not sent. Open the app.'); end if;
  perform notice_heard_v1(p_send, p_receipt);
  select * into n from notices where id = s.notice_id;
  if not person_in_app(n.person::uuid, n.app) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot do this any more.'); end if;
  if n.acted_at is not null and n.action = p_do then return jsonb_build_object('ok', true, 'already_done', true); end if;   -- the same tap after a lost answer
  if n.closed_at is not null and n.kind <> 'how' then return jsonb_build_object('ok', false, 'error', 'too_late', 'message', 'Too late. Open the app.'); end if;
  if n.order_id is not null then select * into v_o from orders where id = n.order_id; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', n.person, 'role', 'authenticated')::text, true);   -- the same checks as in the app decide
  v := case
    when p_do = 'ok' and n.kind = 'delivery' then rider_ok_v1(n.order_id)
    when p_do = 'ok' then jsonb_build_object('ok', true)
    when p_do = 'ready' and n.kind = 'not_ready' then notice_ready(n.order_id)
    when p_do = 'coming' and n.kind in ('door', 'door_wait') then customer_coming_v1(n.order_id)
    when p_do = 'on_it' and n.kind = 'no_answer' then on_it_v1(n.kitchen_id)
    when p_do in ('good', 'not_good') and n.kind = 'how' then how_was_it_v1(n.order_id, p_do = 'good')
    when p_do = 'tell_open' and n.kind = 'no' then open_alert_add_v2(n.kitchen_id)
    else jsonb_build_object('ok', false, 'error', 'not_here', 'message', 'Open the app.') end;
  perform set_config('request.jwt.claims', coalesce(v_was, ''), true);
  if coalesce((v ->> 'ok')::boolean, false) then
    update notices set acted_at = now(), action = p_do where id = n.id;
    if n.kind in ('delivery', 'delivery_over', 'not_ready', 'no_answer', 'how') then perform notice_close(n.person, n.app, n.tag, 'answered'); perform notice_call(); end if;
  end if;
  return v - 'order';   -- a phone key never reads an order
exception when others then
  perform set_config('request.jwt.claims', coalesce(v_was, ''), true);
  return jsonb_build_object('ok', false, 'error', 'not_sent', 'message', 'Not sent. Tap again.');
end $$;

create function notice_ready(p_order uuid) returns jsonb   -- Accepted goes through Cooking to Ready, as two taps would
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if (select status from orders where id = p_order) = 'accepted' then v := act_on_order(p_order, 'prepare', null); if not (v ->> 'ok')::boolean then return v; end if; end if;
  if (select status from orders where id = p_order) = 'ready' then return jsonb_build_object('ok', true, 'already_done', true); end if;
  return act_on_order(p_order, 'ready', null);
end $$;
create function customer_coming_v1(p_order uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order and session_id in (select my_sessions()) and status = 'out_for_delivery' for update;
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'too_late', 'message', 'This order is not at your door.'); end if;
  if not exists (select 1 from order_events where order_id = o.id and event = 'order.coming') then
    insert into order_events (order_id, kitchen_id, session_id, event, actor) values (o.id, o.kitchen_id, o.session_id, 'order.coming', 'customer');
  end if;
  return jsonb_build_object('ok', true);
end $$;
create function on_it_v1(p_kitchen uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  insert into order_claims (order_id, by_user) select o.id, auth.uid() from orders o where o.kitchen_id = p_kitchen and o.status = 'placed' and kitchen_can_accept(o) on conflict do nothing;
  perform notice_close(x, 'admin', 'no_answer:' || p_kitchen, 'on_it') from notice_admin_people() x;
  perform notice_call();   -- the other phones fall silent now, not with the next step of the clock
  return jsonb_build_object('ok', true);
end $$;
create function how_was_it_v1(p_order uuid, p_good boolean) returns jsonb   -- Good is five stars for the food, Not good is two; the page asks what went wrong
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order and session_id in (select my_sessions()) and status = 'delivered';
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  insert into order_ratings (order_id, food_score, kitchen_id, rider_id) values (o.id, case when p_good then 5 else 2 end, o.kitchen_id, o.rider_id) on conflict (order_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;
create function notice_choice_v1(p_purpose text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_on is null or p_purpose not in ('how') then return jsonb_build_object('ok', false, 'error', 'invalid_request'); end if;
  insert into notice_choices (session_id, purpose, is_on) values (auth.uid()::text, p_purpose, p_on) on conflict (session_id, purpose) do update set is_on = excluded.is_on, at = now();
  return jsonb_build_object('ok', true);
end $$;
create function notice_choices_v1() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('how', coalesce((select is_on from notice_choices where session_id = auth.uid()::text and purpose = 'how'), true),
    'dishes', coalesce((select jsonb_agg(dish_id) from notice_wishes where session_id = auth.uid()::text), '[]'::jsonb), 'open', coalesce((select jsonb_agg(kitchen_id) from open_alerts where session_id = auth.uid()::text), '[]'::jsonb))
$$;
create function dish_wish_v1(p_dish uuid, p_on boolean) returns jsonb   -- Tell me when it is back · Remove
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'unauthorized', 'message', 'Sign in first.'); end if;
  if not p_on then delete from notice_wishes where session_id = auth.uid()::text and dish_id = p_dish; return jsonb_build_object('ok', true); end if;
  if not exists (select 1 from menu_items where id = p_dish) then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'This dish is not on the menu.'); end if;
  if not exists (select 1 from notice_devices where person = auth.uid()::text and app = 'customer' and dead_at is null) then return jsonb_build_object('ok', false, 'error', 'no_push', 'message', 'Allow alerts first.'); end if;
  if (select count(*) from notice_wishes where session_id = auth.uid()::text) >= 20 then return jsonb_build_object('ok', false, 'error', 'too_many', 'message', 'That is enough for now.'); end if;
  insert into notice_wishes (session_id, dish_id) values (auth.uid()::text, p_dish) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;
create or replace function open_alert_add_v2(p_kitchen uuid) returns jsonb   -- also for an installed app now
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'invalid_request'; end if;
  if not exists (select 1 from kitchens where id = p_kitchen) then return jsonb_build_object('error', 'not_found', 'message', 'This kitchen is not on GoServe.'); end if;
  if not exists (select 1 from notice_devices where person = auth.uid()::text and app = 'customer' and dead_at is null) then return jsonb_build_object('error', 'no_push', 'message', 'Allow alerts first.'); end if;
  insert into open_alerts (session_id, kitchen_id) values (auth.uid()::text, p_kitchen) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- 8. The clock's part ----------------------------------------------------------------------------------------------------------------------------------------------------
create function notices_wishes(p_now timestamptz default now()) returns void   -- p_now: only a test gives another hour of the day
language plpgsql security definer set search_path = public as $$
declare a record;
begin
  -- We are open: only while it is true. The wish is done with it.
  delete from open_alerts where created_at < now() - interval '3 days';
  for a in delete from open_alerts x using kitchens k where k.id = x.kitchen_id and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, now()) returning x.session_id, x.kitchen_id, x.created_at, k.closes_at loop
    perform notice_put(a.session_id, 'customer', 'open', 'open', 'open:' || a.kitchen_id || ':' || ms(a.created_at), null, a.kitchen_id, jsonb_build_object('title', 'We are open', 'said', 'x', 'body', 'You asked us to tell you.', 'status', 'open',
      'photo', (select image_url from menu_items where kitchen_id = a.kitchen_id and available and image_url is not null order by sort limit 1), 'url', '/customer/'), ms(now()), now() + interval '3 hours');
    if a.created_at < date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' then update notices set level = 'silent' where person = a.session_id and app = 'customer' and tag = 'open' and closed_at is null; end if;   -- asked on another day: no sound
  end loop;
  -- A dish is back: the kitchen has tapped Open and the dish is on. Not at night.
  if (p_now at time zone 'Asia/Kolkata')::time between time '10:00' and time '22:30' then
    for a in delete from notice_wishes w using menu_items m, kitchens k where m.id = w.dish_id and m.available and k.id = m.kitchen_id and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, now()) and w.created_at < now() - interval '10 minutes'
             returning w.session_id, w.created_at, m.id as dish_id, m.name, m.image_url, m.kitchen_id loop
      perform notice_put(a.session_id, 'customer', 'dish', 'dish:' || a.dish_id, 'back:' || ms(a.created_at), null, a.kitchen_id, jsonb_strip_nulls(jsonb_build_object('title', a.name || ' is back', 'said', 'x', 'body', 'You asked us to tell you.', 'status', 'dish', 'photo', a.image_url, 'url', '/customer/?dish_id=' || a.dish_id)), ms(now()), now() + interval '3 hours');
    end loop;
    -- How was it? 40 minutes after the meal. The first three orders, then once in two weeks. Never after a late one, while another order runs, when there are stars already, or after three without an answer.
    for a in select o.* from orders o join kitchens k on k.id = o.kitchen_id and not k.synthetic
              where o.status = 'delivered' and o.delivered_at between now() - interval '2 hours' and now() - interval '40 minutes' and o.created_at > now() - interval '6 hours'
                and not exists (select 1 from order_ratings r where r.order_id = o.id) and not coalesce(o.delivered_at > o.arrive_by + interval '10 minutes', false)
                and coalesce((select is_on from notice_choices c where c.session_id = o.session_id and c.purpose = 'how'), true)
                and not exists (select 1 from orders l where l.session_id = o.session_id and l.status not in ('delivered', 'cancelled'))
                and ((select count(*) from orders p where p.session_id = o.session_id and p.status = 'delivered') <= 3 or not exists (select 1 from notices h where h.person = o.session_id and h.kind = 'how' and h.created_at > now() - interval '14 days'))
                and (select count(*) from (select action from notices h where h.person = o.session_id and h.kind = 'how' and h.created_at > now() - interval '30 days' order by id desc limit 3) z where z.action is null) < 3
                and not exists (select 1 from notices h where h.order_id = o.id and h.kind = 'how') loop
      perform notice_put(a.session_id, 'customer', 'how', 'how', a.id::text, a.id, a.kitchen_id, jsonb_strip_nulls(case when jsonb_array_length(a.items) = 1
          then jsonb_build_object('title', 'How was the ' || lower(a.items -> 0 ->> 'name') || '?', 'body', 'Your answer goes to the cook.', 'buttons', jsonb_build_array(button('good', 'Good'), button('not_good', 'Not good')))
          else jsonb_build_object('title', 'How was your food?', 'body', 'Your answer goes to the cook.') end
        || jsonb_build_object('said', 'x', 'status', 'how', 'photo', (select image_url from menu_items m where m.id::text = a.items -> 0 ->> 'menu_item_id'), 'url', '/customer/?rate_order=' || a.id)), ms(now()), now() + interval '24 hours');
    end loop;
  end if;
end $$;

create function notices_admin(p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
declare a record; v_day date := (p_now at time zone 'Asia/Kolkata')::date; v_from timestamptz; v_n integer; v_ok integer; v_lost integer; v_late integer; v_no integer; v_t text; v_b text; v_ask text;
begin
  -- A kitchen that is open and whose installed app has given no sign for 3 minutes. (A browser page cannot be watched: Admin sees there that this kitchen has no phone that rings.)
  for a in select k.id, k.name, max(d.seen_at) as seen from kitchens k join kitchen_staff s on s.kitchen_id = k.id join notice_devices d on d.person = s.user_id::text and d.app = 'kitchen' and d.beats and d.dead_at is null
            where not k.synthetic and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, now()) group by k.id, k.name loop
    if a.seen < now() - interval '3 minutes' and a.seen > now() - interval '12 hours' then
      perform notice_admins('kitchen_silent', 'silent:' || a.id, 'since:' || ms(a.seen), null, a.id, jsonb_build_object('title', a.name || ': no ring', 'said', 'x', 'body', 'No sign of its phone since ' || btrim(to_char(a.seen at time zone 'Asia/Kolkata', 'FMHH12:MI am')) || '.', 'bad', true, 'buttons', jsonb_build_array(button('call_kitchen', 'Call the kitchen')), 'url', '/admin/'), ms(a.seen), now() + interval '6 hours');
    else perform notice_close(x, 'admin', 'silent:' || a.id, 'over') from notice_admin_people() x; end if;
  end loop;
  -- Money back that a person must look at.
  for a in select r.id, r.order_id, r.amount_paise from refunds r where r.state = 'stuck' and r.updated_at > now() - interval '1 day' loop
    perform notice_admins('money_stuck', 'refund:' || a.id, 'stuck', a.order_id, null, jsonb_build_object('title', 'Money back did not go', 'said', 'x', 'body', coalesce('No. ' || order_no(a.order_id) || '. ', '') || 'Tap to see why.', 'bad', true, 'url', '/admin/' || coalesce('?order_id=' || a.order_id, '')), ms(now()));
  end loop;
  -- 8 in the morning: yesterday in one line; on Monday the week.
  if (p_now at time zone 'Asia/Kolkata')::time between time '08:00' and time '11:00' then
    v_from := (v_day - case when extract(isodow from v_day) = 1 then 7 else 1 end)::timestamp at time zone 'Asia/Kolkata';
    select count(*), count(*) filter (where o.status = 'delivered' and not coalesce(o.delivered_at > o.arrive_by + interval '10 minutes', false)), count(*) filter (where o.status = 'cancelled' and o.cancelled_by is distinct from 'customer'),
           count(*) filter (where o.status = 'delivered' and o.delivered_at > o.arrive_by + interval '10 minutes'), count(*) filter (where o.cancel_reason like 'The kitchen did not answer%')
      into v_n, v_ok, v_lost, v_late, v_no from orders o join kitchens k on k.id = o.kitchen_id and not k.synthetic where o.created_at >= v_from and o.created_at < v_day::timestamp at time zone 'Asia/Kolkata';
    if v_n > 0 then
      if extract(isodow from v_day) = 1 then
        select count(*) || case when count(*) = 1 then ' person' else ' people' end || ' asked for ' || x.pin || '.' into v_ask from area_requests x where x.created_at >= v_from group by x.pin order by count(*) desc limit 1;
        v_t := v_n || ' orders last week'; v_b := btrim(v_ok || ' on time, ' || v_lost || ' lost. ' || coalesce(v_ask, ''));
      elsif v_lost > 0 then
        v_t := v_lost || case when v_lost = 1 then ' order' else ' orders' end || ' lost yesterday'; v_b := case when v_no * 2 >= v_lost then 'Nobody answered in time. ' else '' end || (v_ok + v_late) || ' delivered.';
      else
        v_t := v_n || case when v_n = 1 then ' order, ' else ' orders, ' end || v_ok || ' on time'; v_b := 'Yesterday. ' || case when v_late = 0 then 'Nothing needs you.' else v_late || ' came late.' end;
      end if;
      perform notice_admins('yesterday', 'yesterday', v_day::text, null, null, jsonb_build_object('title', v_t, 'said', 'x', 'body', v_b, 'url', '/admin/?see=numbers'), ms(now()), greatest(now() + interval '1 hour', (v_day + 1)::timestamp at time zone 'Asia/Kolkata'));
    end if;
  end if;
end $$;

-- The steps of the clock (tick_run): one order, one kitchen, then the rest, then the sending. Whoever is changing an order this moment writes its lines himself, so that order is left alone.
create function notices_order_step(p uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from orders where id = p for no key update skip locked;
  if found then perform notices_for_order(p); end if;
end $$;
create function notices_left_step() returns void   -- whoever left the team is told nothing more, also not the rest of a ring
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  for v in select person, app, tag from notices where closed_at is null and app <> 'customer' and not person_in_app(person::uuid, app) loop perform notice_close(v.person, v.app, v.tag, 'left_the_team'); end loop;
end $$;
create function notices_send_step() returns void
language plpgsql security definer set search_path = public as $$ begin perform notice_rounds(); perform notice_call(); end $$;
create or replace function tick_steps() returns table (part text, id uuid) language sql stable security definer set search_path = public as $$
  select x.part, x.id from (
    select 1 as n, 'notices_order_step' as part, o.id from orders o where o.status not in ('delivered', 'cancelled')
    union all select 1, 'notices_order_step', o.id from orders o where o.status in ('delivered', 'cancelled') and o.created_at > now() - interval '6 hours' and o.updated_at > now() - interval '15 minutes'
    union all select 2, 'notices_kitchen', k.id from (select distinct kitchen_id as id from orders where status = 'placed' union select kitchen_id from notices where closed_at is null and kind in ('kitchen_ring', 'no_answer')) k
    union all select 3, 'notices_left_step', null union all select 4, 'notices_wishes', null union all select 5, 'notices_admin', null union all select 6, 'notices_send_step', null
    union all select 7, 'order_ends_step', null union all select 8, 'order_riders_step', null union all select 9, 'order_alarms_step', null union all select 10, 'money_tend_v1', null) x order by x.n
$$;
create function notices_tick_v1() returns jsonb   -- the steps about notices in one piece, for tests
language plpgsql security definer set search_path = public as $$
declare v record; v_err text;
begin
  for v in select s.part, s.id from tick_steps() s where s.part like 'notices%' loop v_err := tick_part(v.part, v.id); if v_err is not null then raise warning '% %: %', v.part, v.id, v_err; end if; end loop;
  return jsonb_build_object('ok', true);
end $$;

-- At once at every change, not only every 15 seconds. A message never stops an order.
create function notices_on_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status and new.rider_id is not distinct from old.rider_id and new.paid_at is not distinct from old.paid_at and new.payment_method is not distinct from old.payment_method and new.money_due_reason is not distinct from old.money_due_reason then return null; end if;
  if exists (select 1 from kitchens where id = new.kitchen_id and synthetic) then return null; end if;
  perform notices_for_order(new.id);
  if new.status = 'placed' or (tg_op = 'UPDATE' and old.status = 'placed') then perform notices_kitchen(new.kitchen_id); end if;
  if notice_rounds(new.id, new.kitchen_id) > 0 or exists (select 1 from notice_sends where stop and taken_at is null and error is null) then perform notice_call(); end if;
  return null;
exception when others then raise warning 'notices_on_order: % %', new.id, sqlerrm; return null;
end $$;
create trigger zz_orders_notices after insert or update on orders for each row execute function notices_on_order();   -- zz: after every other trigger, so the minutes and the rider are written
create function notices_on_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.event in ('order.arriving', 'order.coming') then
    perform notices_for_order(new.order_id);
    if notice_rounds(new.order_id) > 0 then perform notice_call(); end if;
  end if;
  return null;
exception when others then raise warning 'notices_on_event: % %', new.order_id, sqlerrm; return null;
end $$;
create trigger zz_order_events_notices after insert on order_events for each row execute function notices_on_event();
create function notices_on_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  if new.food_score <= 2 then
    select * into o from orders where id = new.order_id;
    perform notice_admins('bad_rating', 'rating:' || o.id, 'stars', o.id, o.kitchen_id, jsonb_build_object('title', new.food_score || case when new.food_score = 1 then ' star' else ' stars' end || ' for the food', 'said', 'x', 'body', dish_line(o.items, false) || ', ' || (select name from kitchens where id = o.kitchen_id) || '.', 'url', '/admin/?order_id=' || o.id), ms(now()));
    if notice_rounds(o.id) > 0 then perform notice_call(); end if;
  end if;
  return null;
exception when others then raise warning 'notices_on_rating: %', sqlerrm; return null;
end $$;
create trigger zz_ratings_notices after insert or update of food_score on order_ratings for each row execute function notices_on_rating();

-- 9. An order nobody answers ends after 10 minutes, once a phone has really been asked 12 times; after 15 if you are on it; after 30 if no phone could be asked at all.
create or replace function accept_ends_at(o orders) returns timestamptz
language sql stable security definer set search_path = public as $$
  select kitchen_waits_since(o) + case when exists (select 1 from order_claims c where c.order_id = o.id) then interval '15 minutes'
    when (select count(distinct s.round) from notices n join notice_sends s on s.notice_id = n.id where n.kitchen_id = o.kitchen_id and n.kind = 'kitchen_ring' and n.created_at > now() - interval '1 hour' and s.sent_at >= kitchen_waits_since(o)) >= 12 then interval '10 minutes'
    else interval '30 minutes' end
$$;

-- 10. The old ways are shut --------------------------------------------------------------------------------------------------------------------------------------------
drop trigger orders_push_outbox on orders;
drop trigger orders_push_jobs on orders;
drop trigger orders_kitchen_alert on orders;
drop trigger order_events_push_jobs on order_events;
drop trigger order_events_push_outbox on order_events;
do $$ declare j text; begin
  foreach j in array array['goserve-push-retry', 'goserve-door-check', 'goserve-kitchen-alert-again'] loop begin perform cron.unschedule(j); exception when others then null; end; end loop;
end $$;
-- n8n took the kitchen's rows here and dropped them. Nobody takes anything here any more.
revoke all on function push_outbox_take(integer), push_outbox_sent(bigint[]), open_alerts_sweep() from public, anon, authenticated, service_role;

do $$ declare f text; begin
  foreach f in array array['notice_close(text, text, text, text)', 'notice_put(text, text, text, text, text, uuid, uuid, jsonb, bigint, timestamptz)', 'notice_admin_people()', 'notice_admins(text, text, text, uuid, uuid, jsonb, bigint, timestamptz)', 'notices_customer(orders)', 'notices_kitchen(uuid)',
      'notices_staff(orders)', 'notices_for_order(uuid)', 'notice_rounds(uuid, uuid)', 'notice_call()', 'notice_sends_take_v1(integer)', 'notice_sends_done_v1(jsonb)', 'notice_ready(uuid)', 'notices_wishes(timestamptz)', 'notices_admin(timestamptz)', 'notices_tick_v1()', 'notices_order_step(uuid)', 'notices_left_step()', 'notices_send_step()', 'tick_steps()', 'notices_on_order()', 'notices_on_event()', 'notices_on_rating()', 'accept_ends_at(orders)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
revoke all on function notice_heard_v1(bigint, uuid), notice_act_v1(bigint, uuid, text), device_beat_v1(bigint, text) from public;
grant execute on function notice_heard_v1(bigint, uuid), notice_act_v1(bigint, uuid, text), device_beat_v1(bigint, text) to anon, authenticated;
revoke all on function customer_coming_v1(uuid), on_it_v1(uuid), how_was_it_v1(uuid, boolean), notice_choice_v1(text, boolean), notice_choices_v1(), dish_wish_v1(uuid, boolean) from public, anon;
grant execute on function customer_coming_v1(uuid), on_it_v1(uuid), how_was_it_v1(uuid, boolean), notice_choice_v1(text, boolean), notice_choices_v1(), dish_wish_v1(uuid, boolean) to authenticated;
