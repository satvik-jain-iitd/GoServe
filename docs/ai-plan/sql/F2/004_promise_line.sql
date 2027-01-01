-- Story F2-S18: the promise leaves a line. Each new order writes one `promise` line in decision_lines.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic F2. What it adds: one trigger after insert on orders. It runs after the web's before-insert trigger
-- orders_promise has set promised_at, so the line copies new.promised_at as it is.
-- The line: kind 'promise', id 'promise:<order id>:<created_at ISO UTC>' (the shape of diaryLineId, F2-S03),
-- at = the placed time, seen { placedAt, promiseMin }, chose { promisedAt, promisedMin },
-- rule_version 'promise_fixed@' || version of the newest global on_time_promise params row.
-- The names match PromiseChose and promiseFixed in packages/brain/src/promise.params.ts and promiseFixed.ts.
-- Times are written like JavaScript toISOString (UTC, milliseconds, Z), so ids match what the brain makes.
-- No params row: promiseMin comes from on_time_promise_rules() (45) and the version is 'promise_fixed@0'.
-- The insert sits in an `exception when others then null` block: if the line cannot be saved, the order still goes through.
-- The same id written twice stays one row (on conflict do nothing).
-- Who may call: nobody. It is a trigger function only; execute is revoked from public, anon, authenticated.
--   It is security definer so it can write decision_lines, where no signed-in user may write (F2-S16).
-- Who may read the lines: an admin only, by decision_lines' own policy (F2-S16).
-- Personal data: ids, times and minutes only. No name, phone, address, lat or lng. F6 rules on decision_lines apply.
-- Partner files: docs/ai-plan/sql/F2/001_decision_lines.sql (the table, F2-S16) must be applied first.
--   Story 3-S13 builds on this line (its shadow promise sits beside it).
-- Web refs (origin/main d7bd1305):
--   on_time_promise params row, supabase/migrations/20261028030000_on_time_promise.sql:4-6;
--   orders.promised_at, supabase/migrations/20261028030000_on_time_promise.sql:8;
--   on_time_promise_rules(), supabase/migrations/20261028030000_on_time_promise.sql:11-16;
--   orders_set_promise() and trigger orders_promise (before insert), supabase/migrations/20261028030000_on_time_promise.sql:18-25;
--   orders (id, kitchen_id, created_at), app/supabase/migrations/0001_schema.sql:19-31;
--   params (kitchen_id, session_id, key, value, version), app/supabase/migrations/0001_schema.sql:65-73, kitchen_id nullable 0024_pilot_numbers.sql:89;
--   other after insert triggers on orders (not touched), supabase/migrations/20261124110000_order_codes.sql:39, 20261201150000_kitchen_alert.sql:54.

create or replace function orders_promise_line() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_version integer;
  v_value jsonb;
  v_iso text := 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';
  v_placed text;
begin
  begin
    -- The same row on_time_promise_rules() reads: global, no kitchen, newest version.
    select version, value into v_version, v_value
      from params
     where session_id = 'global' and key = 'on_time_promise' and kitchen_id is null
     order by version desc limit 1;
    v_value := coalesce(v_value, on_time_promise_rules());
    v_placed := to_char(new.created_at at time zone 'UTC', v_iso);

    insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose)
    values (
      'promise:' || new.id || ':' || v_placed,
      'promise',
      new.created_at,
      new.id,
      new.kitchen_id,
      jsonb_build_object('placedAt', v_placed, 'promiseMin', (v_value ->> 'promise_min')::integer),
      'promise_fixed@' || coalesce(v_version, 0),
      jsonb_build_object(
        'promisedAt', to_char(new.promised_at at time zone 'UTC', v_iso),
        'promisedMin', round(extract(epoch from (new.promised_at - new.created_at)) / 60)::integer)
    )
    on conflict (id) do nothing;
  exception when others then
    null;  -- the order always goes through, even when the line cannot be saved
  end;
  return null;
end $$;
revoke all on function orders_promise_line() from public, anon, authenticated;

drop trigger if exists orders_promise_line on orders;
create trigger orders_promise_line
  after insert on orders
  for each row execute function orders_promise_line();

-- undo: drop trigger if exists orders_promise_line on orders;
-- undo: drop function if exists orders_promise_line();
