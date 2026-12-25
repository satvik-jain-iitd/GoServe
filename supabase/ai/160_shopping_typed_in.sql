-- Stage 9, web (CR-0191): what the kitchen buys, from which shop, what is in its store and what it bought. Typed in by the kitchen itself; the list for tomorrow (150) stands on it.
-- Undo: drop functions kitchen_item_save_v1, kitchen_item_remove_v1, kitchen_count_save_v1, kitchen_bought_v1, ai_shop; lay 150 again.

-- A shop by its name, however it is written; a new name is a new shop.
create or replace function ai_shop(p_kitchen uuid, p_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v uuid;
begin
  if length(v_name) not between 1 and 40 then return null; end if;
  select id into v from kitchen_vendors where kitchen_id = p_kitchen and lower(name) = lower(v_name) order by typed_at limit 1;
  if v is null and (select count(*) from kitchen_vendors where kitchen_id = p_kitchen) < 100 then insert into kitchen_vendors (kitchen_id, name, typed_by, typed_at) values (p_kitchen, v_name, auth.uid(), clock_timestamp()) returning id into v; end if;
  return v;
end $$;
revoke all on function ai_shop(uuid, text) from public, anon, authenticated;

-- One thing: new, or changed under the name it has. Two cooks at the same moment stand in line.
create or replace function kitchen_item_save_v1(p_kitchen uuid, p_item text, p_unit text, p_pack numeric, p_shop text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_item text := regexp_replace(trim(coalesce(p_item, '')), '\s+', ' ', 'g'); v_shop uuid;
begin
  if not coalesce(is_my_kitchen(p_kitchen), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed'); end if;
  if length(v_item) not between 1 and 40 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if ai_unit_kind(p_unit) is null or p_pack is null or p_pack = 'NaN' or p_pack <= 0 or p_pack > 10000 or (p_unit = 'pc' and p_pack <> trunc(p_pack)) then return jsonb_build_object('ok', false, 'error', 'pack'); end if;
  perform pg_advisory_xact_lock(hashtextextended('shopping:' || p_kitchen, 0));
  if not exists (select 1 from kitchen_items where kitchen_id = p_kitchen and lower(item) = lower(v_item)) and (select count(*) from kitchen_items where kitchen_id = p_kitchen) >= 200 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  v_shop := ai_shop(p_kitchen, p_shop);
  if v_shop is null then return jsonb_build_object('ok', false, 'error', 'shop'); end if;
  update kitchen_items set unit = p_unit, pack_amount = p_pack, usual_vendor_id = v_shop, typed_by = auth.uid(), typed_at = now() where kitchen_id = p_kitchen and lower(trim(item)) = lower(v_item);
  if not found then insert into kitchen_items (kitchen_id, item, unit, pack_amount, usual_vendor_id, typed_by, added_at) values (p_kitchen, v_item, p_unit, p_pack, v_shop, auth.uid(), clock_timestamp()); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function kitchen_item_save_v1(uuid, text, text, numeric, text) from public, anon; grant execute on function kitchen_item_save_v1(uuid, text, text, numeric, text) to authenticated;
-- What was counted and bought stays: it is what the list learns from when the thing comes back.
create or replace function kitchen_item_remove_v1(p_kitchen uuid, p_item text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_my_kitchen(p_kitchen), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed'); end if;
  delete from kitchen_items where kitchen_id = p_kitchen and lower(trim(item)) = lower(trim(p_item));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function kitchen_item_remove_v1(uuid, text) from public, anon; grant execute on function kitchen_item_remove_v1(uuid, text) to authenticated;

-- The whole count or nothing of it: [{"item", "amount", "unit"}]. The clock is the server's.
create or replace function kitchen_count_save_v1(p_kitchen uuid, p_rows jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; i kitchen_items; v numeric;
begin
  if not coalesce(is_my_kitchen(p_kitchen), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed'); end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 200 then return jsonb_build_object('ok', false, 'error', 'rows'); end if;
  perform pg_advisory_xact_lock(hashtextextended('shopping:' || p_kitchen, 0));
  for r in select * from jsonb_array_elements(p_rows) loop
    select * into i from kitchen_items where kitchen_id = p_kitchen and lower(trim(item)) = lower(trim(r ->> 'item'));
    continue when i.item is null;   -- taken off the list on the other phone meanwhile
    if jsonb_typeof(r -> 'amount') is distinct from 'number' or ai_unit_kind(r ->> 'unit') is distinct from ai_unit_kind(i.unit) then raise exception 'count' using errcode = '22023'; end if;
    v := (r ->> 'amount')::numeric;
    if v < 0 or v > 100000 or (i.unit = 'pc' and v <> trunc(v)) then raise exception 'count' using errcode = '22023'; end if;
    insert into kitchen_stock_counts (kitchen_id, item, amount, unit, counted_at, typed_by) values (p_kitchen, i.item, v, r ->> 'unit', now(), auth.uid());
  end loop;
  return jsonb_build_object('ok', true);
exception when sqlstate '22023' then return jsonb_build_object('ok', false, 'error', 'count');
end $$;
revoke all on function kitchen_count_save_v1(uuid, jsonb) from public, anon; grant execute on function kitchen_count_save_v1(uuid, jsonb) to authenticated;

-- Bought. The same tap sent twice (a slow network) is one purchase.
create or replace function kitchen_bought_v1(p_kitchen uuid, p_item text, p_amount numeric, p_unit text, p_paid_paise int, p_shop text) returns jsonb language plpgsql security definer set search_path = public as $$
declare i kitchen_items; v_shop uuid;
begin
  if not coalesce(is_my_kitchen(p_kitchen), false) then return jsonb_build_object('ok', false, 'error', 'not_allowed'); end if;
  perform pg_advisory_xact_lock(hashtextextended('shopping:' || p_kitchen, 0));
  select * into i from kitchen_items where kitchen_id = p_kitchen and lower(trim(item)) = lower(trim(p_item));
  if i.item is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  if ai_unit_kind(p_unit) is distinct from ai_unit_kind(i.unit) or p_amount is null or p_amount = 'NaN' or p_amount <= 0 or p_amount > 100000 or (p_unit = 'pc' and p_amount <> trunc(p_amount)) then return jsonb_build_object('ok', false, 'error', 'amount'); end if;
  if p_paid_paise is null or p_paid_paise not between 1 and 100000000 then return jsonb_build_object('ok', false, 'error', 'paid'); end if;
  v_shop := ai_shop(p_kitchen, p_shop);
  if v_shop is null then return jsonb_build_object('ok', false, 'error', 'shop'); end if;
  if not exists (select 1 from kitchen_purchases where kitchen_id = p_kitchen and vendor_id = v_shop and item = i.item and amount = p_amount and unit = p_unit and paid_paise = p_paid_paise and bought_at > now() - interval '2 minutes') then
    insert into kitchen_purchases (kitchen_id, vendor_id, item, amount, unit, paid_paise, bought_at, typed_by) values (p_kitchen, v_shop, i.item, p_amount, p_unit, p_paid_paise, now(), auth.uid());
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function kitchen_bought_v1(uuid, text, numeric, text, int, text) from public, anon; grant execute on function kitchen_bought_v1(uuid, text, numeric, text, int, text) to authenticated;
