-- Story A1-S20 (epic A1): lost_demand_add_v1, the one way to add a line to lost_demand.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- F6 sets how long a row is kept. Until then, rows stay.
-- What it does: checks the kind, stage, pin and dishes, then adds one row.
-- The person comes from the login (auth.uid()). The time comes from the server clock (the column default now()).
-- No parameter carries a user id or a time.
-- A login adds at most 50 rows a day (India day). More are not stored, and the answer is still ok.
-- Who may call: only authenticated. Not public, not anon.
-- Who reads: no app. lost_demand stays closed (001_lost_demand.sql).
-- Personal data (F6): user_id and a pin only. No name, no phone, no address, no lat or lng.
-- Partner file: docs/ai-plan/sql/A1/001_lost_demand.sql (the closed table, A1-S11).
-- Kinds and stages match LOST_DEMAND_KINDS and LOST_DEMAND_STAGES in packages/brain/src/lostDemand.ts (A1-S01).
-- Web refs (origin/main d7bd1305):
--   supabase/migrations/20261108230000_area_requests.sql:15-31 (area_request_add_v2: login check, ok/error answer, revoke and grant).

create or replace function lost_demand_add_v1(
  p_kind text,
  p_stage text,
  p_kitchen uuid default null,
  p_dishes jsonb default '[]',
  p_pin text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  -- The cap against a looping app: rows one login may add in one India day.
  c_day_cap constant int := 50;
begin
  if auth.uid() is null then raise exception 'invalid_request'; end if;
  if p_kind is null or p_kind not in ('sold_out', 'kitchen_closed', 'not_served', 'too_busy', 'paused', 'day_cap') then
    return jsonb_build_object('ok', false, 'error', 'bad_kind');
  end if;
  if p_stage is null or p_stage not in ('look', 'ask', 'bill', 'place') then
    return jsonb_build_object('ok', false, 'error', 'bad_stage');
  end if;
  if p_pin is not null and p_pin !~ '^[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_pin');
  end if;
  if p_dishes is null or jsonb_typeof(p_dishes) <> 'array' or jsonb_array_length(p_dishes) > 20 then
    return jsonb_build_object('ok', false, 'error', 'bad_dishes');
  end if;
  if (select count(*) from lost_demand
      where user_id = auth.uid()
        and at >= (now() at time zone 'Asia/Kolkata')::date at time zone 'Asia/Kolkata') >= c_day_cap then
    return jsonb_build_object('ok', true);
  end if;
  insert into lost_demand (user_id, kind, stage, kitchen_id, dishes, pin)
  values (auth.uid(), p_kind, p_stage, p_kitchen, p_dishes, p_pin);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function lost_demand_add_v1(text, text, uuid, jsonb, text) from public, anon;
grant execute on function lost_demand_add_v1(text, text, uuid, jsonb, text) to authenticated;

-- undo:
-- drop function if exists lost_demand_add_v1(text, text, uuid, jsonb, text);
