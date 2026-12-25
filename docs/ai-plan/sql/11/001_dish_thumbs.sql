-- Story 11-S10 (epic 11): a thumbs up or down for each dish of a delivered order.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Epic F6 decides how long rows stay.
-- What it keeps: one line per dish of an order. Order id, dish id, kitchen id,
-- liked (true or false), a problem tag that may be empty, and the time.
-- There is no customer id column. No name, phone or address is copied.
-- Who writes: the customer of the order, only through rate_my_dish_v1. Once per dish.
-- Nobody can change or delete a line (no update or delete grant, no policy for it).
-- Who reads: admins read every line. Kitchen staff read the lines of their own kitchen.
-- A customer reads nothing here.
-- The tag codes are the food list of packages/brain/src/ratingTags.ts (rating_tags@1).
-- Web refs (origin/main d7bd1305):
--   pattern, supabase/migrations/20261207130000_rate_my_order.sql:6-15 (auth.uid() as the session).
--   pattern, supabase/migrations/20261028020000_order_ratings.sql:14-43 (rate_order_v2, its errors).
--   orders id, kitchen_id, session_id, status, items: app/supabase/migrations/0001_schema.sql:20-26.
--   items lines carry menu_item_id: app/supabase/migrations/0013_city_model.sql:163.
--   kitchen_staff (kitchen_id, user_id): app/supabase/migrations/0011_kitchen_staff.sql:4-9.
--   is_admin(): supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create table if not exists dish_thumbs (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders (id) on delete cascade,
  dish_id uuid not null,   -- the menu_item_id of a line in orders.items
  kitchen_id uuid not null,
  liked boolean not null,
  tag text check (tag is null or tag in ('missing_item', 'wrong_item', 'spilled', 'cold', 'taste', 'small_portion', 'other')),
  at timestamptz not null default now(),
  unique (order_id, dish_id)
);
create index if not exists dish_thumbs_kitchen_at on dish_thumbs (kitchen_id, at);
create index if not exists dish_thumbs_dish on dish_thumbs (dish_id);

-- Security: closed to all, then reads only through the two policies below.
alter table dish_thumbs enable row level security;
revoke all on dish_thumbs from public, anon, authenticated;
grant select on dish_thumbs to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'dish_thumbs' and policyname = 'thumbs_admin_read') then
    create policy thumbs_admin_read on dish_thumbs for select to authenticated using (is_admin());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'dish_thumbs' and policyname = 'thumbs_staff_read') then
    create policy thumbs_staff_read on dish_thumbs for select to authenticated
      using (exists (select 1 from kitchen_staff s where s.user_id = auth.uid() and s.kitchen_id = dish_thumbs.kitchen_id));
  end if;
end $$;

-- The only way in. The caller comes from auth.uid(), never from the request.
-- Answers, not exceptions: { ok: true } or { ok: false, error, message }.
create or replace function rate_my_dish_v1(p_order uuid, p_dish uuid, p_liked boolean, p_tag text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_tag text := nullif(trim(p_tag), '');
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  select * into o from orders where id = p_order and session_id = auth.uid()::text;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  if o.status <> 'delivered' then
    return jsonb_build_object('ok', false, 'error', 'not_delivered', 'message', 'You can rate a dish once the order is delivered.');
  end if;
  if p_dish is null or not exists (
    select 1 from jsonb_array_elements(o.items) l where l->>'menu_item_id' = p_dish::text
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_on_order', 'message', 'This dish was not on the order.');
  end if;
  if p_liked is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_thumb', 'message', 'Pick thumbs up or down.');
  end if;
  if v_tag is not null and v_tag not in ('missing_item', 'wrong_item', 'spilled', 'cold', 'taste', 'small_portion', 'other') then
    return jsonb_build_object('ok', false, 'error', 'invalid_tag', 'message', 'Pick a problem from the list.');
  end if;
  insert into dish_thumbs (order_id, dish_id, kitchen_id, liked, tag)
  values (o.id, p_dish, o.kitchen_id, p_liked, v_tag)
  on conflict (order_id, dish_id) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_rated', 'message', 'You already rated this dish.');
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function rate_my_dish_v1(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function rate_my_dish_v1(uuid, uuid, boolean, text) to authenticated;

-- undo:
-- drop function if exists rate_my_dish_v1(uuid, uuid, boolean, text);
-- drop table if exists dish_thumbs;
