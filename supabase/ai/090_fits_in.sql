-- Stage 9, web: where the AI part's own files meet what this app already has. Laid after them, before our own (100 and up). Can run again and again.
-- Undo: nothing to undo by itself; it goes with the AI part's tables.

-- 1. A policy on storage.objects that looks into another table makes every upload to order-photos fail ("infinite recursion"), because that one counts its own pictures. The same question, asked through a function.
create or replace function pack_photo_seen(p_name text) returns boolean language plpgsql stable set search_path = public as $$ begin return exists (select 1 from order_photos p where p.path = p_name); end $$;
revoke all on function pack_photo_seen(text) from public, anon; grant execute on function pack_photo_seen(text) to authenticated;
drop policy if exists pack_read on storage.objects;
create policy pack_read on storage.objects for select to authenticated using (bucket_id = 'pack' and pack_photo_seen(name));

-- 2. A kitchen or a dish that is taken away takes its cook cards, counts and lists along, like everything else that hangs on it.
do $$ declare c record; begin
  for c in select x.conname, x.conrelid::regclass as t, pg_get_constraintdef(x.oid) as def from pg_constraint x where x.contype = 'f' and x.confdeltype = 'a' and x.confrelid in ('kitchens'::regclass, 'menu_items'::regclass)
      and x.conrelid::regclass::text in ('dish_cook_cards', 'kitchen_cook_limits', 'dish_recipe_lines', 'dish_day_counts', 'voice_lines', 'kitchen_vendors', 'kitchen_purchases', 'kitchen_stock_counts', 'kitchen_staff_shifts', 'kitchen_items') loop
    execute format('alter table %s drop constraint %I, add constraint %I %s on delete cascade', c.t, c.conname, c.conname, c.def);
  end loop; end $$;

-- 3. Only the status of an order is closed to the server's own key; a new column is open like the others.
grant update (deliver_from) on orders to service_role;

-- 4. The morning line to the owner is sent by this app's own notices (NOTN-022, 8 in the morning). The copied file F5/001 also queues a row each morning for a sender that does not exist: that job is taken away, so one thing tells him, not two. Its table and function stay.
select cron.unschedule(jobid) from cron.job where jobname = 'goserve-morning-brief';
