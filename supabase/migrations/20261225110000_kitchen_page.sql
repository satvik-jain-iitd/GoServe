-- Design review CR-0051, 0053, 0074, 0133, 0137, 0157, 0187 (owner, 24 Dec 2026): what stands beside the dishes.
-- 1) app_photos: two lists of the admin, "welcome" and "banner", 1 to 6 photos each. A photo is named by its object: "app:tadka" (one that ships inside every app) or
--    "list/<uuid>.webp" in the bucket app-photos. The app builds the address, so no other host can ever be named. kitchen_id is empty for the common set; a kitchen's own set comes later.
-- 2) kitchen_day_photos: one photo per kitchen and day, taken by the cook, shown only after the admin's yes. A new one the same day takes the old one's place and waits again.
-- 3) kitchens.fssai and kitchens.allergens: the licence and what the kitchen cooks with. Public: they stand on the menu and on every receipt.
-- 4) kitchen_top_dish: the dish most orders held in the last 30 days, counted once an hour, never while a customer waits. The thali is left out: it stands on top of the menu by itself.
-- Reading: welcome_photos_v1() before anybody has signed in, kitchen_page_v1(kitchen) with the menu. Nobody reads or writes the tables directly.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('app-photos', 'app-photos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('day-photos', 'day-photos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];
-- add only: a photo is never overwritten, so what the admin said yes to is what customers see
create policy app_photos_insert on storage.objects for insert to authenticated with check (bucket_id = 'app-photos' and is_admin() and name ~ '^list/[0-9a-f-]{36}\.(png|jpg|webp)$');
create policy day_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'day-photos' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$' and (is_admin() or is_my_kitchen(split_part(name, '/', 1)::uuid)));

create table app_photos (
  id uuid primary key default gen_random_uuid(),
  list text not null check (list in ('welcome', 'banner')),
  kitchen_id uuid references kitchens(id) on delete cascade,
  pos integer not null,
  object text not null check (object ~ '^(app:(tadka|roti|dal|tray)|list/[0-9a-f-]{36}\.(png|jpg|webp))$'),
  line text not null default '' check (char_length(line) <= 40),
  under text not null default '' check (char_length(under) <= 44),
  by_user uuid default auth.uid(),
  changed_at timestamptz not null default now(),
  constraint app_photos_place unique nulls not distinct (list, kitchen_id, pos) deferrable initially deferred
);
create table app_photos_log (id bigint generated always as identity primary key, list text not null, what text not null, object text, by_label text, at timestamptz not null default now());
create table kitchen_day_photos (
  kitchen_id uuid not null references kitchens(id) on delete cascade,
  day date not null,
  object text not null,
  state text not null default 'waiting' check (state in ('waiting', 'used', 'refused')),
  taken_by uuid default auth.uid(),
  taken_at timestamptz not null default now(),
  answered_by uuid,
  answered_at timestamptz,
  primary key (kitchen_id, day)
);
create table kitchen_top_dish (kitchen_id uuid primary key references kitchens(id) on delete cascade, dish_id uuid not null, orders integer not null, at timestamptz not null default now());
alter table app_photos enable row level security;
alter table app_photos_log enable row level security;
alter table kitchen_day_photos enable row level security;
alter table kitchen_top_dish enable row level security;
revoke all on app_photos, app_photos_log, kitchen_day_photos, kitchen_top_dish from public, anon, authenticated;

alter table kitchens add column fssai text check (fssai is null or fssai ~ '^[0-9]{14}$');
alter table kitchens add column allergens text[] not null default '{}'
  check (allergens <@ array['milk', 'wheat', 'peanuts', 'nuts', 'mustard', 'sesame', 'soy', 'egg', 'fish', 'shellfish', 'sulphites']::text[]);

-- the four that ship with the app, with the words of CR-0051
insert into app_photos (list, pos, object, line, under) values
  ('welcome', 1, 'app:tadka', 'Tadka, the moment you order', 'Cooked fresh in a kitchen near you'),
  ('welcome', 2, 'app:roti', 'Rotis, puffed on the flame', 'Made when you order, not before'),
  ('welcome', 3, 'app:dal', 'Dal, poured hot', 'Packed while it is still steaming'),
  ('welcome', 4, 'app:tray', 'Packed, and on its way', 'Hot at your door in about 20 minutes'),
  ('banner', 1, 'app:tadka', '', ''), ('banner', 2, 'app:roti', '', ''), ('banner', 3, 'app:dal', '', ''), ('banner', 4, 'app:tray', '', '');

create function india_day(p_at timestamptz default now()) returns date language sql stable set search_path = public as $$ select (p_at at time zone 'Asia/Kolkata')::date $$;

-- a kitchen's own set takes the place of the common one, once there is such a set
create function app_photo_list(p_list text, p_kitchen uuid default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('object', object, 'line', line, 'under', under) order by pos), '[]'::jsonb)
  from app_photos where list = p_list and kitchen_id is not distinct from
    (select kitchen_id from app_photos where list = p_list and kitchen_id = p_kitchen limit 1)
