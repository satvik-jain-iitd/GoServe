-- Epic A1, story A1-S22: lost_demand_orders_day_v1, one admin-only function that reads one India day of orders,
-- with the same `who` code as lost_demand_day_v1 (A1-S21), so a refusal can be marked recovered.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- F6 sets how long a row is kept.
-- What it does: given a day, it answers who, kitchen_id, at and dish_ids of each order of that India day, oldest first.
-- Who may call: only an admin (is_admin()). Anyone else gets the error not_allowed.
-- Who reads the orders table: this function reads it as its owner (security definer). No table right changes.
-- Who writes: nothing here. It only reads.
-- Personal data (F6): the login id never leaves. `who` is the first 12 signs of md5(session_id).
-- orders.session_id holds the login's user id as text, so this `who` equals the `who` of A1-S21 for the same person.
-- No name, no phone, no address, no pin, no drop_lat or drop_lng in the answer.
-- The shape of orders.items (a list of lines, each with menu_item_id) is checked at the apply, before A1-S17.
-- Partner files: 001_lost_demand.sql (A1-S11, the table), 002 (A1-S20, the add), 003_lost_demand_day_v1.sql (A1-S21, the day read).
-- Web refs (origin/main d7bd1305):
--   orders has session_id text, items jsonb, created_at: app/supabase/migrations/0001_schema.sql:19-31.
--   session_id is the login's user id: supabase/functions/quote/index.ts:11, supabase/functions/orders/index.ts:61-75,
--   and the read rule app/supabase/migrations/0002_rls_realtime_menu.sql:17 (session_id = auth.uid()::text).
--   Each line holds menu_item_id: supabase/migrations/20261027160000_place_order_v2.sql:71.
--   is_admin(): supabase/migrations/20261108100000_owner_admin.sql:7.
--   India day by 'Asia/Kolkata': app/supabase/migrations/0017_day_numbers.sql:5.
--   No lost_demand_orders_day_v1 name exists on the web.

create or replace function lost_demand_orders_day_v1(p_day date)
returns table (who text, kitchen_id uuid, at timestamptz, dish_ids text[])
language plpgsql stable security definer set search_path = public
as $$
begin
  if not is_admin() then raise exception 'not_allowed'; end if;
  return query
  select left(md5(o.session_id::text), 12),
         o.kitchen_id,
         o.created_at,
         array(select e->>'menu_item_id' from jsonb_array_elements(o.items) e)
  from orders o
  where o.created_at >= p_day::timestamp at time zone 'Asia/Kolkata'
    and o.created_at < (p_day + 1)::timestamp at time zone 'Asia/Kolkata'
  order by o.created_at;
end;
$$;

revoke all on function lost_demand_orders_day_v1(date) from public, anon;
grant execute on function lost_demand_orders_day_v1(date) to authenticated;

-- undo:
-- drop function if exists lost_demand_orders_day_v1(date);
