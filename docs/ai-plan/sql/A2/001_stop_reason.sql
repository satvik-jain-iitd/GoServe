-- Epic A2, story A2-S15: a table for the reason a person picked when an order stopped (one row per pick).
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. Today's cancel path (cancel_order, cancel_order_core, rider_refused) and the orders columns
-- cancel_reason and cancelled_by are not touched. A new pick or an owner's fix is a new row; rows are never changed.
-- The newest owner row (is_fix) wins, then the newest person row (A2-S17).
-- How long the words stay is F6's rule (consent and how long we keep things). The row goes with its order (on delete cascade).
-- Codes: the 15 a person can pick in A2-S01 (packages/brain/src/stopReason.ts), the 14 plus 'other'.

create table if not exists stop_reasons (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders (id) on delete cascade,
  code text not null check (code in (
    'ordered_by_mistake', 'too_slow', 'changed_mind',
    'dish_finished', 'too_busy', 'closing', 'kitchen_problem',
    'customer_asked', 'kitchen_cannot_cook', 'no_rider', 'not_a_real_order',
    'refused_at_door', 'not_at_home', 'address_not_found',
    'other'
  )),
  words text check (words is null or char_length(words) between 1 and 200),
  by_role text not null check (by_role in ('customer', 'kitchen', 'rider', 'admin')),
  is_fix boolean not null default false,
  by_user uuid default auth.uid(),
  at timestamptz not null default now()
);
create index if not exists stop_reasons_order on stop_reasons (order_id, at);

-- Starts closed, as order_alarms does (supabase/migrations/20261201140000_order_watch.sql:55-64, web origin/main d7bd1305).
-- Writes go only through save_stop_reason_v1 (002). An admin may read.
alter table stop_reasons enable row level security;
revoke all on stop_reasons from public, anon, authenticated;
grant select on stop_reasons to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'stop_reasons' and policyname = 'stop_reasons_admin_read') then
    create policy stop_reasons_admin_read on stop_reasons for select to authenticated using (is_admin());
  end if;
end $$;

-- undo:
-- drop table if exists stop_reasons;
