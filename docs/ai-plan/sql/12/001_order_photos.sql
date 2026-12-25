-- Story 12-S10: epic 12, one table for packed-bag photo records.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one row per packed-bag photo, or per Skip (no photo, path is null).
-- The shape matches packages/brain/src/packPhoto.ts (12-S01, PackPhoto, version 'pack_photo_record@1').
-- The path is the one packPathOf makes: pack/<kitchen_id>/<day>/<order_id>-<n>.jpg.
-- It makes no bucket. The private photo store is 12-S17.
-- Who writes: the staff of the order's own kitchen (is_my_kitchen), role 'kitchen' only.
-- A rider insert rule is left out tonight. Role 'rider' is in the shape for later; a later file adds its rule.
-- Who reads: an admin reads all; kitchen staff read their own kitchen's rows;
-- a customer reads only the rows of their own order (orders.session_id = auth.uid()::text).
-- No update rule and no delete rule: a row is never changed. It drops nothing and does not touch orders.
-- No keep time here. The F6 keep list (packages/brain/src/keepList.ts, F6-S03) must list order_photos
-- before this file is applied.
-- No personal data: ids, numbers and a file path only.
-- Web refs (platform_backend origin/main d7bd1305):
--   orders.id, orders.kitchen_id, orders.session_id (text): app/supabase/migrations/0001_schema.sql:19-22
--   is_my_kitchen(uuid): app/supabase/migrations/0011_kitchen_staff.sql:14-19
--   is_admin(): app/supabase/migrations/0013_city_model.sql:26-31,
--     last changed in supabase/migrations/20261206130000_staff_rights_google_only.sql:21
--   shape of a table file (revoke all, then rules): supabase/migrations/20261201140000_order_watch.sql

create table if not exists order_photos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  kitchen_id uuid not null,
  path text,
  role text not null check (role in ('kitchen', 'rider')),
  bag_count int check (bag_count between 1 and 10),
  width_px int,
  bytes int,
  skipped boolean not null default false,
  version text not null,
  taken_at timestamptz not null,
  by_user uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  -- A Skip has no path. A photo has a path, and it sits under its own kitchen's folder.
  constraint order_photos_skip_or_path check (
    (skipped and path is null)
    or (not skipped and path is not null and path like 'pack/' || kitchen_id::text || '/%')
  )
);
create index if not exists order_photos_order on order_photos (order_id);
create index if not exists order_photos_kitchen_taken on order_photos (kitchen_id, taken_at);

alter table order_photos enable row level security;
revoke all on order_photos from public, anon, authenticated;
-- Select and insert only. The rules below decide which rows.
grant select, insert on order_photos to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'order_photos' and policyname = 'photos_kitchen_insert') then
    -- Staff of the kitchen add rows only for that kitchen's own orders, in their own name.
    create policy photos_kitchen_insert on order_photos for insert to authenticated
      with check (
        role = 'kitchen'
        and by_user = auth.uid()
        and is_my_kitchen(kitchen_id)
        and exists (select 1 from orders o where o.id = order_id and o.kitchen_id = order_photos.kitchen_id)
      );
  end if;
  if not exists (select 1 from pg_policies where tablename = 'order_photos' and policyname = 'photos_kitchen_read') then
    create policy photos_kitchen_read on order_photos for select to authenticated
      using (is_my_kitchen(kitchen_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'order_photos' and policyname = 'photos_admin_read') then
    create policy photos_admin_read on order_photos for select to authenticated
      using (is_admin());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'order_photos' and policyname = 'photos_customer_read') then
    create policy photos_customer_read on order_photos for select to authenticated
      using (exists (select 1 from orders o where o.id = order_id and o.session_id = auth.uid()::text));
  end if;
end $$;

-- undo: drop table if exists order_photos;
