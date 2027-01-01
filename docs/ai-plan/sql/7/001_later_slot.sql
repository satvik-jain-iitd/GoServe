-- Epic 7, story 7-S13: adds a later slot to an order.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it changes: one new column orders.deliver_from (timestamptz, may be empty) and one new before-insert trigger.
--   Additive only. add column if not exists, nullable, no default. An empty value means "now", as today.
--   Today's apps send no deliver_from, so the trigger returns at once and nothing changes for them.
-- What it does not change: orders_zone_guard, orders_promise, place_order_v2, the orders web function or dispatch.
--   Those are the web app's own code (architecture.md 3.3). Letting a later-slot order past a closed zone,
--   and keeping it from dispatch until its rider-from time, are asked in docs/ai-plan/7-web-ask.md (story 7-S21).
-- The guard refuses with 'slot_not_open' when the slot start is:
--   under 30 minutes ahead (minLeadMinutes 45 less placeGraceMinutes 15, the time spent at checkout),
--   over 90 minutes ahead (reachMinutes), not on a half hour in India time (slotMinutes 30),
--   or outside the kitchen's hours (kitchen_open_now at the start and at the last minute of the slot).
-- Numbers: the newest params row session 'global', key 'nudge', kitchen_id null, with the same field names as
--   NudgeParams (minLeadMinutes, placeGraceMinutes, reachMinutes, slotMinutes). No such row on the web today,
--   so the defaults 45, 15, 90 and 30 hold. They are the same as NUDGE_PARAMS (packages/brain/src/nudge.params.ts:12-15).
-- Who writes deliver_from: the order insert (a later web place_order version, asked in 7-S21). Who reads: kitchen, rider, admin, as orders today.
-- Personal data: none. deliver_from is a time. No name, phone or address.
-- Order of triggers: Postgres runs before-insert triggers in name order. orders_later_slot_guard runs after
--   orders_delivered_at and before orders_promise and orders_zone_guard.
-- Web refs (origin/main d7bd1305):
--   orders table (id, kitchen_id, created_at): app/supabase/migrations/0001_schema.sql:19-31.
--   kitchen_open_now(open, active, opens_at, closes_at, at): app/supabase/migrations/0041_kitchen_hours.sql:6-14.
--   kitchens.open, kitchens.active: app/supabase/migrations/0013_city_model.sql:8-9. opens_at, closes_at: 0019_kitchen_controls.sql:4.
--   params table: app/supabase/migrations/0001_schema.sql:65-74. kitchen_id may be null: 0024_pilot_numbers.sql:88.
--   orders_zone_guard, not changed: app/supabase/migrations/0032_dispatch_batch.sql:282-291.
--   orders_promise, not changed: supabase/migrations/20261028030000_on_time_promise.sql:18-25.
--   orders_delivered_at, not changed: supabase/migrations/20261114090000_rider_change_paid.sql:11-12.
--   The same add-column-if-not-exists, drop-then-create-trigger shape: 20261114090000_rider_change_paid.sql:3-12.

alter table orders add column if not exists deliver_from timestamptz;
comment on column orders.deliver_from is
  'Start of the later 30-minute slot the customer chose (7-S13). Null means now, as today.';

create or replace function orders_later_slot_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb;
  v_lead integer;
  v_reach integer;
  v_slot integer;
  v_ahead numeric;
  v_ist timestamp;
begin
  if new.deliver_from is null then
    return new;   -- an order for now: nothing changes
  end if;
  select value into p from params
   where session_id = 'global' and key = 'nudge' and kitchen_id is null
   order by version desc limit 1;
  v_lead  := coalesce((p ->> 'minLeadMinutes')::integer, 45) - coalesce((p ->> 'placeGraceMinutes')::integer, 15);
  v_reach := coalesce((p ->> 'reachMinutes')::integer, 90);
  v_slot  := coalesce((p ->> 'slotMinutes')::integer, 30);
  v_ahead := extract(epoch from (new.deliver_from - now())) / 60;
  v_ist   := new.deliver_from at time zone 'Asia/Kolkata';
  if v_ahead < v_lead or v_ahead > v_reach
     or (extract(hour from v_ist) * 60 + extract(minute from v_ist))::integer % v_slot <> 0
     or extract(second from v_ist) <> 0
     or not exists (
       select 1 from kitchens k
        where k.id = new.kitchen_id
          and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, new.deliver_from)
          and kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, new.deliver_from + make_interval(mins => v_slot - 1))
     ) then
    raise exception 'slot_not_open';
  end if;
  return new;
end $$;
revoke all on function orders_later_slot_guard() from public, anon, authenticated;

-- Fires before orders_zone_guard (Postgres runs before-triggers in name order).
drop trigger if exists orders_later_slot_guard on orders;
create trigger orders_later_slot_guard before insert on orders for each row execute function orders_later_slot_guard();

-- undo:
-- drop trigger if exists orders_later_slot_guard on orders;
-- drop function if exists orders_later_slot_guard();
-- alter table orders drop column if exists deliver_from;
