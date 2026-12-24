-- The order's end, in the customer's words (design review CR-0103, 0141, 0142, 0177, 0189; owner, 24 Dec 2026).
-- 1 order_words: the reasons, the few words, the dishes and the photos, food and rider apart; one row per order and question, the last answer counts.
-- 2 complaints: every low rating of the food that says why gets a number; a person reads it. No robot answers and no AI decides.
-- 3 A private place for the photos: only the customer and an admin can open them; they go with the account.
-- 4 consent_lines: Your data, the customer's two choices, as the native app keeps them (same table, same call).
-- 5 my_order_rating_v2: everything the end of an order shows, in one read.
-- Undo: drop functions my_order_rating_v2, my_ratings_v1, order_say_v1, my_choices_v1, consent_set_v1, chose; tables photo_leavings, complaints, order_words, consent_lines; the bucket order-photos.

-- 1 --
create table order_words (
  order_id uuid not null references orders(id) on delete cascade,
  about text not null check (about in ('food', 'rider', 'cancel')),   -- cancel: why did you cancel
  reasons text[] not null default '{}' check (cardinality(reasons) <= 6),
  words text check (char_length(words) between 1 and 500),
  dishes uuid[] not null default '{}' check (cardinality(dishes) <= 30),
  photos text[] not null default '{}' check (cardinality(photos) <= 3),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (order_id, about)
);
create index order_words_new on order_words (updated_at desc);

-- 2 --
create sequence complaint_no start 1001;
create table complaints (
  no integer primary key default nextval('complaint_no'),
  order_id uuid unique references orders(id) on delete set null,
  state text not null default 'open' check (state in ('open', 'money_back', 'closed')),
  created_at timestamptz not null default now(), closed_at timestamptz, closed_by uuid, note text check (char_length(note) <= 500)
);
create index complaints_open on complaints (created_at) where state = 'open';
alter table order_words enable row level security; alter table complaints enable row level security;
revoke all on order_words, complaints from public, anon, authenticated; revoke all on sequence complaint_no from public, anon, authenticated;

-- 3 --
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('order-photos', 'order-photos', false, 3145728, array['image/jpeg', 'image/webp', 'image/png']) on conflict (id) do nothing;
create function my_order_photo(p_name text) returns boolean   -- '<order>/<uuid>.jpg' of an order of the caller
language sql stable security definer set search_path = public as $$
  select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp|png)$'
     and exists (select 1 from orders where id = left(p_name, 36)::uuid and session_id = auth.uid()::text and status = 'delivered')
$$;
revoke all on function my_order_photo(text) from public, anon; grant execute on function my_order_photo(text) to authenticated;
create policy order_photos_put on storage.objects for insert to authenticated with check (
  bucket_id = 'order-photos' and my_order_photo(name) and (select count(*) from storage.objects o where o.bucket_id = 'order-photos' and o.name like left(objects.name, 37) || '%') < 6);
create policy order_photos_see on storage.objects for select to authenticated using (bucket_id = 'order-photos' and (is_admin() or my_order_photo(name)));
create policy order_photos_away on storage.objects for delete to authenticated using (bucket_id = 'order-photos' and my_order_photo(name));
-- The files themselves can only be removed through the storage door, not by the database. What an account leaves behind stands here until the function that tends the money (every 15 seconds when there is work) has removed it.
create table photo_leavings (name text primary key, at timestamptz not null default now());
alter table photo_leavings enable row level security; revoke all on photo_leavings from public, anon, authenticated;
grant select, delete on photo_leavings to service_role;
-- The same check as before, and the photos.
create or replace function money_tend_v1() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from photo_leavings)
     or exists (select 1 from refunds where state = 'sent' and provider_refund_id is not null and claimed_at < now() - interval '1 hour' and created_at > now() - interval '14 days')
     or exists (select 1 from refunds where route = 'gateway' and provider_payment_id is not null and ((state = 'due' and next_at <= now()) or (state = 'sending' and claimed_at < now() - interval '5 minutes')))
     or exists (select 1 from payments where status in ('created', 'failed') and provider_payment_id is null and created_at < now() - interval '2 minutes' and created_at > now() - interval '7 days'
                  and (asked_at is null or asked_at < now() - case when created_at > now() - interval '1 hour' then interval '2 minutes' when created_at > now() - interval '1 day' then interval '1 hour' else interval '12 hours' end)) then
    perform money_call();
    return true;
  end if;
  return false;
end $$;
create function order_photos_leave() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into photo_leavings (name) select unnest(old.photos) on conflict do nothing;
  return old;
