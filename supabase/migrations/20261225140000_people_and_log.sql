-- The review of 24 Dec 2026, part 3: who may read a person, and who did what.
-- 1 A cook could read the name, number, address and place of every customer his kitchen ever had, though his screens show none of it. A rider kept them for ever too.
--   Now people are asked for by their own function: the customer, an admin, and the rider while the order runs and for 24 hours after. The new pages use it.
--   orders_hide_people(true) then takes these columns away from every app. It is run once, about a week after the new pages are live (an old page still open reads all columns and would show nothing).
-- 2 A cook could read a rider's number and last place long after the ride. A rider could change his own name and number. A rider who is offline has no place any more.
-- 3 Nobody could say who did it: order steps kept no person, and prices, hours, staff and admins were written without a trace. Now each step has its person, and each change by a person is one line in admin_log.
-- 4 Admins and staff were written straight into their tables, past the Google check. Now only through the functions that check.
-- 5 A customer who proved his number could type another one over it.

-- 1. People -------------------------------------------------------------------------------------------------------------------------------------------------------
alter table orders add column landmark text check (char_length(landmark) <= 120);   -- CR-0119: the rider reads it first, so the order keeps it apart from the address (place_order_v3)
create function order_people_v1(p_orders uuid[]) returns table (order_id uuid, customer_name text, customer_phone text, address text, landmark text, pin_code text, drop_lat double precision, drop_lng double precision, money_due_note text)
language sql stable security definer set search_path = public as $$
  select o.id, o.customer_name, o.customer_phone, o.address, o.landmark, o.pin_code, o.drop_lat, o.drop_lng, case when o.session_id = auth.uid()::text then null else o.money_due_note end
    from orders o
   where o.id = any (p_orders[1:200])
     and (o.session_id = auth.uid()::text or (select is_admin())
          or (o.rider_id = auth.uid() and (o.status not in ('delivered', 'cancelled') or o.updated_at > now() - interval '24 hours')))
$$;
revoke all on function order_people_v1(uuid[]) from public, anon;
grant execute on function order_people_v1(uuid[]) to authenticated;

create function orders_hide_people(p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
declare v_cols text;
begin
  if p_on then
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols from information_schema.columns
     where table_schema = 'public' and table_name = 'orders' and column_name not in ('customer_name', 'customer_phone', 'address', 'landmark', 'pin_code', 'drop_lat', 'drop_lng', 'money_due_note');
    revoke select on orders from anon, authenticated;
    execute format('grant select (%s) on orders to authenticated', v_cols);
    return 'hidden';
  end if;
  grant select on orders to authenticated;
  return 'shown';
end $$;
revoke all on function orders_hide_people(boolean) from public, anon, authenticated;
grant execute on function orders_hide_people(boolean) to service_role;

-- 2. Riders --------------------------------------------------------------------------------------------------------------------------------------------------------
create function rider_seen_by_me(p_rider uuid) returns boolean   -- the rider of a live order of my kitchen, or one who still holds its cash
language sql stable security definer set search_path = public as $$
  select exists (select 1 from orders o join kitchen_staff s on s.kitchen_id = o.kitchen_id and s.user_id = auth.uid()
                  where o.rider_id = p_rider and (o.status not in ('delivered', 'cancelled') or (o.status = 'delivered' and o.cash_handed_at is null and o.paid_by = 'cash') or o.updated_at > now() - interval '24 hours'))
$$;
revoke all on function rider_seen_by_me(uuid) from public, anon;
grant execute on function rider_seen_by_me(uuid) to authenticated;
drop policy riders_staff_read on riders;
create policy riders_staff_read on riders for select to authenticated using (rider_seen_by_me(user_id));

revoke insert, update, delete, truncate on riders from anon, authenticated;
grant update (online, updated_at) on riders to authenticated;   -- the one thing he says himself

create function riders_place_goes() returns trigger   -- offline: at once no place, unless he still carries food
language plpgsql security definer set search_path = public as $$
begin
  if old.online and not new.online and not exists (select 1 from orders where rider_id = new.user_id and status in ('ready', 'out_for_delivery')) then
    new.lat := null; new.lng := null; new.located_at := null;
  end if;
  return new;
end $$;
revoke all on function riders_place_goes() from public, anon, authenticated;
create trigger riders_place_goes before update of online on riders for each row execute function riders_place_goes();

-- 3. Who did it --------------------------------------------------------------------------------------------------------------------------------------------------
create function order_events_who() returns trigger
language plpgsql set search_path = public as $$
begin
  new.by_user := coalesce(new.by_user, auth.uid());
  return new;
end $$;
create trigger a_order_events_who before insert on order_events for each row execute function order_events_who();
revoke select on order_events from anon, authenticated;
grant select (id, order_id, kitchen_id, session_id, event, actor, created_at, reason) on order_events to authenticated;   -- which cook tapped is for the admin, not for the customer

create table admin_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who uuid not null,
  tbl text not null, what text not null, key text,
  was jsonb, is_now jsonb                       -- only what changed
);
create index admin_log_at on admin_log (at);
create index admin_log_key on admin_log (tbl, key, at);
alter table admin_log enable row level security;
revoke all on admin_log from public, anon, authenticated;
grant select on admin_log to authenticated;
create policy admin_log_admin on admin_log for select to authenticated using ((select is_admin()));

