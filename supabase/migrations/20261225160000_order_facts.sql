-- The review of 24 Dec 2026, part 5: what an order must remember from the moment it is placed, and what stays when a person goes.
-- 1 launch_facts: the company's own facts in one place (name, address, GSTIN, licence ...). Each says whether it is real yet. Nothing real is known here: they are empty until he fills them in.
-- 2 order_facts: a copy, made when the order is placed, of what may change later and cannot be filled in afterwards: seller, kitchen, State, tax parts, share, veg marks, whether the number was proved.
--   Written by the database for every order, whichever door it came through. Only staff read it.
-- 3 Bills get their number when the food is delivered, one after the other without a gap, once the GSTIN is real.
-- 4 Deleting an account: whoever had ordered as a guest first could never delete it, and for the others the bills went too, with money still owed. Now the person goes and the bill stays without him.

-- 1 --------------------------------------------------------------------------------------------------------------------------------------------------------------------
create table launch_facts (
  name text primary key check (name in ('company_name', 'company_number', 'company_address', 'company_state', 'gstin', 'fssai', 'grievance_name', 'grievance_phone', 'grievance_email', 'contact_email', 'food_tax_pct', 'delivery_tax_pct', 'who_sells')),
  value text check (char_length(value) <= 300),
  real boolean not null default false,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (not real or coalesce(value, '') <> '')
);
insert into launch_facts (name) values ('company_name'), ('company_number'), ('company_address'), ('company_state'), ('gstin'), ('fssai'), ('grievance_name'), ('grievance_phone'), ('grievance_email'), ('contact_email'), ('food_tax_pct'), ('delivery_tax_pct'), ('who_sells');
alter table launch_facts enable row level security;
revoke all on launch_facts from public, anon, authenticated;
create function launch_facts_v1() returns jsonb   -- for the pages that must name us (Terms, Contact, the bill). Only what is real: a made-up name never reaches a customer
language sql stable security definer set search_path = public as $$ select coalesce(jsonb_object_agg(name, value), '{}'::jsonb) from launch_facts where real $$;
revoke all on function launch_facts_v1() from public;
grant execute on function launch_facts_v1() to anon, authenticated;
create function launch_facts_get_v1() returns jsonb   -- for the admin: all of them, and which are still missing
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('name', name, 'value', value, 'real', real) order by name) from launch_facts);
end $$;
create function launch_fact_set_v1(p_name text, p_value text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text := nullif(btrim(coalesce(p_value, '')), '');
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if v is not null and ((p_name = 'gstin' and v !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$') or (p_name = 'fssai' and v !~ '^[0-9]{14}$') or (p_name = 'grievance_phone' and v !~ '^[0-9+ ]{10,16}$')
      or (p_name in ('grievance_email', 'contact_email') and v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') or (p_name in ('food_tax_pct', 'delivery_tax_pct') and v !~ '^[0-9]{1,2}(\.[0-9])?$') or (p_name = 'company_state' and v !~ '^[0-9]{2}$')
      or (p_name = 'who_sells' and v not in ('kitchen', 'goserve'))) then
    return jsonb_build_object('ok', false, 'error', 'bad_value', 'message', 'Please check this value.');
  end if;
  update launch_facts set value = v, real = v is not null, updated_at = now(), updated_by = auth.uid() where name = p_name;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown', 'message', 'There is no such fact.'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function launch_facts_get_v1(), launch_fact_set_v1(text, text) from public, anon;
grant execute on function launch_facts_get_v1(), launch_fact_set_v1(text, text) to authenticated;
create trigger zz_admin_log after insert or update or delete on launch_facts for each row execute function admin_log_row('name');

-- What is needed to pay a kitchen. Only an admin; never in `kitchens`, which everybody reads.
create table kitchen_papers (
  kitchen_id uuid primary key references kitchens(id) on delete cascade,
  legal_name text, gstin text, pan text, state text, address text,
  bank_name text, bank_account text, bank_ifsc text,
  share_bp integer check (share_bp between 0 and 10000),   -- the kitchen's part of the food, in hundredths of a percent
  updated_at timestamptz not null default now()
);
alter table kitchen_papers enable row level security;
revoke all on kitchen_papers from public, anon, authenticated;
create trigger zz_admin_log after insert or update or delete on kitchen_papers for each row execute function admin_log_row('kitchen_id');

-- 2 --------------------------------------------------------------------------------------------------------------------------------------------------------------------
-- The State a postal code lies in, as the tax office numbers them. A few border codes of Uttar Pradesh and Uttarakhand share their first digits.
create function pin_state(p_pin text) returns text language sql immutable as $$
  select case when p_pin !~ '^[1-9][0-9]{5}$' then null else coalesce(
    (select s from (values ('160', '04'), ('194', '38'), ('246', '05'), ('248', '05'), ('249', '05'), ('263', '05'), ('396', '24'), ('403', '30'), ('605', '34'), ('682', '32'), ('737', '11'), ('744', '35'),
       ('790', '12'), ('791', '12'), ('792', '12'), ('793', '17'), ('794', '17'), ('795', '14'), ('796', '15'), ('797', '13'), ('798', '13'), ('799', '16'), ('814', '20'), ('815', '20'), ('816', '20'), ('822', '20'), ('825', '20'), ('826', '20'), ('827', '20'), ('828', '20'), ('829', '20')) a(p, s) where p = left(p_pin, 3)),
    (select s from (values ('11', '07'), ('12', '06'), ('13', '06'), ('14', '03'), ('15', '03'), ('16', '03'), ('17', '02'), ('18', '01'), ('19', '01'), ('20', '09'), ('21', '09'), ('22', '09'), ('23', '09'), ('24', '09'), ('25', '09'), ('26', '09'), ('27', '09'), ('28', '09'),
       ('30', '08'), ('31', '08'), ('32', '08'), ('33', '08'), ('34', '08'), ('36', '24'), ('37', '24'), ('38', '24'), ('39', '24'), ('40', '27'), ('41', '27'), ('42', '27'), ('43', '27'), ('44', '27'), ('45', '23'), ('46', '23'), ('47', '23'), ('48', '23'), ('49', '22'),
       ('50', '36'), ('51', '37'), ('52', '37'), ('53', '37'), ('56', '29'), ('57', '29'), ('58', '29'), ('59', '29'), ('60', '33'), ('61', '33'), ('62', '33'), ('63', '33'), ('64', '33'), ('67', '32'), ('68', '32'), ('69', '32'),
       ('70', '19'), ('71', '19'), ('72', '19'), ('73', '19'), ('74', '19'), ('75', '21'), ('76', '21'), ('77', '21'), ('78', '18'), ('80', '10'), ('81', '10'), ('82', '10'), ('83', '20'), ('84', '10'), ('85', '10')) b(p, s) where p = left(p_pin, 2))) end
$$;

create table order_facts (
  order_id uuid primary key references orders(id) on delete cascade,
  at timestamptz not null default now(),
  company jsonb not null,                        -- the launch facts that were real at that moment
  kitchen_name text, kitchen_address text, kitchen_fssai text, kitchen_gstin text, kitchen_state text,
  state text,                                    -- where the food goes: stays when the address goes
  parts jsonb not null,                          -- food and delivery apart: [{part, paid_paise, rate_pct, taxable_paise, tax_paise}], the tax is inside the price; no rate while none is real
  gift_paise integer not null default 0, gift_paid_by text not null default 'goserve',   -- who pays for what was taken off
  share_bp integer,                              -- the kitchen's part, as agreed on that day
  veg jsonb not null default '{}'::jsonb,        -- dish id -> veg, as it was marked when it was ordered
  phone_proved boolean not null default false
);
alter table order_facts enable row level security;
revoke all on order_facts from public, anon, authenticated;
grant select on order_facts to authenticated;
create policy order_facts_admin on order_facts for select to authenticated using ((select is_admin()));

create function tax_part(p_part text, p_paid integer, p_rate numeric) returns jsonb language sql immutable as $$
  select jsonb_build_object('part', p_part, 'paid_paise', p_paid, 'rate_pct', p_rate, 'taxable_paise', case when p_rate is not null then p_paid - round(p_paid * p_rate / (100 + p_rate)) end, 'tax_paise', case when p_rate is not null then round(p_paid * p_rate / (100 + p_rate)) end)
$$;
create function order_facts_keep() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  k kitchens; p kitchen_papers;
  v_c jsonb := launch_facts_v1();
  v_fee integer := coalesce((new.bill -> 'fees' ->> 'total_paise')::integer, 0);
  v_gift integer := coalesce((new.bill ->> 'early_friend_paise')::integer, 0) + coalesce((new.bill ->> 'discount_paise')::integer, 0);
  v_food integer := greatest(new.total_paise - v_fee, 0);   -- what was taken off was taken off the food
begin
  select * into k from kitchens where id = new.kitchen_id;
  select * into p from kitchen_papers where kitchen_id = new.kitchen_id;
  insert into order_facts (order_id, company, kitchen_name, kitchen_address, kitchen_fssai, kitchen_gstin, kitchen_state, state, parts, gift_paise, share_bp, veg, phone_proved)
  values (new.id, v_c, k.name, k.address, k.fssai, p.gstin, coalesce(p.state, pin_state(k.pin_codes[1])), pin_state(new.pin_code),
    jsonb_build_array(tax_part('food', v_food, (v_c ->> 'food_tax_pct')::numeric), tax_part('delivery', new.total_paise - v_food, (v_c ->> 'delivery_tax_pct')::numeric)),
    v_gift, p.share_bp,
    coalesce((select jsonb_object_agg(m.id, m.veg) from menu_items m where m.id::text in (select l ->> 'menu_item_id' from jsonb_array_elements(case when jsonb_typeof(new.items) = 'array' then new.items else '[]'::jsonb end) l where jsonb_typeof(l) = 'object')), '{}'::jsonb),
    exists (select 1 from auth.users u where u.id::text = new.session_id and u.phone_confirmed_at is not null and right(u.phone, 10) = right(new.customer_phone, 10)))
  on conflict (order_id) do nothing;
  return null;
exception when others then
  raise warning 'order_facts: % %', new.id, sqlerrm;   -- a fact that cannot be kept never stops an order
  return null;
end $$;
revoke all on function order_facts_keep() from public, anon, authenticated;
create trigger orders_facts_keep after insert on orders for each row execute function order_facts_keep();

-- 3 --------------------------------------------------------------------------------------------------------------------------------------------------------------------
create table bill_series (series text primary key, last integer not null default 0);
create table bill_numbers (
  order_id uuid primary key references orders(id) on delete cascade,
  number text not null unique check (char_length(number) <= 16),
  gstin text not null, at timestamptz not null default now()
);
alter table bill_series enable row level security; alter table bill_numbers enable row level security;
revoke all on bill_series, bill_numbers from public, anon, authenticated;
grant select on bill_numbers to authenticated;
create policy bill_numbers_mine on bill_numbers for select to authenticated using (exists (select 1 from orders o where o.id = order_id and o.session_id = (select auth.uid())::text) or (select is_admin()));
-- One after the other: the row of the series is locked until the order is saved, so no number is lost and none comes twice. The year of the tax office starts on 1 April.
create function bill_number_give() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_gstin text := (select value from launch_facts where name = 'gstin' and real); v_day date := (now() at time zone 'Asia/Kolkata')::date; v_y integer; v_series text; v_n integer;
begin
  if v_gstin is null or exists (select 1 from kitchens where id = new.kitchen_id and synthetic) or exists (select 1 from bill_numbers where order_id = new.id) then return null; end if;
  v_y := extract(year from v_day)::integer - case when extract(month from v_day) < 4 then 1 else 0 end;
  v_series := 'GS/' || right(v_y::text, 2) || right((v_y + 1)::text, 2) || '/';
  insert into bill_series (series, last) values (v_series, 1) on conflict (series) do update set last = bill_series.last + 1 returning last into v_n;
  insert into bill_numbers (order_id, number, gstin) values (new.id, v_series || lpad(v_n::text, 7, '0'), v_gstin);
  return null;
end $$;
revoke all on function bill_number_give() from public, anon, authenticated;
create trigger orders_bill_number after update of status on orders for each row when (new.status = 'delivered' and old.status is distinct from 'delivered') execute function bill_number_give();

-- 4 --------------------------------------------------------------------------------------------------------------------------------------------------------------------
-- Everything that says who the person was. The bill, the dishes, the stars, the money and the State stay; the id that is left names nobody once the login is gone.
create function account_forget(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_t text;
  v_phone text := coalesce((select phone from customers where user_id = p_user), (select phone from auth.users where id = p_user));   -- read before the login and the profile go
begin
  update orders set customer_name = null, customer_phone = null, address = '[deleted]', landmark = null, pin_code = null, drop_lat = null, drop_lng = null, instructions = null, money_due_note = null
   where session_id = p_user::text;
  delete from order_tracking where session_id = p_user::text or order_id in (select id from orders where session_id = p_user::text);
  delete from order_trace where order_id in (select id from orders where session_id = p_user::text);
  update order_ratings set comment = null where comment is not null and order_id in (select id from orders where session_id = p_user::text);
  update decision_log set session_id = 'gone' where session_id = p_user::text;
  foreach v_t in array array['feedback', 'push_subscriptions', 'push_outbox', 'push_devices', 'open_alerts', 'coupons', 'notice_wishes', 'notice_choices', 'consent_choices'] loop
    if to_regclass('public.' || v_t) is not null then execute format('delete from %I where session_id = $1', v_t) using p_user::text; end if;
  end loop;
  foreach v_t in array array['notices', 'notice_devices'] loop
    if to_regclass('public.' || v_t) is not null then execute format('delete from %I where person = $1', v_t) using p_user::text; end if;
  end loop;
  delete from session_links where member = p_user or session_id = p_user::text;
  perform delete_my_leftovers(p_user, v_phone);
  foreach v_t in array array['addresses', 'recent_places', 'profiles', 'customers', 'otp_grant_holds'] loop
    if to_regclass('public.' || v_t) is not null then execute format('delete from %I where user_id = $1', v_t) using p_user; end if;
  end loop;
  delete from auth.users where id = p_user;
end $$;
revoke all on function account_forget(uuid) from public, anon, authenticated;

create or replace function delete_my_account() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'invalid_request'; end if;
  if exists (select 1 from kitchen_staff where user_id = v_me) or exists (select 1 from riders where user_id = v_me) or exists (select 1 from admins where user_id = v_me) then
    return jsonb_build_object('ok', false, 'error', 'not_a_customer', 'message', 'Only a customer account can be deleted here.');
  end if;
  if exists (select 1 from orders where session_id = v_me::text and status not in ('delivered', 'cancelled')) then
    return jsonb_build_object('ok', false, 'error', 'order_active', 'message', 'Wait until your order is delivered, then delete the account.');
  end if;
  if exists (select 1 from refunds r join orders o on o.id = r.order_id where o.session_id = v_me::text and r.route = 'by_hand' and r.state in ('due', 'sending', 'sent')) then   -- we need his number to pay him back
    return jsonb_build_object('ok', false, 'error', 'money_back_open', 'message', 'Your money is still on its way back. Delete the account after it has come.');
  end if;
  perform account_forget(v_me);
  return jsonb_build_object('ok', true);
end $$;

-- The slower way (DELETE /me hides the account at once): the same forgetting, run every night. Nobody ran it before.
create or replace function purge_deleted_accounts_v2(p_days integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_n integer := 0;
begin
  for v_user in select user_id from profiles where deleted_at < now() - make_interval(days => p_days) loop
    perform account_forget(v_user);
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'purged', v_n);
end $$;
select cron.schedule('goserve-forget', '20 21 * * *', 'select public.purge_deleted_accounts_v2(1)');
