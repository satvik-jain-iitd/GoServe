-- Epic 2, story 2-S15: save the ready-time guess at the Accept tap, as one diary line.
-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: ready_guess_on_accept_v1(), a trigger function, and the trigger ready_guess_on_accept
--   after insert on order_events, only for the event 'order.accepted'.
-- Each Accept writes one decision_lines row of kind 'ready_time', id 'ready_time:<order id>'.
--   A second Accept of the same order writes nothing new (on conflict (id) do nothing).
-- Shadow only. It changes no time a customer, kitchen or rider sees. It writes only to decision_lines.
-- It mirrors the TypeScript in packages/brain/src:
--   seen   = readyTimeSeen (2-S06): the same ten keys; onStove as readyTimeOnStove (2-S02),
--            itemCount and lineCount as readReadyTimeHistory (api-client, 2-S03), the median from ready_median_v1 (2-S18);
--   chose  = readyTimeFixed (2-S07): readyMin = kitchens.prep_minutes, rule version ready_fixed@1;
--   shadow = readyTimeMedianGuess (2-S08), adviser ready_median version 1; none when the median is from 'default'.
--   readyAt as readyTimeAt: Accept time in whole ms plus minutes x 60000, cut to whole ms, ISO form "...000Z".
--   The golden set (2-S13) is the check: the same orders give the same seen, chose and shadow.
-- It writes no outcome. F2-S20 (docs/ai-plan/sql/F2/006_outcome_fill.sql) fills guessedMin, tookMin
--   and errorMin (F2-S09) when the order ends.
-- All the work sits in one block that catches every error and only raises a warning.
--   A failed guess can never stop an Accept tap or a Ready tap.
-- Who may call: no one directly. A trigger function cannot be called by hand; the trigger runs it for each
--   order_events insert, which the web's own functions already guard. Execute is revoked from public, anon, authenticated.
-- Who writes: this function, as its owner (security definer), into decision_lines only. Who reads: as F2-S16 (admin only).
-- Personal data (F6): ids, times and counts only. Nothing that names or places a person is read or written.
-- Partner files: docs/ai-plan/sql/2/001_ready_median_v1.sql (ready_median_v1),
--   docs/ai-plan/sql/F2/001_decision_lines.sql (decision_lines, kind 'ready_time', its guard trigger allows inserts).
-- Web refs (origin/main d7bd1305):
--   order_events (order_id, kitchen_id, event, created_at), app/supabase/migrations/0001_schema.sql:34-42;
--   order_events rows are frozen, so each Accept is seen once, app/supabase/migrations/0001_schema.sql:93-99;
--   the Accept event 'order.accepted' is inserted by a server function, app/supabase/migrations/0003_order_functions.sql:68,85;
--   'order.cancelled', app/supabase/migrations/0013_city_model.sql:89; 'order.ready', 0003_order_functions.sql:70;
--   orders.items (jsonb lines with 'qty'), app/supabase/migrations/0001_schema.sql:26, 0003_order_functions.sql:43;
--   kitchens.prep_minutes (0 to 180), supabase/migrations/20261027150000_serviceability.sql:5.

-- The on-stove count reads one kitchen's Accept, Ready and Cancel events on every Accept.
-- This index keeps that read short, so the Accept tap does not slow down as the table grows. It changes no row.
create index if not exists order_events_kitchen_event_at on order_events (kitchen_id, event, created_at);

create or replace function ready_guess_on_accept_v1() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_fixed integer; v_items numeric; v_lines integer; v_on_stove integer; v_median jsonb;
        v_now_ms numeric; v_seen jsonb; v_chose jsonb; v_shadow jsonb;
begin
  begin
    select prep_minutes into v_fixed from kitchens where id = new.kitchen_id;
    -- as readyTimeSeen: no line when the fixed minutes are not a whole number from 0 to 180
    if v_fixed is null or v_fixed not between 0 and 180 then return null; end if;

    -- as readReadyTimeHistory: itemCount = sum of Number(qty) || 0, lineCount = the number of lines
    select coalesce(sum(case when x ->> 'qty' ~ '^-?[0-9]+(\.[0-9]+)?$' then (x ->> 'qty')::numeric else 0 end), 0),
           count(x)
      into v_items, v_lines
      from orders o
      left join lateral jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) x on true
     where o.id = new.order_id;

    -- as readyTimeOnStove: the first Accept, Ready and Cancel of each order; accepted before now (not at it),
    -- not Ready and not cancelled by now.
    -- Reads all of the kitchen's events, as the replay does; the index above keeps it short.
    select count(*) into v_on_stove from (
      select min(created_at) filter (where event = 'order.accepted') as acc,
             min(created_at) filter (where event = 'order.ready') as rdy,
             min(created_at) filter (where event = 'order.cancelled') as cnl
        from order_events
       where kitchen_id = new.kitchen_id and event in ('order.accepted', 'order.ready', 'order.cancelled')
       group by order_id
    ) h
    where h.acc < new.created_at
      and (h.rdy is null or h.rdy > new.created_at)
      and (h.cnl is null or h.cnl > new.created_at);

    v_median := ready_median_v1(new.kitchen_id, new.created_at);
    v_now_ms := floor(extract(epoch from new.created_at) * 1000);   -- Date.parse keeps whole ms

    v_seen := jsonb_build_object(
      'now', to_char(to_timestamp(v_now_ms / 1000) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'kitchenId', new.kitchen_id, 'orderId', new.order_id,
      'hourIst', extract(hour from new.created_at at time zone 'Asia/Kolkata')::integer,
      'weekday', extract(dow from new.created_at at time zone 'Asia/Kolkata')::integer,   -- 0 is Sunday, as istWeekdayOf
      'itemCount', v_items, 'lineCount', v_lines, 'onStove', v_on_stove,
      'fixedPrepMin', v_fixed, 'median', v_median);

    v_chose := jsonb_build_object('readyMin', v_fixed,
      'readyAt', to_char(to_timestamp(floor(v_now_ms + v_fixed * 60000) / 1000) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

    if v_median ->> 'from' = 'default' then
      v_shadow := null;
    else
      v_shadow := jsonb_build_object('adviser', 'ready_median', 'version', '1', 'ms', 0,
        'chose', jsonb_build_object('readyMin', v_median -> 'minutes', 'status', 'ok',
          'readyAt', to_char(to_timestamp(floor(v_now_ms + (v_median ->> 'minutes')::numeric * 60000) / 1000) at time zone 'UTC',
                             'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')));
    end if;

    insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose, shadow)
    values ('ready_time:' || new.order_id, 'ready_time', new.created_at, new.order_id, new.kitchen_id,
            v_seen, 'ready_fixed@1', v_chose, v_shadow)
    on conflict (id) do nothing;
  exception when others then
    raise warning 'ready_guess_on_accept_v1: no guess saved for order %: %', new.order_id, sqlerrm;
  end;
  return null;
end $$;

revoke all on function ready_guess_on_accept_v1() from public, anon, authenticated;

create or replace trigger ready_guess_on_accept
  after insert on order_events
  for each row when (new.event = 'order.accepted')
  execute function ready_guess_on_accept_v1();

-- undo: drop trigger if exists ready_guess_on_accept on order_events; drop function if exists ready_guess_on_accept_v1();
-- undo: drop index if exists order_events_kitchen_event_at;