$$;
create function welcome_photos_v1() returns jsonb language sql stable security definer set search_path = public as $$ select app_photo_list('welcome') $$;

create function kitchen_page_v1(p_kitchen uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'today_photo', (select object from kitchen_day_photos d where d.kitchen_id = k.id and d.day = india_day() and d.state = 'used'),
    'banner', app_photo_list('banner', k.id),
    'top_dish', (select t.dish_id from kitchen_top_dish t join menu_items m on m.id = t.dish_id and m.kitchen_id = k.id where t.kitchen_id = k.id),
    'food', jsonb_build_object('name', k.name, 'address', coalesce(k.address, ''), 'fssai', k.fssai, 'allergens', to_jsonb(k.allergens)))
  from kitchens k where k.id = p_kitchen
$$;

-- Most ordered: the dish that stood in the most delivered orders of the last 30 days. Under 10 orders nothing is said: a word like that must be true.
create function top_dishes_refresh_v1() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with counted as (
    select o.kitchen_id, m.id as dish_id, count(distinct o.id)::int as orders
    from orders o
    cross join lateral jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) i
    join menu_items m on m.id::text = i ->> 'menu_item_id' and m.kitchen_id = o.kitchen_id
    where o.status = 'delivered' and o.created_at > now() - interval '30 days' and coalesce(m.category, '') !~* 'thali'
    group by 1, 2
  ), best as (select distinct on (kitchen_id) * from counted where orders >= 10 order by kitchen_id, orders desc, dish_id),
  gone as (delete from kitchen_top_dish t where not exists (select 1 from best b where b.kitchen_id = t.kitchen_id))
  insert into kitchen_top_dish (kitchen_id, dish_id, orders, at) select kitchen_id, dish_id, orders, now() from best
  on conflict (kitchen_id) do update set dish_id = excluded.dish_id, orders = excluded.orders, at = excluded.at;
  get diagnostics n = row_count;
  return n;
end $$;
select cron.schedule('goserve-top-dishes', '7 * * * *', 'select public.top_dishes_refresh_v1()');

-- ADMIN: the two lists. Every change locks the list first, so two admins at once can neither empty it nor give two photos one place.
create function app_photos_get_v1(p_list text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'object', object, 'line', line, 'under', under) order by pos), '[]'::jsonb) from app_photos where list = p_list and kitchen_id is null);
end $$;
create function app_photos_change_v1(p_list text, p_what text, p_id uuid default null, p_object text default null, p_line text default null, p_under text default null) returns jsonb
language plpgsql security definer set search_path = public, storage as $$
declare v_n integer; v_pos integer; v_other uuid; v_row app_photos;
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_list is null or p_list not in ('welcome', 'banner') or p_what is null or p_what not in ('add', 'words', 'photo', 'earlier', 'later', 'remove') then
    return jsonb_build_object('ok', false, 'error', 'invalid', 'message', 'This change does not exist.');
  end if;
  perform pg_advisory_xact_lock(hashtext('app_photos:' || p_list));
  select count(*) into v_n from app_photos where list = p_list and kitchen_id is null;
  if p_what in ('add', 'photo') and (p_object is null or not (p_object ~ '^app:(tadka|roti|dal|tray)$'
     or (p_object ~ '^list/[0-9a-f-]{36}\.(png|jpg|webp)$' and exists (select 1 from storage.objects where bucket_id = 'app-photos' and name = p_object)))) then
    return jsonb_build_object('ok', false, 'error', 'invalid_object', 'message', 'That photo did not arrive. Choose it again.');
  end if;
  if char_length(coalesce(p_line, '')) > 40 or char_length(coalesce(p_under, '')) > 44 then
    return jsonb_build_object('ok', false, 'error', 'too_long', 'message', 'These words are too long for the photo.');
  end if;
  if p_what = 'add' then
    if v_n >= 6 then return jsonb_build_object('ok', false, 'error', 'full', 'message', 'Six photos are the most. Remove one first.'); end if;
    insert into app_photos (list, pos, object, line, under)
      values (p_list, (select coalesce(max(pos), 0) + 1 from app_photos where list = p_list and kitchen_id is null), p_object, btrim(coalesce(p_line, '')), btrim(coalesce(p_under, '')));
  else
    select * into v_row from app_photos where id = p_id and list = p_list and kitchen_id is null;
    if not found then return jsonb_build_object('ok', false, 'error', 'gone', 'message', 'This photo is not in the list any more.'); end if;
    if p_what = 'words' then
      update app_photos set line = btrim(coalesce(p_line, line)), under = btrim(coalesce(p_under, under)), by_user = auth.uid(), changed_at = now() where id = p_id;
    elsif p_what = 'photo' then
      update app_photos set object = p_object, by_user = auth.uid(), changed_at = now() where id = p_id;
    elsif p_what = 'remove' then
      if v_n <= 1 then return jsonb_build_object('ok', false, 'error', 'last_photo', 'message', 'One photo must stay.'); end if;
      delete from app_photos where id = p_id;
    else
      if p_what = 'earlier' then select id, pos into v_other, v_pos from app_photos where list = p_list and kitchen_id is null and pos < v_row.pos order by pos desc limit 1;
      else select id, pos into v_other, v_pos from app_photos where list = p_list and kitchen_id is null and pos > v_row.pos order by pos limit 1; end if;
      if v_other is not null then
        update app_photos set pos = v_row.pos where id = v_other;
        update app_photos set pos = v_pos, by_user = auth.uid(), changed_at = now() where id = p_id;
      end if;
    end if;
  end if;
  insert into app_photos_log (list, what, object, by_label) values (p_list, p_what, coalesce(p_object, v_row.object), auth.jwt() ->> 'email');
  return jsonb_build_object('ok', true, 'photos', app_photos_get_v1(p_list));
