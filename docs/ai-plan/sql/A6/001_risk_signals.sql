-- Epic A6, story A6-S12: the risk counts for the customer of one order. Shadow only.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. It makes one function, risk_signals_v1. It adds no table and changes no row.
-- It blocks nothing and changes no order. It only counts.
-- What it gives: { ok: true, signals: { pastDelivered, pastRefused, pastNotHome, pastMoneyNotCollected,
--   ordersLast60Min, billPaise, firstOrder, placedHour } }, or { ok: false, error: 'not_allowed' | 'order_not_found' }.
-- Past orders are the same customer's (same session_id) orders placed before this one (created_at < this one).
--   So a later run gives the same answer as a run at order time.
-- ordersLast60Min counts past orders in the p_window_min minutes before this one (default 60). The key keeps its name.
-- placedHour is the India hour of this order. billPaise is orders.total_paise, what the customer pays.
-- Who may call: an admin, or the server role (service_role). Anyone else gets not_allowed.
--   The first test is not only is_admin(): is_admin() reads auth.uid(), which the server role does not have.
--   So the server role is let in by auth.role(), the same test the web's decide_rules uses.
-- No personal data comes back: no session_id, customer_name, customer_phone, address, pin_code, drop_lat or drop_lng.
--   Only counts, the bill in paise, one yes/no and one hour.
-- F6 (the keep list) decides how long these counts may be kept. This function keeps nothing itself.
-- Every count follows A6-S03 (packages/brain/src/riskPast.ts, riskSignalsOf); the two must give the same numbers.
-- Name note: the web has no cancel_reason 'not_at_home'. rider_refused writes 'refused_at_door' for both
--   "refused" and "not there". So pastNotHome is 0 on the web today; it counts once A2's 'not_at_home' code lands.
-- Web refs (origin/main d7bd1305):
--   orders.session_id, status, total_paise, created_at: app/supabase/migrations/0001_schema.sql:19-32 (22, 24, 27, 30);
--   orders.cancel_reason: app/supabase/migrations/0013_city_model.sql:42;
--   cancel_reason 'refused_at_door': supabase/migrations/20261124170000_payment_state_consistent.sql:6-17 (14);
--   orders.money_due_reason and its values: supabase/migrations/20261124230000_money_not_collected.sql:5-11;
--   the customer is orders.session_id = customers.user_id: supabase/migrations/20261027160000_place_order_v2.sql:79;
--   the 24-hour cap of 20 per session is not changed: supabase/migrations/20261027160000_place_order_v2.sql:48-50;
--   the admin-or-server-role test: supabase/migrations/20261108200000_decide_rules.sql:14;
--   is_admin(): supabase/migrations/20261206130000_staff_rights_google_only.sql:21.

create or replace function risk_signals_v1(p_order uuid, p_window_min int default 60)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v orders;
  v_win int := least(greatest(coalesce(p_window_min, 60), 1), 1440);
  v_out jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not coalesce(is_admin(), false) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed');
  end if;
  select * into v from orders where id = p_order;
  if v.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found');
  end if;
  select jsonb_build_object(
           'pastDelivered',         count(*) filter (where p.status = 'delivered' and p.money_due_reason is null),
           'pastRefused',           count(*) filter (where p.cancel_reason = 'refused_at_door'),
           'pastNotHome',           count(*) filter (where p.cancel_reason = 'not_at_home'),
           'pastMoneyNotCollected', count(*) filter (where p.money_due_reason is not null),
           'ordersLast60Min',       count(*) filter (where p.created_at >= v.created_at - make_interval(mins => v_win)),
           'billPaise',             v.total_paise,
           'firstOrder',            count(*) = 0,
           'placedHour',            extract(hour from v.created_at at time zone 'Asia/Kolkata')::int)
    into v_out
    from orders p
   where p.session_id = v.session_id
     and p.created_at < v.created_at;
  return jsonb_build_object('ok', true, 'signals', v_out);
end $$;

revoke all on function risk_signals_v1(uuid, int) from public, anon;
grant execute on function risk_signals_v1(uuid, int) to authenticated, service_role;

-- undo:
-- drop function if exists risk_signals_v1(uuid, int);
