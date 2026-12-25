-- Story A5-S11 (epic A5): a table for the problem tags of a food or rider rating.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one row per save. Order id, field (food or rider), the picked tags as a text list,
-- the tag list version, the source (picked by the customer, or set by a rule), the session, and the time.
-- There is no name, phone or address column. by_session is the auth.uid() text, as on order_rating_changes.
-- Rows are never changed or deleted. The newest row of an order, field and source wins.
-- A row goes away with its order (on delete cascade), as order_ratings does.
-- The tag codes and the version come from packages/brain/src/ratingTags.ts (RATING_TAGS, rating_tags@1).
-- Who reads: nobody yet. Who writes: nobody yet. Row level security is on and there is no policy.
-- Only the service role, or a later security definer function, touches it.
-- Personal data: keep list K29 (owner, 11 Dec 2026): kept like the stars, until the account is deleted.
-- Rows go with their order (on delete cascade).
-- Not touched: order_ratings, order_rating_changes, rate_my_order_v1, my_order_rating_v1.
-- Web refs (origin/main d7bd1305):
--   orders (id uuid), app/supabase/migrations/0001_schema.sql:19-20.
--   order_ratings, order_id references orders on delete cascade, supabase/migrations/20261028020000_order_ratings.sql:4-5.
--   pattern, closed log table, supabase/migrations/20261207120000_order_rating_change.sql:12-22.
--   rate_my_order_v1 and my_order_rating_v1, supabase/migrations/20261207130000_rate_my_order.sql:6,18.
--   The name order_rating_tags is not used on the web.

create table if not exists order_rating_tags (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders (id) on delete cascade,
  field text not null check (field in ('food', 'rider')),
  tags text[] not null default '{}' check (cardinality(tags) <= 7),
  tags_version text not null,
  source text not null check (source in ('picked', 'rule')),
  by_session text,
  at timestamptz not null default now()
);
create index if not exists order_rating_tags_order on order_rating_tags (order_id, field, at desc);

-- Security: closed to all. No policy.
alter table order_rating_tags enable row level security;
revoke all on order_rating_tags from public, anon, authenticated;

-- undo:
-- drop table if exists order_rating_tags;
