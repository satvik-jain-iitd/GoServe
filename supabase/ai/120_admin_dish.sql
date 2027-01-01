-- Stage 9, web (CR-0144): the admin's menu with what a dish sells, keeps and is told, in one read; and the save of what it costs us and how it is cooked. Counts only: no name, no phone, no address.
-- Undo: drop function admin_menu_ai_v1, dish_ai_save_v1.
create or replace function admin_menu_ai_v1(p_kitchen uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_from timestamptz := now() - interval '84 days'; v_near timestamptz := now() - interval '28 days';   -- a price is judged on four weeks before and four after it
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  return (with
    no4 as (select user_id::text as who from (select distinct on (user_id) user_id, given from consent_lines where purpose = 'P4' order by user_id, at desc, id desc) c where not given),
    no6 as (select user_id::text as who from (select distinct on (user_id) user_id, given from consent_lines where purpose = 'P6' order by user_id, at desc, id desc) c where not given),
    o as (select o.id, o.items, o.created_at, o.session_id from orders o where o.kitchen_id = p_kitchen and o.created_at >= v_from and o.status <> 'cancelled' and not exists (select 1 from no4 where who = o.session_id)),
    lines as (select i ->> 'menu_item_id' as dish, (i ->> 'price_paise')::int as price, min(o.created_at) as at, sum((i ->> 'qty')::int) as n from o, jsonb_array_elements(o.items) i where i ->> 'menu_item_id' is not null group by 1, 2, date_trunc('hour', o.created_at)),
    rated as (select o.id, o.items, r.food_score as stars, coalesce(r.updated_at, r.created_at) as at, coalesce(w.reasons, '{}') as reasons, coalesce(w.dishes, '{}') as dishes from o join order_ratings r on r.order_id = o.id left join order_words w on w.order_id = o.id and w.about = 'food'
               where r.food_score is not null and coalesce(r.updated_at, r.created_at) >= v_near and not exists (select 1 from no6 where who = o.session_id)),
    each as (select distinct r.id, (i ->> 'menu_item_id')::uuid as dish, r.stars, r.at, r.reasons, r.dishes, jsonb_array_length(r.items) as many from rated r, jsonb_array_elements(r.items) i where i ->> 'menu_item_id' is not null)
    select jsonb_build_object('now', now(),
      'hours', (select jsonb_build_object('opens', k.opens_at, 'closes', k.closes_at) from kitchens k where k.id = p_kitchen),
      'lines', coalesce((select jsonb_agg(jsonb_build_object('dish', dish, 'price', price, 'at', at, 'n', n) order by at) from lines), '[]'),
      'costs', coalesce((select jsonb_agg(jsonb_build_object('dishId', c.dish_id, 'costPaise', c.cost_paise, 'fromDay', c.from_day, 'savedAt', c.saved_at)) from dish_costs c join menu_items m on m.id = c.dish_id where m.kitchen_id = p_kitchen), '[]'),
      'ratings', coalesce((select jsonb_agg(jsonb_build_object('orderId', r.id, 'kitchenId', p_kitchen, 'ratedAt', r.at, 'foodScore', r.stars, 'comment', null, 'dishIds', (select coalesce(jsonb_agg(distinct i ->> 'menu_item_id'), '[]') from jsonb_array_elements(r.items) i where i ->> 'menu_item_id' is not null))) from rated r), '[]'),
      -- Liked: 4 or 5 stars. Below that a dish is not liked when he pointed at it, or when he pointed at none.
      'likes', coalesce((select jsonb_object_agg(dish, jsonb_build_object('yes', yes, 'of', yes + no)) from (select dish, count(*) filter (where stars >= 4) as yes, count(*) filter (where stars < 4 and (cardinality(dishes) = 0 or dish = any (dishes))) as no from each group by 1) x where yes + no > 0), '{}'),
      'said', coalesce((select jsonb_agg(jsonb_build_object('dish', dish, 'reason', reason, 'n', n) order by n desc, reason) from (select e.dish, x as reason, count(*) as n from each e, unnest(e.reasons) x where e.stars < 4 and e.at >= now() - interval '7 days' and (e.dish = any (e.dishes) or (cardinality(e.dishes) = 0 and e.many = 1)) group by 1, 2) y), '[]'),
      'prices', coalesce((select jsonb_agg(jsonb_build_object('dish', s.thing_id, 'at', s.at, 'old', s.old_value, 'new', s.new_value) order by s.at) from state_changes s join menu_items m on m.id = s.thing_id where s.thing = 'dish' and s.field = 'price_paise' and m.kitchen_id = p_kitchen and s.at >= v_from and jsonb_typeof(s.old_value) = 'number'), '[]'),
      'off', coalesce((select jsonb_agg(jsonb_build_object('dish', s.thing_id, 'at', s.at, 'on', s.new_value) order by s.at) from state_changes s join menu_items m on m.id = s.thing_id where s.thing = 'dish' and s.field = 'available' and m.kitchen_id = p_kitchen and s.at >= v_from), '[]'),
      'cards', coalesce((select jsonb_agg(jsonb_build_object('dishId', c.menu_item_id, 'mode', c.mode, 'portionsPerBatch', c.portions_per_batch, 'smallestBatch', c.smallest_batch, 'cookMin', c.cook_min, 'holdMin', c.hold_min)) from dish_cook_cards c where c.kitchen_id = p_kitchen), '[]')));
end $$;
revoke all on function admin_menu_ai_v1(uuid) from public, anon; grant execute on function admin_menu_ai_v1(uuid) to authenticated;

-- What is null stays as it is. A cost counts from today; an old day keeps the cost it had.
create or replace function dish_ai_save_v1(p_dish uuid, p_cost_paise int default null, p_card jsonb default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_kitchen uuid; c record;
begin
  if not coalesce(is_admin(), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can change a dish.'); end if;
  select kitchen_id into v_kitchen from menu_items where id = p_dish;
  if v_kitchen is null then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'This dish is gone.'); end if;
  if p_cost_paise is not null and p_cost_paise not between 1 and 10000000 then return jsonb_build_object('ok', false, 'error', 'bad_cost', 'message', 'Type what it costs in rupees.'); end if;
  if p_card is not null then
    select * into c from jsonb_to_record(p_card) as x(mode text, full_pot int, small_pot int, cook_min int, hold_min int);
    if c.mode is null or c.mode not in ('batch', 'to_order') or (c.mode = 'batch' and not coalesce(c.full_pot between 1 and 999 and c.small_pot between 1 and c.full_pot and c.cook_min between 0 and 720 and c.hold_min between 1 and 1440, false)) then
      return jsonb_build_object('ok', false, 'error', 'bad_card', 'message', 'Fill in all four. The smallest pot cannot be larger than the full one.'); end if;
    insert into dish_cook_cards (menu_item_id, kitchen_id, mode, portions_per_batch, smallest_batch, cook_min, hold_min)
      values (p_dish, v_kitchen, c.mode, case when c.mode = 'batch' then c.full_pot end, case when c.mode = 'batch' then c.small_pot end, case when c.mode = 'batch' then c.cook_min end, case when c.mode = 'batch' then c.hold_min end)
      on conflict (menu_item_id) do update set mode = excluded.mode, portions_per_batch = excluded.portions_per_batch, smallest_batch = excluded.smallest_batch, cook_min = excluded.cook_min, hold_min = excluded.hold_min;
  end if;
  if p_cost_paise is not null and p_cost_paise is distinct from (select cost_paise from dish_costs where dish_id = p_dish and from_day <= india_day() order by from_day desc, saved_at desc, id desc limit 1) then
    insert into dish_costs (dish_id, cost_paise, from_day) values (p_dish, p_cost_paise, india_day()); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dish_ai_save_v1(uuid, int, jsonb) from public, anon; grant execute on function dish_ai_save_v1(uuid, int, jsonb) to authenticated;
