-- Proposal. Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Story 4-S21 (epic 4): rider_none_line_v1, a diary line when no rider was free, and when an order is stacked.
-- Today dispatch_order_db saves no line at those two return points (web dispatch_stack.sql:47-52).
-- What it does: rider_none_line_v1(p_order) saves at most one rider_choice line in decision_lines and answers true if it saved one.
--   The order has no rider: chose { riderId: 'none', reason }. reason is nobody_online when no rider is online,
--     else all_busy (the rule of riderNoneReason, packages/brain/src/riderNoneReason.ts, 4-S03).
--     A listed rider who is free means it was not a no-rider case: nothing is saved, the answer is false.
--   The order was stacked (its rider holds another Ready order): chose { riderId: <who code>, reason: 'stacked' }.
--   seen is the picture of rider_picture_v1 (4-S20, docs/ai-plan/sql/4/001_rider_picture.sql): 'ready' for none, 'stack' for stacked.
-- One line per order: the insert is guarded by "where not exists" a none line (or a stacked line) for that order,
--   and the id is fixed per order ('rider_choice:<order>:none' or ':stacked'), so 5 retries in 5 minutes leave one line.
-- It never raises: any error answers false and the dispatch goes on.
-- The waited 540 s of the pick line is waitedS in the picture of 001 (rider_picture_v1). This file does not save the pick line.
-- One line per choice (F2-S17, docs/ai-plan/sql/F2/003_rider_choice_version.sql): its trigger already saves one
--   rider_choice line for each decision_log row. The two return points here (stacked at web line 48, nobody free at
--   line 52) come before decide_rider_rules_v2, so they write no decision_log row and no F2-S17 line.
--   The later no_rider_free returns (lines 59 and 62) come after a decision_log row: F2-S17 already saved that line,
--   so the call is NOT added there.
-- rule_version: none lines use the F2-S17 shape 'rider_' || pick || '@' || version of per_order_rules;
--   stacked lines use 'stack_max@' || version of the stack_max param (version 'unknown' when the row is missing).
-- Who may call: the server role only (auth.role() = 'service_role'). Anyone else gets false and nothing is saved.
-- Who writes decision_lines: this function (security definer). Who reads: an admin only, by F2's policy (F2-S16).
-- Personal data: F6 must agree to this join before apply.
-- Personal data (F6): it reads riders through rider_picture_v1 and orders.rider_id. No lat, lng, name or phone is kept.
--   A rider is named only by a who code: left(md5(user id as text), 12), the same as rider_picture_v1 and A1.
-- Partner files: docs/ai-plan/sql/4/001_rider_picture.sql (4-S20, apply first); docs/ai-plan/sql/F2/001_decision_lines.sql
--   (F2-S16, the table, apply first); docs/ai-plan/sql/F2/003_rider_choice_version.sql (F2-S17, the pick lines).
-- Web refs (origin/main d7bd1305):
--   dispatch_order_db, supabase/migrations/20261124260000_dispatch_stack.sql:8-68 (stacked return 47-48, no_rider_free 51-52,
--     role set 54 and put back 56, the later no_rider_free returns 58-63; not changed here);
--   dispatch_stack_max and the stack_max param, supabase/migrations/20261124260000_dispatch_stack.sql:3-6;
--   the service role check, supabase/migrations/20261108200000_decide_rules.sql:14;
--   orders (id, kitchen_id, status), app/supabase/migrations/0001_schema.sql:19-32; orders.rider_id read at dispatch_stack.sql:25,36-38;
--   params (session_id, key, value, version), the per_order_rules read in dispatch_stack.sql:17 and 0033_nearest_first.sql:7-9.
--   No function named rider_none_line_v1 exists on the web.

create or replace function rider_none_line_v1(p_order uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_order orders;
  v_pic jsonb;
  v_rules params;
  v_stack params;
  v_id text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then return false; end if;
  begin
    select * into v_order from orders where id = p_order;
    if v_order.id is null then return false; end if;

    -- Stacked: this order has a rider who also holds another Ready order.
    if v_order.rider_id is not null then
      if not exists (select 1 from orders o where o.rider_id = v_order.rider_id and o.id <> p_order and o.status = 'ready') then
        return false;   -- a plain pick: F2-S17 saves that line
      end if;
      v_id := 'rider_choice:' || p_order::text || ':stacked';
      if exists (select 1 from decision_lines d where d.order_id = p_order and d.kind = 'rider_choice'
                 and d.chose ->> 'reason' = 'stacked') then return false; end if;
      select * into v_stack from params where session_id = 'global' and key = 'stack_max' order by version desc limit 1;
      insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose)
      values (v_id, 'rider_choice', now(), p_order, v_order.kitchen_id,
              coalesce(rider_picture_v1(p_order, 'stack'), '{}'::jsonb),
              'stack_max@' || coalesce(v_stack.version::text, 'unknown'),
              jsonb_build_object('riderId', left(md5(v_order.rider_id::text), 12), 'reason', 'stacked'))
      on conflict (id) do nothing;
      return found;
    end if;

    -- No rider: save once per order, only when no listed rider is free.
    v_pic := rider_picture_v1(p_order, 'ready');
    if v_pic is null then return false; end if;
    if exists (select 1 from jsonb_array_elements(v_pic -> 'riders') r where (r ->> 'free')::boolean) then return false; end if;
    v_id := 'rider_choice:' || p_order::text || ':none';
    select * into v_rules from params where session_id = 'global' and key = 'per_order_rules' order by version desc limit 1;
    insert into decision_lines (id, kind, at, order_id, kitchen_id, seen, rule_version, chose)
    select v_id, 'rider_choice', now(), p_order, v_order.kitchen_id, v_pic,
           'rider_' || coalesce(v_rules.value ->> 'pick', 'fewest_trips') || '@' || coalesce(v_rules.version::text, 'unknown'),
           jsonb_build_object('riderId', 'none',
                              'reason', case when coalesce((v_pic ->> 'ridersOnline')::integer, 0) = 0 then 'nobody_online' else 'all_busy' end)
     where not exists (select 1 from decision_lines d where d.order_id = p_order and d.kind = 'rider_choice'
                       and d.chose ->> 'riderId' = 'none')
    on conflict (id) do nothing;
    return found;
  exception when others then
    return false;
  end;
end $$;

revoke all on function rider_none_line_v1(uuid) from public, anon, authenticated;
grant execute on function rider_none_line_v1(uuid) to service_role;

-- For the web repo session (not part of this file's run). In dispatch_order_db
-- (supabase/migrations/20261124260000_dispatch_stack.sql), add the call at these two return points only:
--   1. stacked (line 47-48): assign first, then call, then return. The order must hold its rider when the line is saved:
--        v_res := assign_rider(p_order, v_stack);
--        perform set_config('request.jwt.claim.role', 'service_role', true);
--        perform rider_none_line_v1(p_order);
--        perform set_config('request.jwt.claim.role', coalesce(v_role, ''), true);
--        return jsonb_build_object('ok', true, 'rider_id', v_stack, 'stacked', true, 'order', v_res -> 'order');
--   2. no_rider_free (line 51-52): the same three lines (set role, call, put role back) just before the return.
-- Not at lines 58-63: decide_rider_rules_v2 already wrote a decision_log row there, and the F2-S17 trigger saved its line.
-- The function answers false on any error, so a failed save never stops a dispatch.

-- undo: drop function rider_none_line_v1(uuid);
