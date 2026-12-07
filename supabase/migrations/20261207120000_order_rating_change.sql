-- Story #1679 (epic #2002, owner 7 Dec 2026): a Food score and a Rider score for a delivered order. A tap saves one of them at once; a tap on
-- another star changes it any time; the last answer counts and every change is logged (who, when, old, new). Only the order's own customer saves.
-- The table order_ratings of story #354 stays; rate_order_v2 (one save, both scores) stays until the app moves to v3 (story #1680).
-- The caller is the session the orders function reads from the verified sign-in token, never from the request body.
-- Two quick taps on one row: the app sends one call at a time per row (story #1680), so the database needs no tap time.
-- This file runs twice without harm (the database tests run it inside their own transaction).
-- Undo: drop function rate_order_v3(uuid, text, text, integer); drop table order_rating_changes;
--       alter table order_ratings drop constraint order_ratings_one_score, drop column kitchen_id, drop column rider_id, drop column updated_at;
--       alter table order_ratings alter column food_score set not null (only if no row has an empty food score).

-- The first object of this file is new, so the prod plan reads the file as not yet applied.
create table if not exists order_rating_changes (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders (id) on delete cascade,   -- account delete removes orders; the purge keeps the order, its stars and its log
  field text not null check (field in ('food', 'rider')),
  old_score integer check (old_score between 1 and 5),
  new_score integer not null check (new_score between 1 and 5),
  by_session text not null,
  at timestamptz not null default now()
);
alter table order_rating_changes enable row level security;   -- no policy: only the service role and the function below touch it
revoke all on order_rating_changes from public, anon, authenticated;

alter table order_ratings alter column food_score drop not null;   -- each score is saved on its own tap
alter table order_ratings add column if not exists kitchen_id uuid references kitchens (id) on delete set null;
alter table order_ratings add column if not exists rider_id uuid references auth.users (id) on delete set null;
alter table order_ratings add column if not exists updated_at timestamptz not null default now();
alter table order_ratings drop constraint if exists order_ratings_one_score;
alter table order_ratings add constraint order_ratings_one_score check (food_score is not null or rider_score is not null);

-- Rows saved before this file get the kitchen and the rider of their order.
update order_ratings r set kitchen_id = o.kitchen_id, rider_id = o.rider_id
from orders o where o.id = r.order_id and (r.kitchen_id is distinct from o.kitchen_id or r.rider_id is distinct from o.rider_id);

create or replace function rate_order_v3(p_order uuid, p_session text, p_field text, p_score integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_old integer;
begin
  select * into o from orders where id = p_order and session_id = p_session;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  if o.status <> 'delivered' then
    return jsonb_build_object('ok', false, 'error', 'not_delivered', 'message', 'You can rate an order once it is delivered.');
  end if;
  if p_field is null or p_field not in ('food', 'rider') then
    return jsonb_build_object('ok', false, 'error', 'invalid_field', 'message', 'Rate the food or the rider.');
  end if;
  if p_score is null or p_score not between 1 and 5 then
    return jsonb_build_object('ok', false, 'error', 'invalid_score', 'message', 'Pick 1 to 5.');
  end if;
  if p_field = 'rider' and o.rider_id is null then
    return jsonb_build_object('ok', false, 'error', 'no_rider', 'message', 'This order had no rider to rate.');
  end if;
  select case p_field when 'food' then food_score else rider_score end into v_old from order_ratings where order_id = o.id for update;
  if v_old is not distinct from p_score then
    return jsonb_build_object('ok', true);   -- the same star again: nothing changes, nothing is logged
  end if;
  insert into order_ratings as r (order_id, food_score, rider_score, kitchen_id, rider_id)
  values (o.id, case when p_field = 'food' then p_score end, case when p_field = 'rider' then p_score end, o.kitchen_id, o.rider_id)
  on conflict (order_id) do update set
    food_score = case when p_field = 'food' then p_score else r.food_score end,
    rider_score = case when p_field = 'rider' then p_score else r.rider_score end,
    kitchen_id = o.kitchen_id, rider_id = o.rider_id, updated_at = now();
  insert into order_rating_changes (order_id, field, old_score, new_score, by_session) values (o.id, p_field, v_old, p_score, p_session);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function rate_order_v3(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function rate_order_v3(uuid, text, text, integer) to service_role;
