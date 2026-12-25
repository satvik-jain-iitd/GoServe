-- Story F2-S17: each new rider choice also writes one decision_lines row that names its real rule version.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic F2. Today every decision_log row says params_version 1. This adds a trigger after each new decision_log row.
-- The trigger reads the newest per_order_rules row (session 'global') and writes one diary line,
-- with rule_version 'rider_' || pick || '@' || version, for example rider_fewest_trips@3.
-- decide_rider_rules_v2 is not replaced (the Ops screen calls it). decision_log rows are never updated.
-- Old lines keep their version: a later flip of the pick makes a new version, only new lines carry it.
-- A row with a null order_id (the city simulation) writes no line.
-- A failed line never stops the rider choice: the insert sits in begin ... exception when others then null.
-- The same id twice is one row: on conflict (id) do nothing.
-- Who may call: no one. Only the trigger runs the function. Who writes decision_lines: this trigger (security definer).
-- Who reads: an admin only, by the policy of 001_decision_lines.sql.
-- Personal data (F6): ids and numbers only. seen copies decision.state.riders (id, free, distance_m, trips_done)
--   and decision.options. No name, phone, address, lat or lng.
-- Partner files: 001_decision_lines.sql (F2-S16, the table; apply it first). Read side: fromDecisionLog
--   (packages/api-client/src/brain/decisionLog.ts, F2-S11) has the same seen and chose shape.
-- Web refs (origin/main d7bd1305):
--   decision_log (id, kitchen_id, session_id, order_id, decision, created_at), app/supabase/migrations/0001_schema.sql:44-51;
--   the decision row (state, options, chosen_pick, chosen_by, chosen_chance, params_version 1),
--     supabase/migrations/20261108200000_decide_rules.sql:25-40;
--   per_order_rules (pick, version), app/supabase/migrations/0033_nearest_first.sql:7-9,16,19;
--   set_per_order_pick makes a new version on each flip, app/supabase/migrations/0033_nearest_first.sql:81-83.

create or replace function decision_log_rider_line() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_rules params;
begin
  if new.order_id is null then
    return null;
  end if;
  begin
    select * into v_rules from params
     where session_id = 'global' and key = 'per_order_rules'
     order by version desc limit 1;
    insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose)
    values (
      'rider_choice:' || new.order_id || ':' || to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'rider_choice',
      new.created_at,
      new.order_id,
      new.kitchen_id,
      jsonb_build_object('riders', new.decision -> 'state' -> 'riders', 'options', new.decision -> 'options'),
      'rider_' || coalesce(v_rules.value ->> 'pick', 'fewest_trips') || '@' || coalesce(v_rules.version::text, 'unknown'),
      jsonb_build_object('riderId', new.decision -> 'chosen_pick', 'by', new.decision -> 'chosen_by',
                         'chance', new.decision -> 'chosen_chance'))
    on conflict (id) do nothing;
  exception when others then
    null;
  end;
  return null;
end $$;
revoke all on function decision_log_rider_line() from public, anon, authenticated;

drop trigger if exists decision_log_rider_line on decision_log;
create trigger decision_log_rider_line
  after insert on decision_log
  for each row execute function decision_log_rider_line();

-- undo: drop trigger if exists decision_log_rider_line on decision_log;
-- undo: drop function if exists decision_log_rider_line();
