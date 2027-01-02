-- #2077 (owner, 2 Jan 2027): an online order that is not paid was never placed. The customer hears nothing about it: no "Order placed" before the
-- money, and no "We cancelled" when it ends unpaid. When paid_at is set, the orders trigger comes here again and "Order placed" goes out once.
create or replace function notices_for_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order;
  if o.id is null or exists (select 1 from kitchens where id = o.kitchen_id and synthetic) then return; end if;   -- the simulator's city tells nobody
  if o.payment_method is distinct from 'online' or o.paid_at is not null then perform notices_customer(o); end if;   -- #2077
  perform notices_staff(o);
end $$;
