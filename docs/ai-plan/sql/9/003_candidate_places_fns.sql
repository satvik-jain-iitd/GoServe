-- Story 9-S23: add and read candidate places, the sites the owner may open a kitchen at.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Needs 002_candidate_places.sql first (the closed table of 9-S15).
-- What it does: candidate_place_add_v1 adds one place and answers { ok: true, id },
-- or { ok: false, error: 'bad_place' } and adds nothing. candidate_places_v1 gives every place, newest first.
-- Who may call: admins only. Both raise 'not_allowed' for anyone else. Nobody reads or writes the table directly.
-- The read leaves out added_by. Its shape matches packages/brain/src/nextKitchenPlaceScore.ts:7 (NextKitchenPlace).
-- A place is the owner's shop site, not a person's address, so F6 is not needed.
-- Partner files: docs/ai-plan/sql/9/002_candidate_places.sql (9-S15).
-- Web refs (origin/main d7bd1305): checks first, then the insert, supabase/migrations/20261108230000_area_requests.sql:15-31;
--   the same lat and lng limits, same file :22; is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21;
--   raise 'not_allowed', supabase/migrations/20261027200000_order_tracking.sql:63.

create or replace function candidate_place_add_v1(
  p_name text, p_lat double precision, p_lng double precision, p_rent_paise bigint, p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not is_admin() then raise exception 'not_allowed'; end if;
  -- The same limits as the table checks, so a bad place is answered, never raised.
  if p_name is null or char_length(p_name) not between 1 and 60
     or p_lat is null or p_lat not between -90 and 90
     or p_lng is null or p_lng not between -180 and 180
     or p_rent_paise is null or p_rent_paise < 0 then
    return jsonb_build_object('ok', false, 'error', 'bad_place');
  end if;
  insert into candidate_places (name, lat, lng, rent_paise, note)
  values (p_name, p_lat, p_lng, p_rent_paise, p_note)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function candidate_place_add_v1(text, double precision, double precision, bigint, text) from public, anon;
grant execute on function candidate_place_add_v1(text, double precision, double precision, bigint, text) to authenticated;

create or replace function candidate_places_v1()
returns table (id uuid, name text, lat double precision, lng double precision, rent_paise bigint, note text, added_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_allowed'; end if;
  return query
    select c.id, c.name, c.lat, c.lng, c.rent_paise, c.note, c.added_at
    from candidate_places c
    order by c.added_at desc;
end $$;
revoke all on function candidate_places_v1() from public, anon;
grant execute on function candidate_places_v1() to authenticated;

-- undo: drop function if exists candidate_places_v1();
-- undo: drop function if exists candidate_place_add_v1(text, double precision, double precision, bigint, text);
