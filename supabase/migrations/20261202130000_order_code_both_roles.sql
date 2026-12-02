-- Story 1941 (P0). order_code_v1 answers by what the caller is, and a caller can be both: the same account as the
-- order's session and its rider (a one-person team, the owner's own test). Before, the rider branch won and the
-- customer never got a drop_code. Now: the rider part gives pickup_code; the customer part gives drop_code while
-- drop_code_on() is on. A caller who is both gets both codes (role 'rider', as before). A pure customer still gets
-- no pickup_code and a pure rider still gets no drop_code. Safe to run twice (create or replace).
-- The first object of this file is new (is_order_rider) so the prod plan reads the file as not yet applied (order_code_v1 is an older marker).
-- A signed-out caller (auth.uid() null) is false here, never null.
create or replace function is_order_rider(p_rider uuid) returns boolean
language sql stable set search_path = public as $$ select coalesce(p_rider = auth.uid(), false) $$;
revoke all on function is_order_rider(uuid) from public, anon;
grant execute on function is_order_rider(uuid) to authenticated;

create or replace function order_code_v1(p_order_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; c order_codes; is_rider boolean; is_cust boolean; r jsonb;
  none constant jsonb := jsonb_build_object('ok', false, 'error', 'no_code', 'message', 'No code for you on this order.');
begin
  select * into o from orders where id = p_order_id;
  if o.id is null or o.status in ('cancelled', 'delivered') then return none; end if;
  select * into c from order_codes where order_id = o.id;
  if c.order_id is null then return none; end if;
  is_rider := is_order_rider(o.rider_id);
  is_cust := coalesce(is_my_session(o.session_id) and drop_code_on(), false);
  if not (is_rider or is_cust) then return none; end if;
  r := jsonb_build_object('ok', true, 'role', case when is_rider then 'rider' else 'customer' end);
  if is_rider then r := r || jsonb_build_object('pickup_code', c.pickup_code); end if;
  if is_cust then r := r || jsonb_build_object('drop_code', c.drop_code); end if;
  return r;
end $$;
revoke all on function order_code_v1(uuid) from public, anon;
grant execute on function order_code_v1(uuid) to authenticated;
