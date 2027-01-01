-- Epic 7, story 7-S25: how many later orders each coming slot of a kitchen holds.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it adds: one read-only function later_slot_counts_v1(p_kitchen uuid).
--   It returns one row per later slot: slot_from (the slot start) and booked (how many orders).
--   It counts orders of that kitchen with deliver_from from now to now plus 120 minutes, not cancelled.
--   It changes no table and no web function.
-- Slots: the guard in 001 lets deliver_from only be a half hour in India time (slotMinutes 30),
--   so each deliver_from is already a slot start. Grouping by deliver_from groups by slot. No more slot math here.
-- Window: 120 minutes, as the story says. That is more than reachMinutes (90) of 001, so no slot the rule offers is missed.
-- Who may call: any signed-in user (authenticated). The first check refuses a caller with no auth.uid().
--   anon and public may not call it. Who reads: the customer app (story 7-S26), for the nudge rule.
-- Personal data: none. It returns counts only. No order id, no customer, no name, phone or address.
--   It is security definer so a customer can count orders that are not theirs, and see nothing else of them.
-- Partner files: docs/ai-plan/sql/7/001_later_slot.sql (orders.deliver_from and its guard).
-- Web refs (origin/main d7bd1305):
--   orders table (id, kitchen_id, status): app/supabase/migrations/0001_schema.sql:19-31.
--   status 'cancelled': app/supabase/migrations/0013_city_model.sql:44-45.
--   The auth.uid() is null check: app/supabase/migrations/0006_demo_sessions.sql:30.
--   The grant to authenticated: app/supabase/migrations/0006_demo_sessions.sql:39.
--   later_slot_counts_v1 does not exist on the web.

create or replace function later_slot_counts_v1(p_kitchen uuid)
returns table (slot_from timestamptz, booked integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not_allowed';
  end if;
  return query
    select o.deliver_from, count(*)::integer
      from orders o
     where o.kitchen_id = p_kitchen and o.status <> 'cancelled' and o.deliver_from >= now() and o.deliver_from < now() + interval '120 minutes'
     group by o.deliver_from
     order by o.deliver_from;
end $$;
revoke all on function later_slot_counts_v1(uuid) from public, anon;
grant execute on function later_slot_counts_v1(uuid) to authenticated;

-- undo:
-- drop function if exists later_slot_counts_v1(uuid);
