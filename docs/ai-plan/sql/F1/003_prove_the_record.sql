-- Story F1-S16: prove the change record with real taps. Read-only: every line is a select.
-- Test server only (tmxyiz). Run after 001_state_changes.sql and 002_shown_times.sql are applied.
-- Set the psql variables first: kitchen_id, tap_at, dish_id, rider_id, order_id, since (the time the taps began).
-- Checks 1 to 4 run as an admin. Check 5 runs in a signed-in customer's session that is not an admin.
-- Paste each count into the story's PR. The rider lines of check 3 go into changeSpans (F1-S04): 1 span of 150 minutes.

-- check 1: staff turn kitchen k1 off at 13:05, then set off again.
-- expect: 1 (thing kitchen, field open, old true, new false, by_role staff, at inside 5 s of the tap)
select count(*) from state_changes
where thing = 'kitchen' and thing_id = :'kitchen_id' and field = 'open' and at >= :'since'
  and old_value = 'true'::jsonb and new_value = 'false'::jsonb and by_role = 'staff'
  and abs(extract(epoch from at - :'tap_at'::timestamptz)) <= 5;
-- expect: 1 (setting it off again adds no line)
select count(*) from state_changes where thing = 'kitchen' and thing_id = :'kitchen_id' and field = 'open' and at >= :'since';

-- check 2: an admin sets dish d1 from 12000 to 13000 paise, then the kitchen marks it sold out.
-- expect: 2 (one 'price_paise' line 12000 to 13000, one 'available' line true to false)
select field, old_value, new_value, by_role from state_changes
where thing = 'dish' and thing_id = :'dish_id' and at >= :'since'
  and ((field = 'price_paise' and old_value = '12000'::jsonb and new_value = '13000'::jsonb)
    or (field = 'available' and old_value = 'true'::jsonb and new_value = 'false'::jsonb))
order by at;

-- check 3: rider r1 goes online at 12:00 and offline at 14:30.
-- expect: 2 (new true, then new false; feed them to changeSpans for 1 span of 150 minutes)
select new_value, at from state_changes
where thing = 'rider' and thing_id = :'rider_id' and field = 'online' and at >= :'since'
order by at;

-- check 4: a live order's eta_lo_min goes from 25 to 22; then a rider ping changes no number.
-- expect: 1 (one line with lo_min 22; the ping adds none)
select count(*) from shown_times where order_id = :'order_id' and at >= :'since' and lo_min = 22;
-- expect: 0 (two lines in a row with the same numbers would mean a ping wrote a line)
select count(*) from (
  select lo_min, hi_min, floor_min, late, status,
         lag(lo_min) over w as p_lo, lag(hi_min) over w as p_hi, lag(floor_min) over w as p_floor,
         lag(late) over w as p_late, lag(status) over w as p_status
  from shown_times where order_id = :'order_id' and at >= :'since' window w as (order by at, id)
) s
where (lo_min, hi_min, floor_min, late, status) is not distinct from (p_lo, p_hi, p_floor, p_late, p_status);

-- check 5: in a signed-in customer's session, not an admin.
-- expect: 0 rows seen, and is_customer true
select (select count(*) from state_changes) + (select count(*) from shown_times) as rows_seen, not is_admin() as is_customer;
