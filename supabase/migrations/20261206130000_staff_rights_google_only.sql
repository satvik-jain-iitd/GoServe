-- Epic #1953, security: staff rights come only from a Google identity on an account that has no password.
-- With "Confirm email" off (email plus password sign-in), a sign-up counts as a confirmed email though nobody proved they own it. Before this file, anyone
-- who typed the owner's email or an invited email with any password got admin, kitchen or rider rights (the sign-up trigger, claim_my_invites, is_admin).

-- The first object of this file is new, so the prod plan reads the file as not yet applied.
-- staff_ok_v1: the account has a Google identity for its own email, and no password (no email identity, no stored password).
-- A password on the account means someone may know it who is not the Google owner (a password sign-up first, Google linked to it later).
create or replace function staff_ok_v1(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from auth.users u
    where u.id = p_user
      and coalesce(u.encrypted_password, '') = ''
      and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google' and i.email = lower(u.email))
      and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email')
  )
$$;
revoke all on function staff_ok_v1(uuid) from public, anon, authenticated;

-- The owner branch of is_admin needs staff_ok_v1. The admins-row branch is unchanged, so a listed admin is never locked out.
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid())
      or exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null and lower(email) = owner_email() and staff_ok_v1(id))
$$;

-- claim_my_invites: -1 when the account would claim but has a password (the app says so); 0 when nothing waits.
create or replace function claim_my_invites() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_email text;
begin
  select email into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;
  if not staff_ok_v1(auth.uid()) then
    if lower(btrim(v_email)) = owner_email() or exists (select 1 from staff_invites where email = lower(btrim(v_email)) and claimed_at is null) then
      return -1;
    end if;
    return 0;
  end if;
  return claim_staff_invites(auth.uid(), v_email);
end $$;

-- The sign-up trigger claims only for a staff_ok account. A Google sign-up adds its identity after the user row, so this is a no-op for it;
-- the staff apps claim on open (claim_my_invites).
create or replace function staff_invites_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and new.email_confirmed_at is not null and staff_ok_v1(new.id) then
    perform claim_staff_invites(new.id, new.email);
  end if;
  return new;
exception when others then
  return new;
end $$;

-- The first Google sign-in claims at once, as before: Supabase adds the Google identity right after the user row, so the claim runs on that insert.
create or replace function staff_invites_on_google() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_email text;
begin
  if new.provider = 'google' then
    select email into v_email from auth.users where id = new.user_id and email_confirmed_at is not null;
    if v_email is not null and staff_ok_v1(new.user_id) then
      perform claim_staff_invites(new.user_id, v_email);
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;
revoke all on function staff_invites_on_google() from public, anon, authenticated;
drop trigger if exists staff_invites_on_google on auth.identities;
create trigger staff_invites_on_google after insert on auth.identities for each row execute function staff_invites_on_google();

-- A password sign-up (provider email) of the owner's email, an invited email, or a staff account's email is refused on the server.
-- Google, phone and guest sign-ups are untouched.
create or replace function staff_email_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v text := lower(btrim(coalesce(new.email, '')));
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', '') = 'email' and v <> '' and (
       v = owner_email()
    or exists (select 1 from staff_invites where email = v)
    or exists (select 1 from auth.users u where lower(u.email) = v and u.id <> new.id and (
         exists (select 1 from admins a where a.user_id = u.id)
      or exists (select 1 from riders r where r.user_id = u.id)
      or exists (select 1 from kitchen_staff k where k.user_id = u.id)))
  ) then
    raise exception 'staff_email_needs_google';
  end if;
  return new;
end $$;
revoke all on function staff_email_guard() from public, anon, authenticated;
drop trigger if exists staff_email_guard on auth.users;
create trigger staff_email_guard before insert on auth.users for each row execute function staff_email_guard();

-- The two ways an admin adds an existing account as staff check the same rule (a password account made before the invite cannot be added).
-- Bodies copied from 20261124130000_rider_name_mobile.sql and 20261028050000_staff_many_kitchens.sql, with the one check added.
create or replace function admin_add_person(p_email text, p_kind text, p_kitchen uuid, p_name text default null, p_phone text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(btrim(p_email));
  v_user uuid;
  v_other text;
  v_name text := btrim(p_name);
begin
  if not is_admin() then
    raise exception 'not_allowed';
  end if;
  if p_kind not in ('admin', 'rider', 'kitchen') or (p_kind = 'kitchen' and p_kitchen is null) then
    raise exception 'invalid_kind';
  end if;
  if p_kind = 'rider' then
    perform rider_details_check(p_name, p_phone);
  end if;
  select id into v_user from auth.users where lower(email) = v_email;
  if v_user is null then
    insert into staff_invites (email, kind, kitchen_id, created_by, rider_name, rider_phone)
    values (v_email, p_kind, case when p_kind = 'kitchen' then p_kitchen end, auth.uid(), case when p_kind = 'rider' then v_name end, case when p_kind = 'rider' then p_phone end) on conflict do nothing;
    return jsonb_build_object('invited', true);
  end if;
  if not staff_ok_v1(v_user) then
    raise exception 'staff_needs_google';   -- epic 1953: an account with a password (or no Google identity) never becomes staff
  end if;
  if p_kind = 'admin' then
    insert into admins (user_id) values (v_user) on conflict do nothing;
  elsif p_kind = 'rider' then
    insert into riders (user_id, name, phone) values (v_user, v_name, p_phone) on conflict (user_id) do update set name = excluded.name, phone = excluded.phone;
  else
    select k.name into v_other from kitchen_staff s join kitchens k on k.id = s.kitchen_id where s.user_id = v_user and s.kitchen_id <> p_kitchen limit 1;
    if v_other is not null then
      raise exception 'already_staff' using detail = v_other;
    end if;
    insert into kitchen_staff (kitchen_id, user_id) values (p_kitchen, v_user) on conflict do nothing;
  end if;
  return jsonb_build_object('invited', false);
end $$;

create or replace function staff_add_v2(p_actor uuid, p_kitchen uuid, p_user uuid, p_role text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from admins where user_id = p_actor) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can change who works in a kitchen.');
  end if;
  if p_role is null or p_role not in ('owner', 'staff') then
    return jsonb_build_object('ok', false, 'error', 'invalid_role', 'message', 'The role is owner or staff.');
  end if;
  if not exists (select 1 from kitchens where id = p_kitchen) then
    return jsonb_build_object('ok', false, 'error', 'kitchen_not_found', 'message', 'This kitchen was not found.');
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    return jsonb_build_object('ok', false, 'error', 'user_not_found', 'message', 'This person was not found.');
  end if;
  if not staff_ok_v1(p_user) then
    return jsonb_build_object('ok', false, 'error', 'staff_needs_google', 'message', 'This person has a GoServe password. Staff sign in with Google only, so they cannot be added.');
  end if;
  insert into kitchen_staff (kitchen_id, user_id, role) values (p_kitchen, p_user, p_role)
  on conflict (kitchen_id, user_id) do update set role = excluded.role;
  return jsonb_build_object('ok', true);
end $$;
