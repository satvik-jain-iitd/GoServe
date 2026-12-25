-- Story L1 (pilot step 5, finding 1): a lost_demand line when the kitchen declines an order after it was placed.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Needs 001_lost_demand.sql (the table) and A2/001_stop_reason.sql (stop_reasons) first.
-- Why the cancel writes the line, not the stop reason: the order turning cancelled with cancelled_by 'kitchen' always runs
--   when a kitchen declines (cancel_order with a reason; cancel_actor names 'kitchen', web
--   supabase/migrations/20261116100000_decline_is_not_cancel.sql:6-14, and orders_set_cancelled_by,
--   supabase/migrations/20261108120000_cancelled_by.sql:46-54, origin/main d7bd1305). The stop reason is saved after the
--   decline, by a second call that may fail or never come (the kitchen app never blocks a decline on it, lane W6). So the
--   cancel trigger writes the line, kind too_busy unless a kitchen reason is already there. The stop reason trigger only
--   sets the kind on that same line. It never adds a line.
-- One line per order, never two: a new column order_id with a unique index where it is set. Lines from
--   lost_demand_add_v1 (002) have no order_id and are not touched.
-- Mapping (stop_reasons.code to lost_demand.kind): dish_finished is sold_out, closing is kitchen_closed, every other
--   code is too_busy. Stage is 'place'. user_id is the order's customer (orders.session_id is the auth uid as text; a
--   session that is not a uuid writes no line). dishes are the order lines as [{id, qty}] (orders.items menu_item_id
--   and qty). pin is null: orders has no 6-digit pin column to read.
-- A failure never stops the cancel or the reason save: each insert or update sits in `exception when others then null`.
-- Who may call: no one. Only the triggers run the functions (security definer). Who reads: no app (001, closed table).
-- Personal data (F6): ids and numbers only. No name, phone, address, lat or lng is read.

alter table lost_demand add column if not exists order_id uuid;
create unique index if not exists lost_demand_one_per_order on lost_demand (order_id) where order_id is not null;

create or replace function lost_demand_kind_of(p_code text) returns text
language sql immutable set search_path = public as $$
  select case p_code when 'dish_finished' then 'sold_out' when 'closing' then 'kitchen_closed' else 'too_busy' end
$$;
revoke all on function lost_demand_kind_of(text) from public, anon, authenticated;

-- 1. The kitchen declined: the order turns cancelled with cancelled_by 'kitchen'. Writes the one line.
create or replace function lost_demand_on_decline() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
begin
  begin
    select s.code into v_code from stop_reasons s
     where s.order_id = new.id and s.by_role = 'kitchen' order by s.id desc limit 1;
    insert into lost_demand (user_id, kind, stage, kitchen_id, dishes, pin, order_id)
    values (
      new.session_id::uuid,
      lost_demand_kind_of(v_code),
      'place',
      new.kitchen_id,
      coalesce((select jsonb_agg(jsonb_build_object('id', e->>'menu_item_id', 'qty', coalesce((e->>'qty')::int, 1)))
                  from jsonb_array_elements(case when jsonb_typeof(new.items) = 'array' then new.items else '[]'::jsonb end) e
                 where e ? 'menu_item_id'), '[]'::jsonb),
      null,
      new.id)
    on conflict (order_id) where order_id is not null do nothing;
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function lost_demand_on_decline() from public, anon, authenticated;

drop trigger if exists lost_demand_on_decline_t on orders;
create trigger lost_demand_on_decline_t after update of status on orders for each row
  when (new.status = 'cancelled' and old.status is distinct from 'cancelled' and new.cancelled_by = 'kitchen')
  execute function lost_demand_on_decline();

-- 2. The kitchen's reason came after: set the kind on the order's line. Never adds a line.
create or replace function lost_demand_on_kitchen_reason() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    update lost_demand set kind = lost_demand_kind_of(new.code) where order_id = new.order_id and stage = 'place';
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function lost_demand_on_kitchen_reason() from public, anon, authenticated;

drop trigger if exists lost_demand_on_kitchen_reason_t on stop_reasons;
create trigger lost_demand_on_kitchen_reason_t after insert on stop_reasons for each row
  when (new.by_role = 'kitchen')
  execute function lost_demand_on_kitchen_reason();

-- undo (rollback):
-- drop trigger if exists lost_demand_on_kitchen_reason_t on stop_reasons;
-- drop trigger if exists lost_demand_on_decline_t on orders;
-- drop function if exists lost_demand_on_kitchen_reason();
-- drop function if exists lost_demand_on_decline();
-- drop function if exists lost_demand_kind_of(text);
-- drop index if exists lost_demand_one_per_order;
-- alter table lost_demand drop column if exists order_id;
