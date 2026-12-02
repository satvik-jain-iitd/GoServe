-- Story 1942. Both order codes (pickup and door) are 6 digits, like a login code.
-- The first object of this file is new (order_code_len_v1) so the prod plan reads the file as not yet applied (order_code_len is an older marker).
-- order_code_len_v1: how long THIS order's codes are. An order made before this file keeps its 4 digit codes and must still finish, so the code
-- sheets ask the server how many boxes to draw. It tells only the length, never a digit. An unknown order gets the current length.
create or replace function order_code_len_v1(p_order uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select length(pickup_code) from order_codes where order_id = p_order), order_code_len())
$$;
revoke all on function order_code_len_v1(uuid) from public, anon;
grant execute on function order_code_len_v1(uuid) to authenticated;

-- The one place the code length lives (20261124110000). New orders get 6; codes already made are not touched.
create or replace function order_code_len() returns integer language sql immutable as $$ select 6 $$;

-- The two functions that make a code are made again, body unchanged: a connection that has already planned them with length 4 plans them again (the plan of an immutable length can outlive the change).
create or replace function order_code_new() returns text
language sql volatile set search_path = public, extensions as $$
  select lpad((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % (10 ^ order_code_len())::bigint)::text, order_code_len(), '0')   -- ponytail: tiny modulo bias, fine for a 6 digit code
$$;
revoke all on function order_code_new() from public, anon, authenticated;

create or replace function order_codes_make() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare p text := order_code_new(); d text := order_code_new();
begin
  while d = p loop d := order_code_new(); end loop;
  insert into order_codes (order_id, pickup_code, drop_code) values (new.id, p, d) on conflict do nothing;
  return new;
end $$;
revoke all on function order_codes_make() from public, anon, authenticated;
