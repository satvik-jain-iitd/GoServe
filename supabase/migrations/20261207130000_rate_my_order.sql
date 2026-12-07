-- Story #1680 (epic #2002): the app saves and reads its own stars with the database functions below; no Edge Function changes, so the only
-- prod step is this migration (reviewer, 7 Dec 2026). Who saves is read from the caller's verified token (auth.uid()), never from the request.
-- A guest has a token too: its orders carry its own id as session_id.
-- Undo: drop function rate_my_order_v1(uuid, text, integer); drop function my_order_rating_v1(uuid);

create or replace function rate_my_order_v1(p_order uuid, p_field text, p_score integer) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  return rate_order_v3(p_order, auth.uid()::text, p_field, p_score);
end $$;
revoke all on function rate_my_order_v1(uuid, text, integer) from public, anon, authenticated;
grant execute on function rate_my_order_v1(uuid, text, integer) to authenticated;

-- The saved stars of one order, for its own customer only; another caller gets null. has_rider tells the app to show the Rider row.
create or replace function my_order_rating_v1(p_order uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('food', r.food_score, 'rider', r.rider_score, 'has_rider', o.rider_id is not null)
  from orders o left join order_ratings r on r.order_id = o.id
  where o.id = p_order and auth.uid() is not null and o.session_id = auth.uid()::text
$$;
revoke all on function my_order_rating_v1(uuid) from public, anon, authenticated;
grant execute on function my_order_rating_v1(uuid) to authenticated;