end $$;
revoke all on function order_photos_leave() from public, anon, authenticated;
create trigger order_words_photos after delete on order_words for each row when (cardinality(old.photos) > 0) execute function order_photos_leave();

-- The one door for all of it. The lists of reasons are the approved drawings'.
create function order_say_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o orders; v_id uuid; v_about text := p->>'about'; v_score integer; v_list text[]; v_no integer;
  v_reasons text[] := array(select distinct jsonb_array_elements_text(case when jsonb_typeof(p->'reasons') = 'array' then p->'reasons' else '[]' end) order by 1);
  v_dishes uuid[]; v_photos text[] := array(select jsonb_array_elements_text(case when jsonb_typeof(p->'photos') = 'array' then p->'photos' else '[]' end));
  v_words text := nullif(btrim(p->>'words'), '');
begin
  begin
    v_id := (p->>'order')::uuid;
    v_dishes := array(select distinct jsonb_array_elements_text(case when jsonb_typeof(p->'dishes') = 'array' then p->'dishes' else '[]' end)::uuid);
  exception when others then return jsonb_build_object('ok', false, 'error', 'invalid_request'); end;
  select * into o from orders where id = v_id and session_id = auth.uid()::text for update;
  if auth.uid() is null or o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  if v_about in ('food', 'rider') then
    if o.status <> 'delivered' then return jsonb_build_object('ok', false, 'error', 'not_delivered'); end if;
    select case v_about when 'food' then food_score else rider_score end into v_score from order_ratings where order_id = o.id;
    if v_score is null then return jsonb_build_object('ok', false, 'error', 'no_stars', 'message', 'Tap the stars first.'); end if;
    v_list := case when v_about = 'food' and v_score = 5 then array['taste', 'hot', 'portion', 'packing', 'price', 'other']
      when v_about = 'food' and v_score >= 3 then array['taste', 'hotter', 'bigger', 'packing', 'price', 'other']
      when v_about = 'food' then array['bad_taste', 'not_fresh', 'cold', 'missing', 'spilled', 'other']
      when v_score = 5 then array['on_time', 'polite', 'careful', 'found_me', 'neat', 'other']
      when v_score >= 3 then array['faster', 'politer', 'more_careful', 'find_me', 'neater', 'other']
      else array['late', 'rude', 'careless', 'not_found', 'money', 'other'] end;
  elsif v_about = 'cancel' then
    if o.status <> 'cancelled' or o.cancelled_by is distinct from 'customer' then return jsonb_build_object('ok', false, 'error', 'not_cancelled'); end if;
    v_list := array['mistake', 'too_long', 'changed_mind', 'other'];
    if cardinality(v_reasons) <> 1 then return jsonb_build_object('ok', false, 'error', 'one_reason'); end if;
  else return jsonb_build_object('ok', false, 'error', 'invalid_request'); end if;
  if not v_reasons <@ v_list or char_length(v_words) > 500 or cardinality(v_photos) > 3 then return jsonb_build_object('ok', false, 'error', 'invalid_request'); end if;
  if v_about <> 'food' then v_dishes := '{}'; v_photos := '{}'; end if;
  if v_score > 2 then v_photos := '{}'; end if;
  if exists (select 1 from unnest(v_dishes) d where not exists (select 1 from jsonb_array_elements(o.items) i where i->>'menu_item_id' = d::text))
     or exists (select 1 from unnest(v_photos) f where f !~ ('^' || o.id || '/[0-9a-f-]{36}\.(jpg|webp|png)$') or not exists (select 1 from storage.objects s where s.bucket_id = 'order-photos' and s.name = f)) then
    return jsonb_build_object('ok', false, 'error', 'invalid_request');
  end if;
  insert into photo_leavings (name) select f from order_words w, unnest(w.photos) f where w.order_id = o.id and w.about = v_about and f <> all (v_photos) on conflict do nothing;
  delete from photo_leavings where name = any (v_photos);
  insert into order_words as w (order_id, about, reasons, words, dishes, photos) values (o.id, v_about, v_reasons, v_words, v_dishes, v_photos)
    on conflict (order_id, about) do update set reasons = excluded.reasons, words = excluded.words, dishes = excluded.dishes, photos = excluded.photos, updated_at = now();
  if v_about = 'food' and v_score <= 2 then
    insert into complaints (order_id) values (o.id) on conflict (order_id) do nothing;
    select no into v_no from complaints where order_id = o.id;
  end if;
  return jsonb_build_object('ok', true, 'complaint', v_no);
end $$;
revoke all on function order_say_v1(jsonb) from public, anon; grant execute on function order_say_v1(jsonb) to authenticated;

