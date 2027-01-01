-- Stage 9, web (CR-0147): the photo of the packed food (12) and tomorrow's shopping (10). Both sleep: nothing of them shows until what stands below is true.
-- Undo: drop functions kitchen_pack_on_v1, pack_say_v1, my_pack_photo_v1, kitchen_buy_v1, ai_unit_kind, ai_pack_leaves; the trigger ai_pack_leaves on order_photos.

-- 1. The photo step wakes by itself when customers say Wrong or missing often: at least 5 orders and 1 of 20 in four weeks. What the admin set for a kitchen comes first.
create or replace function kitchen_pack_on_v1(p_kitchen uuid) returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_mode text; v_said int; v_all int;
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then return false; end if;
  select value ->> 'mode' into v_mode from params where session_id = 'global' and key = 'pack_photo_mode:' || p_kitchen order by version desc limit 1;
  if v_mode is not null then return v_mode <> 'off'; end if;
  select count(*) filter (where w.reasons @> array['missing']), count(*) into v_said, v_all from orders o left join order_words w on w.order_id = o.id and w.about = 'food' where o.kitchen_id = p_kitchen and o.status = 'delivered' and o.created_at > now() - interval '28 days';
  return v_said >= 5 and v_said * 20 >= v_all;
end $$;
revoke all on function kitchen_pack_on_v1(uuid) from public, anon; grant execute on function kitchen_pack_on_v1(uuid) to authenticated;
-- A photo, or a Skip (no path). Only for an order that still stands in the kitchen, and one line for each order: the last photo counts.
create or replace function pack_say_v1(p_order uuid, p_path text, p_width int, p_bytes int) returns jsonb language plpgsql security definer set search_path = public as $$
declare v orders;
begin
  select * into v from orders where id = p_order;
  if v.id is null or not coalesce(is_my_kitchen(v.kitchen_id), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed'); end if;
  if v.status not in ('preparing', 'ready') then return jsonb_build_object('ok', false, 'error', 'too_late'); end if;
  if p_path is not null and p_path !~ ('^pack/' || v.kitchen_id || '/[0-9]{4}-[0-9]{2}-[0-9]{2}/' || v.id || '-[0-9a-z-]{1,40}\.jpg$') then return jsonb_build_object('ok', false, 'error', 'bad_path'); end if;
  if p_path is null and exists (select 1 from order_photos where order_id = v.id) then return jsonb_build_object('ok', true); end if;
  delete from order_photos where order_id = v.id;
  insert into order_photos (order_id, kitchen_id, path, role, bag_count, width_px, bytes, skipped, version, taken_at) values (v.id, v.kitchen_id, p_path, 'kitchen', case when p_path is not null then 1 end, p_width, p_bytes, p_path is null, 'pack_photo_record@1', now());
  return jsonb_build_object('ok', true);
end $$;
revoke all on function pack_say_v1(uuid, text, int, int) from public, anon; grant execute on function pack_say_v1(uuid, text, int, int) to authenticated;
create or replace function my_pack_photo_v1(p_order uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('path', p.path, 'at', p.taken_at) from order_photos p join orders o on o.id = p.order_id where o.id = p_order and o.session_id = auth.uid()::text and p.path is not null and o.status in ('ready', 'out_for_delivery') limit 1 $$;
revoke all on function my_pack_photo_v1(uuid) from public, anon; grant execute on function my_pack_photo_v1(uuid) to authenticated;
-- The file goes when its line goes: with the order, with a newer photo. The function that tends the money takes it out of the store.
create or replace function ai_pack_leaves() returns trigger language plpgsql security definer set search_path = public as $$ begin if old.path is not null then insert into photo_leavings (name) values (old.path) on conflict do nothing; end if; return null; end $$;
revoke all on function ai_pack_leaves() from public, anon, authenticated;
drop trigger if exists ai_pack_leaves on order_photos;
create trigger ai_pack_leaves after delete on order_photos for each row execute function ai_pack_leaves();

-- 2. Everything tomorrow's shopping stands on. An empty list of things: the kitchen has not written down yet what it buys (160). A count or a purchase in another kind of unit than the thing has now is left out.
-- Grams and kilograms are one kind, litres and millilitres another, pieces the third. An amount of one kind says nothing about another.
create or replace function ai_unit_kind(p_unit text) returns text language sql immutable as $$ select case when p_unit in ('kg', 'g') then 'g' when p_unit in ('l', 'ml') then 'ml' when p_unit = 'pc' then 'pc' end $$;
revoke all on function ai_unit_kind(text) from public, anon; grant execute on function ai_unit_kind(text) to authenticated;
alter table kitchen_items add column if not exists added_at timestamptz not null default now();   -- the order in which the kitchen wrote its list; a change does not move a thing
create or replace function kitchen_buy_v1(p_kitchen uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_day date := india_day() + 1; v_from timestamptz := (v_day - 28)::timestamp at time zone 'Asia/Kolkata';
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then raise exception 'not_staff' using errcode = '42501'; end if;
  return (with o as (select o.items, to_char(o.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24') as slot from orders o where o.kitchen_id = p_kitchen and o.created_at >= v_from and o.status <> 'cancelled' and extract(isodow from o.created_at at time zone 'Asia/Kolkata') = extract(isodow from v_day)
                        and (o.session_id !~ '^[0-9a-f-]{36}$' or chose(o.session_id::uuid, 'P4'))),
    dish as (select o.slot, i ->> 'menu_item_id' as id, sum((i ->> 'qty')::int) as n from o, jsonb_array_elements(o.items) i group by 1, 2),
    since as (select min(at) as at from (select max(counted_at) as at from kitchen_stock_counts where kitchen_id = p_kitchen group by lower(trim(item))) c)
    select jsonb_build_object('now', now(), 'day', v_day,
      'orders', coalesce((select jsonb_object_agg(slot, n) from (select slot, count(*) as n from o group by 1) x), '{}'),
      'dishes', coalesce((select jsonb_object_agg(id, s) from (select id, jsonb_object_agg(slot, n) as s from dish group by 1) x), '{}'),
      'special', coalesce((select jsonb_agg(distinct s.day) from special_days s join kitchens k on k.id = p_kitchen and (k.city is null or lower(k.city) = lower(s.city)) where s.day between v_day - 28 and v_day), '[]'),
      'recipes', coalesce((select jsonb_agg(jsonb_build_object('dishId', menu_item_id, 'makesPortions', makes_portions, 'item', item, 'amount', amount, 'unit', unit)) from dish_recipe_lines where kitchen_id = p_kitchen), '[]'),
      'items', coalesce((select jsonb_agg(jsonb_build_object('item', i.item, 'unit', i.unit, 'pack', i.pack_amount, 'vendor', v.name) order by i.added_at, i.item) from kitchen_items i left join kitchen_vendors v on v.id = i.usual_vendor_id where i.kitchen_id = p_kitchen), '[]'),
      'shops', coalesce((select jsonb_agg(name order by typed_at, name) from kitchen_vendors where kitchen_id = p_kitchen), '[]'),
      'counts', coalesce((select jsonb_agg(jsonb_build_object('kitchenId', p_kitchen, 'item', c.item, 'amount', c.amount, 'unit', c.unit, 'countedAt', c.counted_at)) from kitchen_stock_counts c join kitchen_items i on i.kitchen_id = c.kitchen_id and lower(trim(i.item)) = lower(trim(c.item)) and ai_unit_kind(i.unit) = ai_unit_kind(c.unit) where c.kitchen_id = p_kitchen and c.counted_at > now() - interval '14 days'), '[]'),
      'buys', coalesce((select jsonb_agg(jsonb_build_object('kitchenId', p_kitchen, 'vendor', v.name, 'item', b.item, 'amount', b.amount, 'unit', b.unit, 'paidPaise', b.paid_paise, 'boughtAt', b.bought_at)) from kitchen_purchases b join kitchen_vendors v on v.id = b.vendor_id join kitchen_items i on i.kitchen_id = b.kitchen_id and lower(trim(i.item)) = lower(trim(b.item)) and ai_unit_kind(i.unit) = ai_unit_kind(b.unit) where b.kitchen_id = p_kitchen and b.bought_at > now() - interval '30 days'), '[]'),
      'sold', coalesce((select jsonb_agg(jsonb_build_object('dish', i ->> 'menu_item_id', 'at', s.created_at, 'n', (i ->> 'qty')::int)) from orders s, jsonb_array_elements(s.items) i where s.kitchen_id = p_kitchen and s.status <> 'cancelled' and s.created_at > (select at from since)), '[]')));
end $$;
revoke all on function kitchen_buy_v1(uuid) from public, anon; grant execute on function kitchen_buy_v1(uuid) to authenticated;
-- Nobody needs the photo of a meal after a month.
create or replace function ai_pack_prune() returns void language sql security definer set search_path = public as $$ delete from order_photos where taken_at < now() - interval '30 days' $$;
revoke all on function ai_pack_prune() from public, anon, authenticated;
select cron.schedule('goserve-ai-pack-prune', '55 20 * * *', 'select public.ai_pack_prune()');
