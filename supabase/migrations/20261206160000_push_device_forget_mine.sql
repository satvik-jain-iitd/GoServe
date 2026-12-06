-- Story 1991 (epic 1986): Order alerts off, and sign out, remove this phone's row in push_devices, so FCM alerts stop on this phone.
-- The app calls it while still signed in, with the device token it holds. Only a row of the caller's own login goes; a token of another person stays.
-- The web half is the same idea: the app deletes its own push_subscriptions row (row-level rules). push_devices has no grants, so this is a function.
create or replace function push_device_forget_mine_v2(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from push_devices where token = trim(coalesce(p_token, '')) and session_id = auth.uid()::text;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function push_device_forget_mine_v2(text) from public, anon, authenticated;
grant execute on function push_device_forget_mine_v2(text) to authenticated;
