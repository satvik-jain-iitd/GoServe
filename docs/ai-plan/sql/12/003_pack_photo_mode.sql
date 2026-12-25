-- Epic 12, story 12-S19: the photo mode of each kitchen (off, ask, must), kept on the server with who set it.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one switch per kitchen, as a versioned params row. The newest version wins.
--   Key 'pack_photo_mode:<kitchen id>', session 'global'. Each change is a new row (version max + 1).
--   It adds no table and deletes no row. The same mode again writes nothing.
-- Value: { mode, by (user id), at (time), note (the owner's yes) }. Ids and words only. No personal data.
-- 'must' is only ever on where the owner said yes: 'must' with a blank note is refused (needs_owner_yes).
-- Who reads: get_pack_photo_mode_v1, the kitchen's own staff and admins. Answer { ok, mode }; mode is null when no row.
--   The app then uses defaultMode 'off' (packages/brain/src/packPhoto.params.ts:14, story 12-S16; owner, 11 Dec 2026).
-- Who writes: set_pack_photo_mode_v1, admins only. Answer { ok, version }.
--   Until a screen exists, the web session calls it after the owner's yes.
-- Web refs (platform_backend origin/main d7bd1305):
--   params table: app/supabase/migrations/0001_schema.sql:65-74 (kitchen_id, session_id, key, value, version, unique (session_id, key, version)).
--   params.kitchen_id may be null: app/supabase/migrations/0024_pilot_numbers.sql:89 (here it is set to the kitchen).
--   params row level security: app/supabase/migrations/0002_rls_realtime_menu.sql:12 (the functions are security definer).
--   The shape copied: app/supabase/migrations/0031_decision_engine.sql:9-35 (get/set a switch as a versioned params row).
--   is_admin(): supabase/migrations/20261206130000_staff_rights_google_only.sql:21.
--   is_my_kitchen(uuid): app/supabase/migrations/0011_kitchen_staff.sql:14.

create or replace function get_pack_photo_mode_v1(p_kitchen uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_mode text;
begin
  if not (is_admin() or is_my_kitchen(p_kitchen)) then raise exception 'not_allowed'; end if;
  select value ->> 'mode' into v_mode from params
   where session_id = 'global' and key = 'pack_photo_mode:' || p_kitchen
   order by version desc limit 1;
  return jsonb_build_object('ok', true, 'mode', v_mode);
end $$;

create or replace function set_pack_photo_mode_v1(p_kitchen uuid, p_mode text, p_yes_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_key text := 'pack_photo_mode:' || p_kitchen;
  v_now text;
  v_version integer;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_mode is null or p_mode not in ('off', 'ask', 'must') then raise exception 'invalid_mode'; end if;
  if p_mode = 'must' and nullif(btrim(p_yes_note), '') is null then raise exception 'needs_owner_yes'; end if;
  select value ->> 'mode', version into v_now, v_version from params
   where session_id = 'global' and key = v_key
   order by version desc limit 1;
  if v_now is distinct from p_mode then   -- the same mode again writes nothing
    v_version := coalesce(v_version, 0) + 1;
    insert into params (kitchen_id, session_id, key, value, version)
    values (p_kitchen, 'global', v_key,
            jsonb_build_object('mode', p_mode, 'by', auth.uid()::text, 'at', now(), 'note', p_yes_note),
            v_version);
  end if;
  return jsonb_build_object('ok', true, 'version', v_version);
end $$;

revoke all on function get_pack_photo_mode_v1(uuid) from public, anon;
revoke all on function set_pack_photo_mode_v1(uuid, text, text) from public, anon;
grant execute on function get_pack_photo_mode_v1(uuid) to authenticated;
grant execute on function set_pack_photo_mode_v1(uuid, text, text) to authenticated;

-- undo:
-- drop function if exists set_pack_photo_mode_v1(uuid, text, text);
-- drop function if exists get_pack_photo_mode_v1(uuid);
-- (the params rows it wrote stay; to remove them too: delete from params where session_id = 'global' and key like 'pack_photo_mode:%';)
