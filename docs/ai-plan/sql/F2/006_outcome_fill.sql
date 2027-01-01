-- Story F2-S20: when an order ends, the server writes what happened after on each of its diary lines.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic F2. An `after update of status on orders` trigger fires when the status turns delivered or cancelled.
-- It fills only decision_lines rows of that order `where outcome is null`. A line that has an outcome is not changed.
-- outcome_at is orders.delivered_at for a delivery, now() for a cancel (orders has no cancelled_at column).
-- The maths is the same as the brain: whole minutes rounded down, late means after the promised time.
--   rider_choice: riderChoiceOutcome (F2-S07). promise and kitchen_pick: orderEndOutcome (F2-S08).
--   ready_time: readyTimeOutcome (F2-S09). Any other kind (forecast, ...) is left as it is, as diaryFill (F2-S10).
--   A line saved after the end time is left as it is, as diaryWithOutcome (F2-S06) refuses it.
-- Placed time is orders.created_at. Accepted, ready and picked up times are the first order_events rows
--   'order.accepted', 'order.ready' and 'order.picked_up'. The rider is orders.rider_id. cancelledBy is orders.cancelled_by.
-- A failed fill never stops the delivery or the cancel: the update sits in `exception when others then null`.
-- Who may call: no one. Only the trigger runs the function. Who writes: this trigger (security definer), outcome only.
-- Who reads: an admin only, by the policy of 001_decision_lines.sql.
-- Personal data (F6): ids and minutes only. No name, phone, address, lat or lng is read into an outcome.
--   The rider is kept only as riderKept, true or false.
-- Parity check, after the apply: take one test order, read its lines' outcome from the server,
--   run diaryFill (F2-S10) on the same lines and order facts by hand, and compare. They must be the same.
--   One known gap: the server keeps microseconds, the brain milliseconds; outcome_at may differ below 1 ms.
-- Partner files: 001_decision_lines.sql (F2-S16, the table and its once-only outcome guard; apply it first).
--   Lines come from 003_rider_choice_version.sql (F2-S17), 004_promise_line.sql (F2-S18), 005_kitchen_pick_line.sql (F2-S19).
-- Web refs (origin/main d7bd1305):
--   orders_late_coupon(), the "after update of status" trigger and "now() > promised_at" late rule,
--     supabase/migrations/20261028030000_on_time_promise.sql:27-42; orders.promised_at, same file :8;
--   first event row per step, supabase/migrations/20261124100000_order_stage_minutes.sql:11-14;
--   event names for each status, app/supabase/migrations/0003_order_functions.sql:68-72;
--   orders.delivered_at, set by a before trigger, supabase/migrations/20261114090000_rider_change_paid.sql:3-11;
--   orders.cancelled_by, set by a before trigger, supabase/migrations/20261108120000_cancelled_by.sql:5,46-54;
--   orders.rider_id and the 'cancelled' status, app/supabase/migrations/0013_city_model.sql:42,45;
--   orders.created_at and order_events, app/supabase/migrations/0001_schema.sql:19-41.

create or replace function decision_lines_fill_outcome() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_end timestamptz;
  v_placed timestamptz := new.created_at;
  v_promised timestamptz := new.promised_at;
  v_accepted timestamptz;
  v_ready timestamptz;
  v_picked timestamptz;
  v_done boolean := new.status = 'delivered';
begin
  begin
    v_end := case when v_done then coalesce(new.delivered_at, now()) else now() end;
    select min(e.created_at) filter (where e.event = 'order.accepted'),
           min(e.created_at) filter (where e.event = 'order.ready'),
           min(e.created_at) filter (where e.event = 'order.picked_up')
      into v_accepted, v_ready, v_picked
      from order_events e
     where e.order_id = new.id and e.event in ('order.accepted', 'order.ready', 'order.picked_up');

    update decision_lines d set outcome = x.o, outcome_at = v_end
      from (
        select l.id,
          case l.kind
            -- F2-S07
            when 'rider_choice' then case when v_done then jsonb_strip_nulls(jsonb_build_object(
                'endedAs', 'delivered',
                'readyToPickupMin', case when v_ready is not null and v_picked is not null
                  then floor(extract(epoch from (v_picked - v_ready)) / 60)::int end,
                'pickupToDoorMin', case when v_picked is not null then floor(extract(epoch from (v_end - v_picked)) / 60)::int end,
                'late', case when v_promised is not null then v_end > v_promised end,
                'lateByMin', case when v_promised is null then null when v_end > v_promised
                  then floor(extract(epoch from (v_end - v_promised)) / 60)::int else 0 end,
                'riderKept', case when new.rider_id is not null
                  then coalesce(jsonb_typeof(l.chose -> 'riderId') = 'string' and l.chose ->> 'riderId' = new.rider_id::text, false) end))
              else jsonb_strip_nulls(jsonb_build_object('endedAs', 'cancelled', 'cancelledBy', new.cancelled_by)) end
            -- F2-S09
            when 'ready_time' then case
              when coalesce(jsonb_typeof(l.chose -> 'readyMin'), '') <> 'number' then null
              when v_ready is null then case when not v_done then '{"endedAs": "cancelled"}'::jsonb end
              when v_accepted is null then null
              else jsonb_build_object(
                'guessedMin', l.chose -> 'readyMin',
                'tookMin', floor(extract(epoch from (v_ready - v_accepted)) / 60)::int,
                'errorMin', floor(extract(epoch from (v_ready - v_accepted)) / 60)::int - (l.chose ->> 'readyMin')::numeric) end
          end as o
        from decision_lines l
       where l.order_id = new.id and l.kind in ('rider_choice', 'ready_time') and l.outcome is null and l.at <= v_end
      ) x
     where d.id = x.id and x.o is not null;

    -- F2-S08: promise and kitchen_pick share orderEndOutcome. One update for both kinds.
    update decision_lines d set outcome = case when v_done then jsonb_strip_nulls(jsonb_build_object(
          'endedAs', 'delivered',
          'promisedMin', case when v_promised is not null then floor(extract(epoch from (v_promised - v_placed)) / 60)::int end,
          'tookMin', floor(extract(epoch from (v_end - v_placed)) / 60)::int,
          'late', case when v_promised is not null then v_end > v_promised end,
          'lateByMin', case when v_promised is null then null when v_end > v_promised
            then floor(extract(epoch from (v_end - v_promised)) / 60)::int else 0 end))
        else jsonb_strip_nulls(jsonb_build_object(
          'endedAs', 'cancelled', 'cancelledBy', new.cancelled_by,
          'afterMin', floor(extract(epoch from (v_end - v_placed)) / 60)::int)) end,
        outcome_at = v_end
     where d.order_id = new.id and d.kind in ('promise', 'kitchen_pick') and d.outcome is null and d.at <= v_end;
  exception when others then null;  -- the delivery or the cancel always goes through
  end;
  return new;
end $$;
revoke all on function decision_lines_fill_outcome() from public, anon, authenticated;

drop trigger if exists decision_lines_fill_outcome on orders;
create trigger decision_lines_fill_outcome
  after update of status on orders
  for each row
  when (new.status in ('delivered', 'cancelled') and old.status is distinct from new.status)
  execute function decision_lines_fill_outcome();

-- undo: drop trigger if exists decision_lines_fill_outcome on orders;
-- undo: drop function if exists decision_lines_fill_outcome();
