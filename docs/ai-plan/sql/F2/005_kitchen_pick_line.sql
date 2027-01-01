-- Story F2-S19: the kitchen pick leaves a line. Each placed order writes one kitchen_pick line in decision_lines.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Epic F2. What it adds: one settings row (params key kitchen_pick, version 1) and one after insert trigger on orders.
-- The line says which kitchens could have served the order (pin listed or drop point inside the radius),
-- how far each one was, its radius, open or not, listed or not, and which kitchen the order went to.
-- seen = { pinCode, kitchens: [{ id, metres, radiusM, open, listed }] }, nearest first. chose = { kitchenId }.
-- rule_version = 'kitchen_pin_or_radius@' || the newest version of the kitchen_pick params row (1 today).
-- id = 'kitchen_pick:<order id>:<created_at ISO UTC>', so the same order never gets two lines.
-- Who calls: no one. The trigger function runs only from the trigger, as the server. A trigger cannot be called by hand.
-- Who reads: an admin only, through decision_lines (F2-S16). Who writes: this trigger only.
-- The order always goes through: the write sits in an `exception when others then null` block.
-- Personal data: it reads orders.drop_lat and orders.drop_lng only to work out metres, the way kitchen_serves does.
--   No lat, lng, address, name or phone goes into the line, only the pin code and metres (F2-S05 words).
--   Personal data: F6 must agree to this join before apply.
-- Partner files: docs/ai-plan/sql/F2/001_decision_lines.sql (F2-S16, the table; apply it first).
--   packages/brain/src/diaryGuard.ts (F2-S05) checks the keys; packages/brain/src/diary.ts has the kind kitchen_pick.
-- Web refs (origin/main d7bd1305):
--   kitchen_serves (pin list or radius, the metres formula), supabase/migrations/20261109110000_kitchen_serves.sql:4-15;
--   orders insert of place_order_v2 (pin_code, drop_lat, drop_lng), supabase/migrations/20261109110000_kitchen_serves.sql:104;
--     newest place_order_v2, supabase/migrations/20261115120000_order_needs_point.sql:73 (same kitchen_serves check);
--   params table, app/supabase/migrations/0001_schema.sql:65-74; kitchen_id may be null, app/supabase/migrations/0024_pilot_numbers.sql:89;
--   the `insert into params ... where not exists` style, supabase/migrations/20261028030000_on_time_promise.sql:4-6;
--   kitchens lat, lng, pin_codes, open, active, app/supabase/migrations/0013_city_model.sql:6-9;
--   kitchens opens_at, closes_at, app/supabase/migrations/0019_kitchen_controls.sql:4;
--   kitchens radius_m, supabase/migrations/20261027150000_serviceability.sql:4;
--   kitchen_open_now, app/supabase/migrations/0041_kitchen_hours.sql:6;
--   orders pin_code, app/supabase/migrations/0013_city_model.sql:41; orders drop_lat, drop_lng,
--     supabase/migrations/20261106120000_kitchen_location_drop_point.sql:5-6;
--   the after insert trigger on orders style, supabase/migrations/20261027200000_order_tracking.sql:55.

-- The settings row. A change is a new version, never an edit (no update, no delete here).
insert into params (kitchen_id, session_id, key, value, version)
select null, 'global', 'kitchen_pick', '{"rule": "pin_or_radius"}'::jsonb, 1
where not exists (select 1 from params where session_id = 'global' and key = 'kitchen_pick');

create or replace function kitchen_pick_line() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_version integer;
  v_kitchens jsonb;
begin
  begin
    select coalesce((select version from params where session_id = 'global' and key = 'kitchen_pick' and kitchen_id is null
                     order by version desc limit 1), 1) into v_version;

    -- metres: the same haversine as kitchen_serves. The drop point is read here and kept nowhere.
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', x.id, 'metres', x.metres, 'radiusM', x.radius_m, 'open', x.open_now, 'listed', x.listed)
             order by x.metres nulls last, x.id), '[]'::jsonb)
      into v_kitchens
      from (
        select k.id, k.radius_m,
               kitchen_open_now(k.open, k.active, k.opens_at, k.closes_at, new.created_at) as open_now,
               (new.pin_code is not null and new.pin_code = any (k.pin_codes)) as listed,
               case when new.drop_lat is not null and new.drop_lng is not null and k.lat is not null and k.lng is not null
                 then round(2 * 6371008.8 * asin(sqrt(least(1.0,
                        power(sin(radians(k.lat - new.drop_lat) / 2), 2)
                        + cos(radians(new.drop_lat)) * cos(radians(k.lat)) * power(sin(radians(k.lng - new.drop_lng) / 2), 2)))))::integer
               end as metres
          from kitchens k
         where k.active or k.id = new.kitchen_id
      ) x
     where x.listed or x.metres <= x.radius_m or x.id = new.kitchen_id;

    insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose)
    values (
      'kitchen_pick:' || new.id || ':' || to_char(new.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'kitchen_pick', new.created_at, new.id, new.kitchen_id,
      jsonb_build_object('pinCode', new.pin_code, 'kitchens', v_kitchens),
      'kitchen_pin_or_radius@' || v_version,
      jsonb_build_object('kitchenId', new.kitchen_id))
    on conflict (id) do nothing;
  exception when others then null;  -- the line is a diary, never a gate: the order always goes through
  end;
  return new;
end $$;
revoke all on function kitchen_pick_line() from public, anon, authenticated;

drop trigger if exists orders_kitchen_pick_line on orders;
create trigger orders_kitchen_pick_line
  after insert on orders
  for each row execute function kitchen_pick_line();

-- undo: drop trigger if exists orders_kitchen_pick_line on orders;
-- undo: drop function if exists kitchen_pick_line();
-- undo: the params row kitchen_pick stays (no delete). Lines already written stay in decision_lines.
