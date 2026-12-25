-- Epic 3, story 3-S17: the p80 promise rides as the shadow of the promise line.
-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: promise_shadow_v1(), a trigger function, and the trigger promise_shadow
--   before insert on decision_lines, only for kind 'promise'. It sets new.shadow and nothing else.
-- Shadow only. It never writes orders.promised_at and never updates orders. The customer keeps the fixed 45.
--   F2's docs/ai-plan/sql/F2/004_promise_line.sql (F2-S18) is not edited. That file is not written yet;
--   this trigger works on any 'promise' line, whoever inserts it.
-- It mirrors the TypeScript in packages/brain/src:
--   promiseWithShadow (promiseShadow.ts, 3-S16) and shadowOf (shadow.ts, F4-S02), with promiseP80Adviser
--   (promiseAdviser.ts, 3-S10, name 'promise_p80', version '1') over promiseP80 (3-S03) and promiseP80Seen (3-S15).
--   The numbers come from promise_p80_v1 (3-S12), the SQL copy of promiseP80 and promiseP80Seen.
--   shadow = { adviser: 'promise_p80', version: '1', chose, ms }:
--     fallback (thin history): chose = { status: 'no_answer' }, as shadowOf when the adviser gives null;
--     promisedMin outside floor_min..cap_min: chose = { status: 'bad_reply' }, as the valid check of promiseWithShadow;
--     else chose = { promisedMin, promisedAt, status: 'ok' }; promisedAt as promiseAt: new.at in whole ms plus
--     minutes x 60000, ISO form "...000Z".
--   ms: clock_timestamp() before and after, in whole ms.
-- Mode: nothing is set unless the newest global promise_rules row has mode 'shadow' or 'decide'.
-- All the work sits in one block that catches every error and sets new.shadow to null.
--   A failed shadow can never stop the line, and so never the order.
-- Who may call: no one directly. The trigger runs it. Execute is revoked from public, anon, authenticated.
-- Who writes: this function, as its owner (security definer), into the new decision_lines row only.
--   Who reads: as F2-S16 (admin only).
-- Personal data (F6): ids, times and minutes only. Nothing that names or places a person is read or written.
-- Partner files: docs/ai-plan/sql/3/001_promise_p80_v1.sql (promise_p80_v1, params promise_rules),
--   docs/ai-plan/sql/F2/001_decision_lines.sql (decision_lines, kind 'promise'; its guard is before update only).
-- Web refs (origin/main d7bd1305):
--   orders (id, kitchen_id, status, created_at), app/supabase/migrations/0001_schema.sql:19;
--   orders.delivered_at, supabase/migrations/20261114090000_rider_change_paid.sql:3;
--   orders.promised_at and orders_set_promise (not touched), supabase/migrations/20261028030000_on_time_promise.sql:8,19-24;
--   the only kitchen index on orders today, orders_kitchen_id_idx (kitchen_id), supabase/migrations/20261104140000_sim_clear_in_slices.sql:74;
--   params (session_id, key, value, version, kitchen_id), as read in 20261028030000_on_time_promise.sql:13.

-- promise_p80_v1 reads one kitchen's orders of the last 14 days on every promise line, so on every order.
-- This index keeps that read short as orders grow. It changes no row.
create index if not exists orders_kitchen_created_at on orders (kitchen_id, created_at);

create or replace function promise_shadow_v1() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_rules jsonb; v_t0 timestamptz; v_p80 jsonb; v_ms integer; v_min integer; v_at_ms numeric; v_chose jsonb;
begin
  begin
    select value into v_rules from params
     where session_id = 'global' and key = 'promise_rules' and kitchen_id is null
     order by version desc limit 1;
    if coalesce(v_rules ->> 'mode', '') not in ('shadow', 'decide') or new.kitchen_id is null then return new; end if;

    v_t0 := clock_timestamp();
    v_p80 := promise_p80_v1(new.kitchen_id, new.at);
    v_ms := round(extract(epoch from (clock_timestamp() - v_t0)) * 1000)::integer;
    v_min := (v_p80 ->> 'promisedMin')::integer;

    if v_p80 ->> 'ruleVersion' like 'promise_p80_fallback@%' then
      v_chose := jsonb_build_object('status', 'no_answer');
    elsif v_min is null or v_min not between (v_rules ->> 'floor_min')::integer and (v_rules ->> 'cap_min')::integer then
      v_chose := jsonb_build_object('status', 'bad_reply');
    else
      v_at_ms := floor(extract(epoch from new.at) * 1000) + v_min * 60000;   -- Date.parse keeps whole ms
      v_chose := jsonb_build_object('promisedMin', v_min, 'status', 'ok',
        'promisedAt', to_char(to_timestamp(v_at_ms / 1000) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
    end if;

    new.shadow := jsonb_build_object('adviser', 'promise_p80', 'version', '1', 'chose', v_chose, 'ms', v_ms);
  exception when others then
    new.shadow := null;
    raise warning 'promise_shadow_v1: no shadow for line %: %', new.id, sqlerrm;
  end;
  return new;
end $$;

revoke all on function promise_shadow_v1() from public, anon, authenticated;

drop trigger if exists promise_shadow on decision_lines;
create trigger promise_shadow
  before insert on decision_lines
  for each row when (new.kind = 'promise')
  execute function promise_shadow_v1();

-- undo: drop trigger if exists promise_shadow on decision_lines; drop function if exists promise_shadow_v1();
-- undo: drop index if exists orders_kitchen_created_at;