end $$;

-- KITCHEN: today's photo. The day is India's day at the moment it is saved, never the phone's.
create function kitchen_photo_add_v1(p_kitchen uuid, p_object text) returns jsonb
language plpgsql security definer set search_path = public, storage as $$
begin
  if not (is_admin() or is_my_kitchen(p_kitchen)) then raise exception 'not_staff' using errcode = '42501'; end if;
  if p_object is null or p_object !~ ('^' || p_kitchen || '/[0-9a-f-]{36}\.(png|jpg|webp)$') or not exists (select 1 from storage.objects where bucket_id = 'day-photos' and name = p_object) then
    return jsonb_build_object('ok', false, 'error', 'invalid_object', 'message', 'The photo did not arrive. Take it again.');
  end if;
  insert into kitchen_day_photos (kitchen_id, day, object) values (p_kitchen, india_day(), p_object)
  on conflict (kitchen_id, day) do update set object = excluded.object, state = 'waiting', taken_by = auth.uid(), taken_at = now(), answered_by = null, answered_at = null
    where kitchen_day_photos.object <> excluded.object;   -- the same photo sent twice after a lost answer changes nothing
  return jsonb_build_object('ok', true, 'state', (select state from kitchen_day_photos where kitchen_id = p_kitchen and day = india_day()));
end $$;
create function kitchen_photo_today_v1(p_kitchen uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_admin() or is_my_kitchen(p_kitchen)) then raise exception 'not_staff' using errcode = '42501'; end if;
  return (select jsonb_build_object('object', object, 'state', state, 'taken_at', taken_at) from kitchen_day_photos where kitchen_id = p_kitchen and day = india_day());
end $$;
-- ADMIN: Use it today, or Not this one. The answer names the photo it was given for: a photo the cook changed in the meantime is not waved through.
create function kitchen_photo_answer_v1(p_kitchen uuid, p_object text, p_use boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_use is null then return jsonb_build_object('ok', false, 'error', 'invalid', 'message', 'Say yes or no.'); end if;
  update kitchen_day_photos set state = case when p_use then 'used' else 'refused' end, answered_by = auth.uid(), answered_at = now()
    where kitchen_id = p_kitchen and day = india_day() and object = p_object;
  if not found then return jsonb_build_object('ok', false, 'error', 'gone', 'message', 'The kitchen has sent another photo. Look again.'); end if;
  return jsonb_build_object('ok', true);
end $$;
create function kitchen_photos_waiting_v1() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('kitchen_id', d.kitchen_id, 'kitchen', k.name, 'object', d.object, 'taken_at', d.taken_at) order by d.taken_at), '[]'::jsonb)
          from kitchen_day_photos d join kitchens k on k.id = d.kitchen_id where d.day = india_day() and d.state = 'waiting');
end $$;

revoke all on function india_day(timestamptz), app_photo_list(text, uuid), welcome_photos_v1(), kitchen_page_v1(uuid), top_dishes_refresh_v1(), app_photos_get_v1(text),
  app_photos_change_v1(text, text, uuid, text, text, text), kitchen_photo_add_v1(uuid, text), kitchen_photo_today_v1(uuid), kitchen_photo_answer_v1(uuid, text, boolean), kitchen_photos_waiting_v1() from public, anon, authenticated;
grant execute on function welcome_photos_v1(), kitchen_page_v1(uuid) to anon, authenticated, service_role;
grant execute on function app_photos_get_v1(text), app_photos_change_v1(text, text, uuid, text, text, text), kitchen_photo_add_v1(uuid, text), kitchen_photo_today_v1(uuid), kitchen_photo_answer_v1(uuid, text, boolean), kitchen_photos_waiting_v1() to authenticated;
grant execute on function top_dishes_refresh_v1() to service_role;
