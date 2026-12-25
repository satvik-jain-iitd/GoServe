-- Story 9-S15: the candidate places table, the sites the owner may open a kitchen at.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one row per place. Its name, lat, lng, rent per month in paise, a note,
-- who added it and when.
-- A place is the owner's shop site, not a person's address, so F6 is not needed.
-- The shape matches packages/brain/src/nextKitchenPlaceScore.ts:7 (NextKitchenPlace: id, name, lat, lng, rentPaise).
-- Who reads and who adds: only admins, and only through the two functions of 9-S23
-- (docs/ai-plan/sql/9/003_candidate_places_fns.sql). Nobody reads the table directly. A customer reads nothing.
-- Web refs (d7bd1305): a closed table, supabase/migrations/20261108230000_area_requests.sql:3-13;
-- the same lat and lng limits, same file :22; gen_random_uuid(), app/supabase/migrations/0001_schema.sql:5.

create table if not exists candidate_places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  rent_paise bigint not null check (rent_paise >= 0),
  note text,
  added_by uuid default auth.uid(),
  added_at timestamptz not null default now()
);

-- Closed: no policy and no grant. Only the security definer functions of 9-S23 touch it.
alter table candidate_places enable row level security;
revoke all on candidate_places from public, anon, authenticated;

-- undo: drop table if exists candidate_places;
