-- Epic #1953, the email and password way, customer app only (owner, 6 Dec 2026). The otp function (service role) asks two things before it acts:
-- email_state_v1: what the email step shows (new: set a password; password: enter it; google: use Google), and
-- email_signup_check_v1: may this guest make an account for this email now (re-checked at create; the Auth unique email settles a race).
-- Both need the email switch on, both are capped, and both refuse the owner's email and invited emails (staff sign in with Google; S14).
-- Loan, said in the PR: the email step tells a guest whether an email has an account (enumeration). The cap per guest slows it; a mail sender repays it.

-- The first object of this file is new, so the prod plan reads the file as not yet applied.
create table if not exists email_tries (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists email_tries_key_at on email_tries (key, at);
alter table email_tries enable row level security;   -- no policy: only the functions below touch it
revoke all on email_tries from public, anon, authenticated;

-- One try under a key; false when the key already has p_max tries in the window. Old rows of the key go.
create or replace function email_try_v1(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from email_tries where key = p_key and at < now() - p_window;
  if (select count(*) from email_tries where key = p_key) >= p_max then
    return false;
  end if;
  insert into email_tries (key) values (p_key);
  return true;
end $$;
revoke all on function email_try_v1(text, int, interval) from public, anon, authenticated;

-- The checks both functions share, after the switch and the cap: a real email, not a staff email. Null when it may go on.
create or replace function email_refusal_v1(v text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case
    when v !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(v) > 254
      then jsonb_build_object('ok', false, 'error', 'invalid_email', 'message', 'Check the email. It looks like name@example.com.')
    when v = owner_email() or exists (select 1 from staff_invites where email = v)
      then jsonb_build_object('ok', false, 'error', 'not_a_customer', 'message', 'This email is for GoServe staff. Staff sign in with Google on the staff app.')
  end
$$;
revoke all on function email_refusal_v1(text) from public, anon, authenticated;

create or replace function email_state_v1(p_guest uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v text := lower(btrim(coalesce(p_email, '')));
  u auth.users;
  r jsonb;
begin
  if not coalesce((select (value #>> '{}')::boolean from settings where name = 'email_login_on'), false) then
    return jsonb_build_object('ok', false, 'error', 'email_off', 'message', 'Sign in with email is off right now. Use another way.');
  end if;
  if not email_try_v1('look:' || p_guest, 10, interval '10 minutes') then
    return jsonb_build_object('ok', false, 'error', 'too_many_tries', 'message', 'Too many tries. Wait 10 minutes, or use another way.');
  end if;
  r := email_refusal_v1(v);
  if r is not null then
    return r;
  end if;
  select * into u from auth.users where lower(email) = v limit 1;
  if u.id is null then
    return jsonb_build_object('ok', true, 'state', 'new');
  end if;
  if coalesce(u.encrypted_password, '') <> '' or exists (select 1 from auth.identities where user_id = u.id and provider = 'email') then
    return jsonb_build_object('ok', true, 'state', 'password');
  end if;
  if exists (select 1 from auth.identities where user_id = u.id and provider = 'google') then
    return jsonb_build_object('ok', true, 'state', 'google');
  end if;
  return jsonb_build_object('ok', false, 'error', 'email_other_way', 'message', 'This email is on a GoServe account that signs in another way. Use your mobile number.');
end $$;
revoke all on function email_state_v1(uuid, text) from public, anon, authenticated;
grant execute on function email_state_v1(uuid, text) to service_role;

create or replace function email_signup_check_v1(p_guest uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v text := lower(btrim(coalesce(p_email, '')));
  r jsonb;
begin
  if not coalesce((select (value #>> '{}')::boolean from settings where name = 'email_login_on'), false) then
    return jsonb_build_object('ok', false, 'error', 'email_off', 'message', 'Sign in with email is off right now. Use another way.');
  end if;
  if not email_try_v1('signup:' || p_guest, 3, interval '1 hour') or not email_try_v1('signup-email:' || v, 3, interval '1 hour') then
    return jsonb_build_object('ok', false, 'error', 'too_many_tries', 'message', 'Too many tries. Wait an hour, or use another way.');
  end if;
  r := email_refusal_v1(v);
  if r is not null then
    return r;
  end if;
  if exists (select 1 from auth.users where lower(email) = v) then
    return jsonb_build_object('ok', false, 'error', 'email_in_use', 'message', 'This email already has a GoServe account. Enter its password.');
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function email_signup_check_v1(uuid, text) from public, anon, authenticated;
grant execute on function email_signup_check_v1(uuid, text) to service_role;
