-- Story A1-S11: the lost_demand table, one line for each order we could not take.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- F6 sets how long a row is kept. Until then, rows stay.
-- What it keeps: who (user_id), why (kind), how far they got (stage), which kitchen, which dishes, the pin, and when.
-- Ids and numbers only: no name, no phone, no address, no lat or lng.
-- The shape matches packages/brain/src/lostDemand.ts (A1-S01): the kind and stage lists are LOST_DEMAND_KINDS and LOST_DEMAND_STAGES.
-- Who reads: no app. Only the owner, on the server, with the service key.
-- Who writes: no app writes it straight. A later security definer function will write rows.
-- Closed like area_requests: web supabase/migrations/20261108230000_area_requests.sql:3-13 (origin/main d7bd1305),
-- a closed table that holds user_id and a pin, with rls on, all rights revoked, and no policy.
-- kitchen_id holds a kitchens id (app/supabase/migrations/0001_schema.sql:4). No foreign key: a line stays when a kitchen goes.

create table if not exists lost_demand (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  kind text not null check (kind in ('sold_out', 'kitchen_closed', 'not_served', 'too_busy', 'paused', 'day_cap')),
  stage text not null check (stage in ('look', 'ask', 'bill', 'place')),
  kitchen_id uuid,
  dishes jsonb not null default '[]',
  pin text check (pin is null or pin ~ '^[0-9]{6}$'),
  at timestamptz not null default now()
);
create index if not exists lost_demand_at on lost_demand (at);
create index if not exists lost_demand_user_at on lost_demand (user_id, at);

-- Closed: rls on, every right taken away, and no policy, so no app can read or write it.
alter table lost_demand enable row level security;
revoke all on lost_demand from public, anon, authenticated;

-- undo:
-- drop table if exists lost_demand;
