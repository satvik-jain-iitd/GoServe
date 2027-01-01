-- CR-0076: one line on the bill, one sheet with every way to pay (24 Dec 2026).
-- 1 pay_ways_v1: what the sheet may show, in one answer. Before: the bill knew only the two ways at the door. Paying before the food comes had one switch for everything, and no app asked it.
-- 2 pay_way_set_v1: Admin's switches "UPI in the app" and "Card in the app", one at a time; who changed it stands in admin_log. A way that is off is refused by place_order_v3 too.

create function pay_ways_v1() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ok', true, 'door', coalesce(payment_methods_on(), '[]'), 'online', coalesce((select value from settings where name = 'pay_online_ways'), '[]'))
$$;
revoke all on function pay_ways_v1() from public;
grant execute on function pay_ways_v1() to anon, authenticated, service_role;

create function pay_way_set_v1(p_way text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_was jsonb; v_now jsonb;
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  if p_way is null or p_way not in ('upi', 'card') or p_on is null then return jsonb_build_object('ok', false, 'error', 'invalid_way', 'message', 'This way of paying does not exist.'); end if;
  select value into v_was from settings where name = 'pay_online_ways' for update;
  select coalesce(jsonb_agg(w order by w), '[]') into v_now from (select w from jsonb_array_elements_text(v_was) w where w <> p_way union select p_way where p_on) x;
  if v_now <> v_was then update settings set value = v_now, updated_by = auth.uid(), updated_at = now() where name = 'pay_online_ways'; end if;
  return jsonb_build_object('ok', true, 'online', v_now);
end $$;
revoke all on function pay_way_set_v1(text, boolean) from public, anon;
grant execute on function pay_way_set_v1(text, boolean) to authenticated;
