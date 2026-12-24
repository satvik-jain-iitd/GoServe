-- The review of 24 Dec 2026, part 6: reads that stay fast when there are many orders. Measured with 360,000 orders (scripts/measure_reads.py).
-- 1 Four indexes. 2 "Is this an admin?" and "which kitchens are mine?" are asked once for a read, not once for every order. 3 The admin's day is counted from the orders of that day, not from all days.
create index orders_kitchen_time on orders (kitchen_id, created_at desc);
drop index orders_kitchen_id_idx;                                                         -- the new one does its work too
create index orders_rider_time on orders (rider_id, created_at desc) where rider_id is not null;   -- a rider's trips of today are counted at every choice of a rider
drop index orders_rider_id_idx;
create index orders_time on orders (created_at desc);
create index orders_cash_held on orders (kitchen_id, rider_id) where status = 'delivered' and paid_by = 'cash' and cash_handed_at is null;

create function my_kitchens() returns setof uuid language sql stable security definer set search_path = public as $$ select kitchen_id from kitchen_staff where user_id = auth.uid() $$;
create function my_sessions() returns setof text language sql stable security definer set search_path = public as $$
  select auth.uid()::text where auth.uid() is not null union select session_id from session_links where member = auth.uid()
$$;
revoke all on function my_kitchens(), my_sessions() from public;
grant execute on function my_kitchens(), my_sessions() to anon, authenticated;

alter policy admin_read on orders using ((select is_admin()));
alter policy orders_my_kitchen on orders using (kitchen_id in (select my_kitchens()));
alter policy orders_own_session on orders using (session_id in (select my_sessions()));
alter policy orders_my_rider on orders using (rider_id = (select auth.uid()));
alter policy admin_read on order_events using ((select is_admin()));
alter policy events_my_kitchen on order_events using (kitchen_id in (select my_kitchens()));
alter policy events_own_session on order_events using (session_id in (select my_sessions()));
alter policy events_my_rider on order_events using (exists (select 1 from orders o where o.id = order_events.order_id and o.rider_id = (select auth.uid())));
alter policy events_via_my_order on order_events using (exists (select 1 from orders o where o.id = order_events.order_id and o.session_id = (select auth.uid())::text));
alter policy admin_read on customers using ((select is_admin()));
alter policy customers_own on customers using (user_id = (select auth.uid()));
alter policy admin_read on riders using ((select is_admin()));
alter policy riders_own on riders using (user_id = (select auth.uid()));

-- One day of all kitchens, for the admin (the view day_numbers added up every day there ever was before it showed one).
create function day_numbers_v1(p_day date) returns table (day date, kitchen_id uuid, kitchen_name text, orders integer, delivered integer, cancelled integer, cash_paise bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select p_day, k.id, k.name, count(*)::integer, (count(*) filter (where o.status = 'delivered'))::integer, (count(*) filter (where o.status = 'cancelled'))::integer,
           coalesce(sum(o.total_paise) filter (where o.status = 'delivered' and o.paid_by = 'cash'), 0)::bigint
      from orders o join kitchens k on k.id = o.kitchen_id
     where o.created_at >= (p_day::timestamp at time zone 'Asia/Kolkata') and o.created_at < ((p_day + 1)::timestamp at time zone 'Asia/Kolkata')
     group by k.id, k.name order by k.name;
end $$;
revoke all on function day_numbers_v1(date) from public, anon;
grant execute on function day_numbers_v1(date) to authenticated;