create function admin_log_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_was jsonb; v_now jsonb;
begin
  if auth.uid() is null then return null; end if;   -- our own jobs are no persons
  select jsonb_object_agg(e.key, e.value) into v_was from jsonb_each(o) e where e.key <> 'updated_at' and (n is null or n -> e.key is distinct from e.value);
  select jsonb_object_agg(e.key, e.value) into v_now from jsonb_each(n) e where e.key <> 'updated_at' and (o is null or o -> e.key is distinct from e.value);
  if v_was is null and v_now is null then return null; end if;
  insert into admin_log (who, tbl, what, key, was, is_now) values (auth.uid(), tg_table_name, lower(tg_op), coalesce(n, o) ->> coalesce(tg_argv[0], 'id'), v_was, v_now);
  return null;
end $$;
revoke all on function admin_log_row() from public, anon, authenticated;
do $$ declare r record; begin
  for r in select * from (values ('admins', 'user_id'), ('kitchen_staff', 'user_id'), ('staff_invites', 'email'), ('kitchens', 'id'), ('menu_items', 'id'), ('settings', 'name'), ('params', 'key'), ('app_photos', 'id'), ('refunds', 'id')) t(tbl, k) loop
    if to_regclass('public.' || r.tbl) is not null then
      execute format('create trigger zz_admin_log after insert or update or delete on %I for each row execute function admin_log_row(%L)', r.tbl, r.k);
    end if;
  end loop;
end $$;
-- A rider's own row changes with every place he sends: only his name, his number and his coming and going are written.
create trigger zz_admin_log_new after insert or delete on riders for each row execute function admin_log_row('user_id');
create trigger zz_admin_log after update on riders for each row when (old.name is distinct from new.name or old.phone is distinct from new.phone) execute function admin_log_row('user_id');

-- 4. Staff only through the functions that check ---------------------------------------------------------------------------------------------------------------
revoke insert, update, delete, truncate on admins, kitchen_staff, staff_invites from anon, authenticated;
-- And nobody writes an order, its steps or our logs from an app: row security refused it already, now the right is gone too.
revoke insert, update, delete, truncate on orders, order_events, decision_log, run_log, rider_pings, params, session_links, zone_state, feedback, dish_photos, option_groups, options, pin_points from anon, authenticated;
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- 5. A proved number stays the proved one ------------------------------------------------------------------------------------------------------------------------
create function customers_true_phone() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_true text;
begin
  select right(regexp_replace(phone, '\D', '', 'g'), 10) into v_true from auth.users where id = new.user_id and phone_confirmed_at is not null and coalesce(phone, '') <> '';
  if v_true ~ '^[6-9][0-9]{9}$' then new.phone := v_true; end if;
  return new;
end $$;
revoke all on function customers_true_phone() from public, anon, authenticated;
create trigger customers_true_phone before insert or update on customers for each row execute function customers_true_phone();
