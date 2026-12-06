-- Epic #1953, S6 (#1959): a phone-code sign-in to an existing account never changes that account's password state.
-- The otp function signs a guest in as the number's owner with the password grant, so it needs a one-time password for a moment. Before this file it
-- set one through the Auth admin API and overwrote it with another random one: a customer's own password (email plus password sign-in) was lost,
-- and a phone-only customer was left with a password nobody chose (so staff_ok_v1 was false for them for ever).
-- Now the account's own hash is saved once in a hold, the one-time hash is set, and the saved hash goes back after the grant.
-- One hold per user: a second grant while one runs is refused (the caller says "try again"); a hold older than 60 seconds is from a grant that died,
-- so it is taken over, and the first saved hash (the account's own) is kept.

-- The first object of this file is new, so the prod plan reads the file as not yet applied.
create table if not exists otp_grant_holds (
  user_id uuid primary key references auth.users (id) on delete cascade,
  saved_hash text,
  at timestamptz not null default now()
);
alter table otp_grant_holds enable row level security;   -- no policy: only the service role and the functions below touch it
revoke all on otp_grant_holds from public, anon, authenticated;

create or replace function otp_grant_begin_v1(p_user uuid, p_secret text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  h otp_grant_holds;
begin
  perform 1 from auth.users where id = p_user for update;   -- two grants for one user wait here, one after the other
  if not found then
    return false;
  end if;
  select * into h from otp_grant_holds where user_id = p_user;
  if h.user_id is null then
    insert into otp_grant_holds (user_id, saved_hash) select id, encrypted_password from auth.users where id = p_user;
  elsif h.at > now() - interval '60 seconds' then
    return false;   -- another grant is running
  else
    update otp_grant_holds set at = now() where user_id = p_user;   -- a dead grant's hold: keep its saved hash, the account's own
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_secret, extensions.gen_salt('bf')) where id = p_user;
  return true;
end $$;
revoke all on function otp_grant_begin_v1(uuid, text) from public, anon, authenticated;
grant execute on function otp_grant_begin_v1(uuid, text) to service_role;

create or replace function otp_grant_end_v1(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update auth.users u set encrypted_password = h.saved_hash from otp_grant_holds h where h.user_id = p_user and u.id = p_user;
  delete from otp_grant_holds where user_id = p_user;
end $$;
revoke all on function otp_grant_end_v1(uuid) from public, anon, authenticated;
grant execute on function otp_grant_end_v1(uuid) to service_role;

-- A grant that died before its end leaves the one-time hash on the account, and the customer's own password fails until the next grant for that account.
-- The sweep puts back every hold older than 60 seconds (same body as end); the otp routes that touch sign-in call it first (reviewer, 6 Dec 2026).
create or replace function otp_grant_sweep_v1() returns void
language plpgsql security definer set search_path = public as $$
begin
  update auth.users u set encrypted_password = h.saved_hash from otp_grant_holds h where h.user_id = u.id and h.at <= now() - interval '60 seconds';
  delete from otp_grant_holds where at <= now() - interval '60 seconds';
end $$;
revoke all on function otp_grant_sweep_v1() from public, anon, authenticated;
grant execute on function otp_grant_sweep_v1() to service_role;
