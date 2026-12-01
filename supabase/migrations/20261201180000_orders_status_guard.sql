-- Story #1880 (epic #851): nobody writes orders.status by hand.
-- On 1 Dec 2026 one prod order (03c7634e) was moved to delivered by a hand-run PostgREST PATCH with the service key: no event, no push.
-- 1) The service role may no longer UPDATE orders.status. It keeps UPDATE on every other column. The status functions are the only doors.
--    A later migration that adds an orders column must grant UPDATE on it to service_role (test_order_status_guard s3 fails until it does).
-- 2) change_status and confirm_delivery ran as their caller (the service role). They now run as their owner (security definer, fixed search_path),
--    so they still write the status. The bodies are not touched; only the two attributes change. Only service_role may execute them (unchanged).
--    The other status writers are already security definer: cancel_order_core, kitchen_handover, rider_refused, act_on_order, sim_orders_tick_unguarded, order_watch_v2.
-- 3) A probe, orders_status_guard_on_v1(): true once the service role cannot write status. It also names this file for prod_backend_v2.py (one object per v2 file).
-- anon and authenticated already cannot update an order: row level security has no UPDATE policy for them.
--
-- UNDO (one step, run by hand, never by this file):
--   grant update on public.orders to service_role;
--   alter function change_status(uuid, text, text, text) security invoker reset search_path;
--   alter function confirm_delivery(uuid, text) security invoker reset search_path;
--   drop function orders_status_guard_on_v1();

create or replace function orders_status_guard_on_v1() returns boolean
language sql stable set search_path = public as $$
  select not has_column_privilege('service_role', 'public.orders', 'status', 'UPDATE')
$$;
revoke execute on function orders_status_guard_on_v1() from public, anon, authenticated;
grant execute on function orders_status_guard_on_v1() to service_role;

alter function change_status(uuid, text, text, text) security definer set search_path = public;
alter function confirm_delivery(uuid, text) security definer set search_path = public;

do $$
declare
  cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name <> 'status';
  revoke update on public.orders from service_role;
  execute 'grant update (' || cols || ') on public.orders to service_role';
end $$;
