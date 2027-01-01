-- Epic 9, story 9-S21: who asked before a new kitchen opened, and who ordered in its first 30 days.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- F6 must agree first: this joins a person's ask to that same person's order, by the `who` code.
-- Only useful after the next kitchen opens. Until then it gives no rows.
-- What it does: next_kitchen_first_orders_v1(p_kitchen) gives rows of (what, who, at).
--   One 'open' row: the open day, the first kitchen_active_log row with active true. No open day gives no rows.
--   'ask' rows: area_requests at a pin in the kitchen's pin_codes, made before the open day.
--   'order' rows: orders of that kitchen made in [open day, open day + 30 days).
-- The rate itself is worked out by packages/brain/src/nextKitchenOwnRate.ts (9-S09, NextKitchenOwnRateSeen).
-- A kitchen made active with no kitchen_active_log row has no open day here, so it gives no rows.
-- Who may call: admins only. Anyone else gets 'not_allowed'. Nobody reads the tables directly.
-- Personal data (F6): `who` is left(md5(id::text), 12), as A1 does. No user id, phone, name, address, pin, lat or lng leaves.
--   The owner reads counts only: asked, ordered, and the rate.
-- Story name changed: orders has no user_id. It has session_id, the login's user id as text,
--   so left(md5(session_id), 12) equals left(md5(user_id::text), 12) for the same person (as A1-S22 does).
-- Partner files: docs/ai-plan/sql/9/001_next_kitchen_demand_v1.sql (9-S14, same admin-only shape);
--   docs/ai-plan/sql/A1/003_lost_demand_day_v1.sql and 004_lost_demand_orders_day_v1.sql (the md5 who code).
-- Web refs (origin/main d7bd1305): kitchen_active_log (kitchen_id, active, at),
--   supabase/migrations/20261110120000_kitchen_turn_on.sql:5-12; area_requests (user_id, pin, created_at),
--   supabase/migrations/20261108230000_area_requests.sql:3-11; kitchens.pin_codes, app/supabase/migrations/0013_city_model.sql:7;
--   orders (kitchen_id, session_id, created_at), app/supabase/migrations/0001_schema.sql:19-31;
--   session_id = auth.uid()::text, app/supabase/migrations/0002_rls_realtime_menu.sql:17;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21.
--   No next_kitchen_first_orders_v1 name exists on the web.

create or replace function next_kitchen_first_orders_v1(p_kitchen uuid)
returns table (what text, who text, at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_open timestamptz;
begin
  if not is_admin() then raise exception 'not_allowed'; end if;
  select min(l.at) into v_open
  from kitchen_active_log l
  where l.kitchen_id = p_kitchen and l.active;
  if v_open is null then return; end if;
  return query
    select 'open'::text, null::text, v_open
    union all
    select 'ask', left(md5(a.user_id::text), 12), a.created_at
    from area_requests a
    where a.created_at < v_open
      and a.pin = any (select unnest(k.pin_codes) from kitchens k where k.id = p_kitchen)
    union all
    select 'order', left(md5(o.session_id::text), 12), o.created_at
    from orders o
    where o.kitchen_id = p_kitchen
      and o.created_at >= v_open
      and o.created_at < v_open + interval '30 days'
    order by 3;
end $$;
revoke all on function next_kitchen_first_orders_v1(uuid) from public, anon;
grant execute on function next_kitchen_first_orders_v1(uuid) to authenticated;

-- undo: drop function if exists next_kitchen_first_orders_v1(uuid);
