-- Story 12-S17: epic 12, one private bucket for bag photos.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it does: adds one Storage bucket 'pack' with public false, and two rules on storage.objects.
-- 'menu' and 'upi-qr' are public; this one is not. It does not touch either of them.
-- Links to a photo are signed for 600 seconds by the app (12-S12). There is no public link.
-- Object names are the path packPathOf makes (12-S02): pack/<kitchen_id>/<day>/<order_id>-<n>.jpg.
--   So the kitchen id is part 2 of the name, and the name equals order_photos.path.
-- Who may add: kitchen staff (is_my_kitchen), only under pack/<their kitchen id>/.
-- Who may read: only when an order_photos row with that path is one the reader may see.
--   The subquery runs under the order_photos rules of 12-S10, so those rules decide (admin, own kitchen, own order).
-- Nobody may update or delete an object: no update rule and no delete rule.
-- No personal data: the name holds ids and a day only.
-- Partner files: 12/001_order_photos.sql (order_photos, apply it first), 12/003_pack_photo_mode.sql.
-- Web refs (platform_backend origin/main d7bd1305):
--   shape copied: app/supabase/migrations/0015_menu_storage.sql:2-5 (bucket insert, then storage.objects rules),
--     here with public false and the kitchen check in place of is_admin().
--   insert-only bucket rule: supabase/migrations/20261110150000_upi_qr.sql:11-14.
--   is_my_kitchen(uuid), false for null: app/supabase/migrations/0011_kitchen_staff.sql:14-17.

insert into storage.buckets (id, name, public) values ('pack', 'pack', false) on conflict (id) do nothing;
-- At most 3 MB a photo, the same as maxBytes in packPhoto.params.ts (owner, 12 Dec 2026).
update storage.buckets set file_size_limit = 3000000 where id = 'pack';

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'pack_kitchen_insert') then
    -- A bad kitchen part gives null, and is_my_kitchen(null) is false, so the add is refused, never an error.
    create policy pack_kitchen_insert on storage.objects for insert to authenticated
      with check (
        bucket_id = 'pack'
        and is_my_kitchen(case when split_part(name, '/', 1) = 'pack'
                                and split_part(name, '/', 2) ~ '^[0-9a-fA-F-]{36}$'
                               then split_part(name, '/', 2)::uuid end)
      );
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'pack_read') then
    create policy pack_read on storage.objects for select to authenticated
      using (bucket_id = 'pack' and exists (select 1 from order_photos p where p.path = objects.name));
  end if;
end $$;

-- undo:
-- drop policy if exists pack_read on storage.objects;
-- drop policy if exists pack_kitchen_insert on storage.objects;
-- delete from storage.buckets where id = 'pack' and not exists (select 1 from storage.objects where bucket_id = 'pack');
