-- Story A3-S17 (epic A3): the admin's read of door rows.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Apply it together with 001_door_rows.sql and 002_door_rows_keep.sql.
-- What it does: door_rows_v1(p_from) gives the door rows delivered at or after p_from.
-- It answers order_id, customer_key, pin_lat, pin_lng, fixes, arriving_at, delivered_at.
-- These match doorRowOf in packages/api-client/src/brain/doorRows.ts (A3-S12) word for word.
-- customer_key is md5 of the order's session_id. The session_id itself is never in the answer.
-- Who may call: admins only. The first line of the body checks is_admin().
-- Execute goes to authenticated only. Nobody writes through this function.
-- Personal data (F6): the pin and the pings are places, so this is personal data. F6 decides how long rows stay.
-- No name, phone or address column is in the answer.
-- Web refs (origin/main d7bd1305):
--   is_admin(): app/supabase/migrations/0013_city_model.sql:26-31.
--   admin read shape (stable, security definer, the is_admin() line): supabase/migrations/20261124100000_order_stage_minutes.sql:3-8.
--   orders.session_id: app/supabase/migrations/0001_schema.sql:22.
--   door_rows: 001_door_rows.sql (this epic, not on the web).

create or replace function door_rows_v1(p_from timestamptz)
returns table (order_id uuid, customer_key text, pin_lat double precision, pin_lng double precision,
               fixes jsonb, arriving_at timestamptz, delivered_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
  select d.order_id, md5(o.session_id), d.pin_lat, d.pin_lng, d.fixes, d.arriving_at, d.delivered_at
    from door_rows d
    join orders o on o.id = d.order_id
   where d.delivered_at >= p_from
   order by d.delivered_at desc;
end $$;
revoke all on function door_rows_v1(timestamptz) from public, anon;
grant execute on function door_rows_v1(timestamptz) to authenticated;

-- undo: drop function if exists door_rows_v1(timestamptz);
