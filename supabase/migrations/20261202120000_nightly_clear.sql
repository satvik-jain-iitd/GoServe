-- Story #1864 (nightly four-role run): the run makes its own kitchen and one order, then removes them. order_events are frozen: a trigger refuses DELETE unless goserve.reset
-- is on, and only a SQL function can set that (PostgREST cannot). reset_session is gone (0054); sim_clear_all and sim_reset wipe EVERY order and kitchen, so the run cannot call them.
-- nightly_clear_v1 is the narrow door: it clears the orders, order events and decision rows of ONE kitchen, the fixed nightly kitchen, and nothing else.
-- 1) Only service_role may run it (the nightly runner holds the dev service key). anon and authenticated may not.
-- 2) It refuses unless sim_allowed() (settings clear_allowed = true, set by hand on dev, never on prod), so on prod it does nothing even if called.
-- 3) It refuses any kitchen id but the nightly one.
-- The kitchen, dish, staff, rider and admin rows are removed by the runner through PostgREST after this call (none of them is frozen).
--
-- UNDO (one step, run by hand, never by this file): drop function nightly_clear_v1(uuid);

create function nightly_clear_v1(p_kitchen uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_orders integer;
begin
  if not sim_allowed() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_kitchen is distinct from '00000000-0000-4000-8000-00000000d864'::uuid then raise exception 'not_nightly_kitchen' using errcode = '42501'; end if;
  perform set_config('goserve.reset', 'on', true);   -- this transaction only
  delete from order_events where kitchen_id = p_kitchen;
  delete from decision_log where kitchen_id = p_kitchen;
  delete from orders where kitchen_id = p_kitchen;
  get diagnostics v_orders = row_count;
  return jsonb_build_object('ok', true, 'orders', v_orders);
end $$;
revoke all on function nightly_clear_v1(uuid) from public, anon, authenticated;
grant execute on function nightly_clear_v1(uuid) to service_role;
