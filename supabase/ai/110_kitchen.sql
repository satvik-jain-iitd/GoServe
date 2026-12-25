-- Stage 9, web: what the kitchen's Today needs for the forecast (1), the cook plan (5) and the count of leftovers (6), in one read. Counts only: no name, no address, no order.
-- Undo: drop function kitchen_ai_v1, kitchen_left_save_v1.
create or replace function kitchen_ai_v1(p_kitchen uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_day date := india_day(); v_from timestamptz := (v_day - 28)::timestamp at time zone 'Asia/Kolkata'; v_today timestamptz := v_day::timestamp at time zone 'Asia/Kolkata';
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then raise exception 'not_staff' using errcode = '42501'; end if;
  return (with o as (select o.id, o.items, to_char(o.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24') as slot from orders o
                      where o.kitchen_id = p_kitchen and o.created_at >= v_from and o.created_at < v_today and extract(isodow from o.created_at at time zone 'Asia/Kolkata') = extract(isodow from v_day)   -- only the same weekdays are looked at
                        and (o.session_id !~ '^[0-9a-f-]{36}$' or chose(o.session_id::uuid, 'P4'))),
    dish as (select o.slot, i ->> 'menu_item_id' as id, sum((i ->> 'qty')::int) as n from o, jsonb_array_elements(o.items) i group by 1, 2),
    sold as (select i ->> 'menu_item_id' as id, sum((i ->> 'qty')::int) as n from orders t, jsonb_array_elements(t.items) i where t.kitchen_id = p_kitchen and t.created_at >= v_today and t.status not in ('placed', 'cancelled') group by 1),
    last as (select distinct on (c.day, c.dish_id) c.* from dish_day_counts c where c.kitchen_id = p_kitchen and c.day >= v_day - 1 order by c.day, c.dish_id, c.saved_at desc, c.id desc)
    select jsonb_build_object('day', v_day,
      'orders', coalesce((select jsonb_object_agg(slot, n) from (select slot, count(*) as n from o group by 1) x), '{}'),
      'dishes', coalesce((select jsonb_object_agg(id, s) from (select id, jsonb_object_agg(slot, n) as s from dish group by 1) x), '{}'),
      'special', coalesce((select jsonb_agg(jsonb_build_object('day', s.day, 'kind', s.kind)) from special_days s join kitchens k on k.id = p_kitchen and (k.city is null or lower(k.city) = lower(s.city)) where s.day between v_day - 28 and v_day), '[]'),
      'cards', coalesce((select jsonb_agg(jsonb_build_object('dishId', c.menu_item_id, 'dishName', m.name, 'mode', c.mode, 'portionsPerBatch', c.portions_per_batch, 'smallestBatch', c.smallest_batch, 'cookMin', c.cook_min, 'holdMin', c.hold_min)) from dish_cook_cards c join menu_items m on m.id = c.menu_item_id where c.kitchen_id = p_kitchen), '[]'),
      'pots', (select batches_at_once from kitchen_cook_limits where kitchen_id = p_kitchen),
      'sold', coalesce((select jsonb_object_agg(id, n) from sold), '{}'),
      'kept', coalesce((select jsonb_object_agg(dish_id, left_over) from last where day = v_day - 1 and went = 'kept' and left_over > 0), '{}'),
      'counts', coalesce((select jsonb_agg(jsonb_build_object('dish', dish_id, 'cooked', cooked, 'left', left_over, 'went', went, 'at', saved_at)) from last where day = v_day), '[]')));
end $$;
revoke all on function kitchen_ai_v1(uuid) from public, anon; grant execute on function kitchen_ai_v1(uuid) to authenticated;

-- One count of the evening, all dishes together or none. A correction is one more line for each dish; the last one counts.
create or replace function kitchen_left_save_v1(p_kitchen uuid, p_lines jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_day date := india_day(); v_kept jsonb;
begin
  if not coalesce(is_admin() or is_my_kitchen(p_kitchen), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'You cannot change this kitchen.'); end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 100 then return jsonb_build_object('ok', false, 'error', 'invalid_request'); end if;
  select coalesce(jsonb_object_agg(x.dish_id, x.left_over), '{}') into v_kept from (select distinct on (dish_id) dish_id, left_over, went from dish_day_counts where kitchen_id = p_kitchen and day = v_day - 1 order by dish_id, saved_at desc, id desc) x where x.went = 'kept';
  if exists (select 1 from jsonb_to_recordset(p_lines) as l(dish uuid, cooked int, "left" int, went text)
              where l.dish is null or l.cooked is null or l."left" is null or l.cooked < 0 or l."left" < 0 or l.cooked > 999 or l."left" > l.cooked + coalesce((v_kept ->> l.dish::text)::int, 0)
                 or (l."left" > 0 and coalesce(l.went, '') not in ('thrown', 'staff_meal', 'given_away', 'kept')) or not exists (select 1 from menu_items m where m.id = l.dish and m.kitchen_id = p_kitchen)) then
    return jsonb_build_object('ok', false, 'error', 'invalid_count', 'message', 'Left cannot be more than cooked.'); end if;
  insert into dish_day_counts (kitchen_id, day, dish_id, dish_name, cooked, left_over, went, by_user)
    select p_kitchen, v_day, l.dish, m.name, l.cooked, l."left", case when l."left" > 0 then l.went end, auth.uid() from jsonb_to_recordset(p_lines) as l(dish uuid, cooked int, "left" int, went text) join menu_items m on m.id = l.dish;
  return jsonb_build_object('ok', true, 'at', now());
end $$;
revoke all on function kitchen_left_save_v1(uuid, jsonb) from public, anon; grant execute on function kitchen_left_save_v1(uuid, jsonb) to authenticated;
