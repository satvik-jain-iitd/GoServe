-- Epic F4, story F4-S18: the seats on the server. It adds get_decision_seats_v1 and set_decision_seat_v1, nothing else.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one seat per decision kind per kitchen (who decides: off, shadow or decide), as versioned params rows.
--   Key 'seat:<kind>:<kitchen id>', session 'global'. Each change is a new row (version max + 1). The newest version wins.
--   It makes no table, drops nothing, deletes and updates no row. The same seat again writes nothing.
-- Value: the Seat type of F4-S04 (packages/brain/src/seat.ts:9):
--   { kind, kitchenId, mode, adviser, dailyCap, by, at, yes? }. yes is { by, at, note }, the OwnerYes type (seat.ts:8),
--   so the app's yesOf (seat.ts:27-31) can read it. The story wrote yes as { note } only; by and at are added for that reason.
--   adviser is null when the mode is off, as seatOff writes it (packages/brain/src/seatOff.ts:11).
-- Personal data: by is the user id (auth.uid()), never an email (F6). Ids, words and numbers only.
-- 'decide' is refused without the owner's yes note (needs_owner_yes). 'off' always saves.
-- The gate (card, golden set, scores) is checked in the app (seatChange.ts); the server only asks for the yes note.
-- Who reads: get_decision_seats_v1, admins only. Answer { ok, seats: [{ key, version, value, created_at }] },
--   the newest row per key for that kitchen (the SeatRow type, seat.ts:10).
-- Who writes: set_decision_seat_v1, admins only. Answer { ok, version }.
-- Web refs (platform_backend origin/main d7bd1305):
--   The shape copied: app/supabase/migrations/0031_decision_engine.sql:9-40 (get/set a switch as a versioned params row).
--   That file writes by as an email (line 29); this one does not.
--   params table: app/supabase/migrations/0001_schema.sql:65-74 (kitchen_id, session_id, key, value, version, unique (session_id, key, version)).
--   params.kitchen_id may be null: app/supabase/migrations/0024_pilot_numbers.sql:89 (here it is set to the kitchen).
--   params row level security: app/supabase/migrations/0002_rls_realtime_menu.sql:12 (the functions are security definer).
--   is_admin(): supabase/migrations/20261206130000_staff_rights_google_only.sql:21.
--   No function named *decision_seat* exists on the web today.

create or replace function get_decision_seats_v1(p_kitchen uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_seats jsonb;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('key', s.key, 'version', s.version, 'value', s.value, 'created_at', s.created_at)
                            order by s.key), '[]'::jsonb)
    into v_seats
    from (select distinct on (key) key, version, value, created_at from params
           where session_id = 'global' and key like 'seat:%:' || p_kitchen::text
           order by key, version desc) s;
  return jsonb_build_object('ok', true, 'seats', v_seats);
end $$;

create or replace function set_decision_seat_v1(p_kitchen uuid, p_kind text, p_mode text, p_adviser text, p_daily_cap int, p_yes_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_key text := 'seat:' || p_kind || ':' || p_kitchen::text;
  v_cap int := greatest(coalesce(p_daily_cap, 0), 0);
  v_adviser text := case when p_mode = 'off' then null else p_adviser end;
  v_old jsonb;
  v_version integer;
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_kitchen is null
     or p_kind is null or p_kind not in ('rider_choice', 'promise', 'ready_time', 'kitchen_pick', 'forecast', 'cook_plan', 'nudge', 'roster', 'risk')
     or p_mode is null or p_mode not in ('off', 'shadow', 'decide') then
    raise exception 'invalid_seat';
  end if;
  if p_mode = 'decide' and nullif(btrim(p_yes_note), '') is null then raise exception 'needs_owner_yes'; end if;
  select value, version into v_old, v_version from params
   where session_id = 'global' and key = v_key
   order by version desc limit 1;
  if v_old is null
     or v_old ->> 'mode' is distinct from p_mode
     or v_old ->> 'adviser' is distinct from v_adviser
     or (v_old ->> 'dailyCap')::int is distinct from v_cap then   -- the same seat again writes nothing
    v_version := coalesce((select max(version) from params where session_id = 'global' and key = v_key), 0) + 1;
    insert into params (kitchen_id, session_id, key, value, version)
    values (p_kitchen, 'global', v_key,
            jsonb_build_object('kind', p_kind, 'kitchenId', p_kitchen, 'mode', p_mode, 'adviser', v_adviser,
                               'dailyCap', v_cap, 'by', auth.uid()::text, 'at', now(),
                               'yes', case when p_mode = 'decide'
                                           then jsonb_build_object('by', auth.uid()::text, 'at', now(), 'note', p_yes_note) end),
            v_version);
  end if;
  return jsonb_build_object('ok', true, 'version', v_version);
end $$;

revoke all on function get_decision_seats_v1(uuid) from public, anon;
revoke all on function set_decision_seat_v1(uuid, text, text, text, int, text) from public, anon;
grant execute on function get_decision_seats_v1(uuid) to authenticated;
grant execute on function set_decision_seat_v1(uuid, text, text, text, int, text) to authenticated;

-- undo:
-- drop function if exists set_decision_seat_v1(uuid, text, text, text, int, text);
-- drop function if exists get_decision_seats_v1(uuid);
-- (the params rows it wrote stay, keys seat:<kind>:<kitchen>; the owner removes them by hand if he wants)
