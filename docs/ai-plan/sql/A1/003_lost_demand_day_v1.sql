-- Epic A1, story A1-S21: lost_demand_day_v1, one admin-only function that reads one India day of lost_demand lines.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- F6 sets how long a row is kept.
-- What it does: given a day (and a kitchen if you want one), it answers that day's lines, oldest first.
-- Who may call: only an admin (is_admin()). Anyone else gets the error not_allowed.
-- Who reads the table: still no app. This function reads it as its owner (security definer).
-- Who writes: nothing here. It only reads.
-- Personal data (F6): the login id never leaves. The answer has `who`, the first 12 signs of md5(user_id), to count repeat people.
-- The answer also has the pin and the dishes, the same as the table. No name, no phone, no address.
-- Partner files: 001_lost_demand.sql (A1-S11, the table) and 002 (A1, the add function).
-- Web refs (origin/main d7bd1305):
--   is_admin() is made in supabase/migrations/20261108100000_owner_admin.sql:7 (first app/supabase/migrations/0013_city_model.sql:26),
--   and used for admin reads in app/supabase/migrations/0013_city_model.sql:110.
--   The same admin check in a function: supabase/migrations/20261110120000_kitchen_turn_on.sql:24.
--   India day by 'Asia/Kolkata': app/supabase/migrations/0017_day_numbers.sql:5.
--   No lost_demand name exists on the web.

create or replace function lost_demand_day_v1(p_day date, p_kitchen uuid default null)
returns table (id bigint, kind text, stage text, kitchen_id uuid, dishes jsonb, pin text, at timestamptz, who text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not is_admin() then raise exception 'not_allowed'; end if;
  return query
  select l.id, l.kind, l.stage, l.kitchen_id, l.dishes, l.pin, l.at, left(md5(l.user_id::text), 12)
  from lost_demand l
  where l.at >= p_day::timestamp at time zone 'Asia/Kolkata'
    and l.at < (p_day + 1)::timestamp at time zone 'Asia/Kolkata'
    and (p_kitchen is null or l.kitchen_id = p_kitchen)
  order by l.at;
end;
$$;

revoke all on function lost_demand_day_v1(date, uuid) from public, anon;
grant execute on function lost_demand_day_v1(date, uuid) to authenticated;

-- undo:
-- drop function if exists lost_demand_day_v1(date, uuid);