-- 4 --
create table if not exists consent_lines (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('customer', 'rider')),
  purpose text not null check (purpose in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6')),
  notice_version text not null, given boolean not null, at timestamptz not null default now()
);
create index if not exists consent_lines_user_at on consent_lines (user_id, at);
alter table consent_lines enable row level security; revoke all on consent_lines from public, anon, authenticated;
create or replace function consent_set_v1(p_purpose text, p_given boolean, p_notice_version text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_purpose is null or p_purpose not in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6') then return jsonb_build_object('ok', false, 'error', 'bad_purpose'); end if;
  if nullif(btrim(p_notice_version), '') is null then return jsonb_build_object('ok', false, 'error', 'bad_notice'); end if;
  if p_given is null then return jsonb_build_object('ok', false, 'error', 'bad_given'); end if;
  insert into consent_lines (user_id, role, purpose, notice_version, given)
  values (auth.uid(), case when exists (select 1 from riders where user_id = auth.uid()) then 'rider' else 'customer' end, p_purpose, p_notice_version, p_given);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function consent_set_v1(text, boolean, text) from public, anon; grant execute on function consent_set_v1(text, boolean, text) to authenticated;
-- Did this person say yes? Without a line the drawn default counts: on. Every reader of orders for learning, and of stars for a kitchen, asks here.
create function chose(p_user uuid, p_purpose text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select given from consent_lines where user_id = p_user and purpose = p_purpose order by at desc, id desc limit 1), true)
$$;
revoke all on function chose(uuid, text) from public, anon, authenticated;
create function my_choices_v1() returns jsonb language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else jsonb_build_object('learn', chose(auth.uid(), 'P4'), 'stars', chose(auth.uid(), 'P6')) end
$$;
revoke all on function my_choices_v1() from public, anon; grant execute on function my_choices_v1() to authenticated;

-- 5 --
create function my_order_rating_v2(p_order uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('food', r.food_score, 'rider', r.rider_score, 'has_rider', o.rider_id is not null,
    'rider_name', (select split_part(nullif(btrim(r2.name), ''), ' ', 1) from riders r2 where r2.user_id = o.rider_id),   -- his first name only; his number is not given once the food is there
    'said', coalesce((select jsonb_object_agg(w.about, jsonb_build_object('reasons', w.reasons, 'words', w.words, 'dishes', w.dishes, 'photos', w.photos)) from order_words w where w.order_id = o.id), '{}'::jsonb),
    'complaint', (select no from complaints c where c.order_id = o.id),
    'back', (select jsonb_build_object('paise', f.amount_paise, 'done', f.state in ('sent', 'done'), 'to_upi', f.route = 'by_hand') from refunds f where f.order_id = o.id order by f.id desc limit 1))
  from orders o left join order_ratings r on r.order_id = o.id
  where o.id = p_order and auth.uid() is not null and o.session_id = auth.uid()::text
$$;
revoke all on function my_order_rating_v2(uuid) from public, anon; grant execute on function my_order_rating_v2(uuid) to authenticated;
-- History shows the stars of the past orders; one read for the list.
create function my_ratings_v1() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(o.id, jsonb_build_object('food', r.food_score, 'rider', r.rider_score, 'has_rider', o.rider_id is not null)), '{}'::jsonb)
  from (select id, rider_id from orders where session_id = auth.uid()::text and status = 'delivered' order by created_at desc limit 100) o left join order_ratings r on r.order_id = o.id
$$;
revoke all on function my_ratings_v1() from public, anon; grant execute on function my_ratings_v1() to authenticated;

-- 6 --
-- An account that goes takes its words and photos with it.
create or replace function account_forget(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_t text;
  v_phone text := coalesce((select phone from customers where user_id = p_user), (select phone from auth.users where id = p_user));   -- read before the login and the profile go
begin
  update orders set customer_name = null, customer_phone = null, address = '[deleted]', landmark = null, pin_code = null, drop_lat = null, drop_lng = null, instructions = null, money_due_note = null
   where session_id = p_user::text;
  delete from order_tracking where session_id = p_user::text or order_id in (select id from orders where session_id = p_user::text);
  delete from order_trace where order_id in (select id from orders where session_id = p_user::text);
  delete from order_words where order_id in (select id from orders where session_id = p_user::text);   -- the words, the reasons and the photos go; the stars and the complaint's number stay
  insert into photo_leavings (name) select name from storage.objects where bucket_id = 'order-photos' and left(name, 36) in (select id::text from orders where session_id = p_user::text) on conflict do nothing;   -- also a photo that was put there and never sent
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
