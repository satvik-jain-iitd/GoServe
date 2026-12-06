-- Story #1959 (S6 of epic #1953): the otp function signs a guest in as the owner of a phone number after it has checked the code.
-- It asks here first: who owns this confirmed number, and is that user staff (kitchen, rider, admin)? Staff are refused on the server; they sign in with Google
-- on the staff apps. Only the service role (the otp function) may call it.
create function otp_phone_owner_v2(p_phone text) returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select jsonb_build_object('id', u.id, 'staff',
           exists (select 1 from admins a where a.user_id = u.id) or exists (select 1 from riders r where r.user_id = u.id)
           or exists (select 1 from kitchen_staff s where s.user_id = u.id))
  from auth.users u where u.phone = p_phone and u.phone_confirmed_at is not null limit 1
$$;
revoke all on function otp_phone_owner_v2(text) from public, anon, authenticated;
grant execute on function otp_phone_owner_v2(text) to service_role;
