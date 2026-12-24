-- Design review CR-0052 (owner, 22 Dec 2026): Google gets its own admin switch, the same shape as otp_login_on and email_login_on.
-- It starts off: the customer app signs in with the mobile only. When no other way is ready the welcome shows Google all the same, so no one is locked out. Anyone may read this one row and hear a flip through Realtime.
create policy settings_read_google_login on settings for select to anon, authenticated using (name = 'google_login_on');

alter table settings add constraint settings_google_login_on_rule check (name <> 'google_login_on' or jsonb_typeof(value) = 'boolean');
insert into settings (name, value) values ('google_login_on', 'false'::jsonb) on conflict (name) do nothing;

-- The admin reads and flips it through two functions that check is_admin() themselves, the same rules as otp_login_*_v2.
create function google_login_get_v2() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (select jsonb_build_object('on', (s.value #>> '{}')::boolean, 'updated_by', u.email, 'updated_at', s.updated_at)
          from settings s left join auth.users u on u.id = s.updated_by where s.name = 'google_login_on');
end $$;

create function google_login_set_v2(p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_on is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_value', 'message', 'Pick on or off.');
  end if;
  update settings set value = to_jsonb(p_on), updated_by = auth.uid(), updated_at = now() where name = 'google_login_on';
  return jsonb_build_object('ok', true);
end $$;

revoke all on function google_login_get_v2() from public, anon;
revoke all on function google_login_set_v2(boolean) from public, anon;
grant execute on function google_login_get_v2() to authenticated;
grant execute on function google_login_set_v2(boolean) to authenticated;
