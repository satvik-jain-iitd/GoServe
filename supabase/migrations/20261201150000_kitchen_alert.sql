-- Kitchen alert (owner, 1 Dec 2026, option 1): a phone notification for the kitchen staff on every new order, and ONE more when it is still not accepted after 10 minutes.
-- Words carry the short order number and the item count, never money. The tap opens /kitchen/ (the message carries url).
-- 1. kitchen_alert_enqueue(order, status): one push_outbox row (kind 'kitchen_alert', status 'new' or 'again') per staff phone with a web subscription of that order's kitchen.
--    One row per order, status and staff session; the outbox row fires the web push at once (push_outbox_fire) and the retry cron covers a lost call.
-- 2. A trigger on orders: a new order in status placed queues 'new'. Never stops an order from being placed (any error is swallowed).
-- 3. kitchen_alert_again_v1(): an order still placed after 10 minutes (and younger than 2 hours) queues ONE 'again'. A named minute job runs it.
-- 4. push_web_job_v2 builds the cook's words and url itself for a kitchen_alert row (push_latest, the customer's text, is untouched).
-- Web only: the kitchen has no native app yet. Dev first; nothing here reaches prod without the owner's yes. The Edge Function must pass `url` on (supabase/functions/push/index.ts) before this reaches prod.
create function kitchen_alert_words(p_order uuid, p_again boolean) returns text
language sql stable security definer set search_path = public as $$
  select case when p_again then 'Order #' || left(o.id::text, 8) || ' is still waiting. Accept it.'
              else 'New order #' || left(o.id::text, 8) || ' · ' || n.c || case when n.c = 1 then ' item' else ' items' end end
  from orders o, lateral (select coalesce(sum(coalesce(nullif(e->>'qty', '')::int, 1)), 0) as c from jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) e) n
  where o.id = p_order
$$;
revoke all on function kitchen_alert_words(uuid, boolean) from public, anon, authenticated;

create function kitchen_alert_enqueue(p_order uuid, p_status text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  r record;
  n integer := 0;
begin
  select * into o from orders where id = p_order;
  if o.id is null then return 0; end if;
  for r in select distinct s.user_id::text as sid from kitchen_staff s join push_subscriptions p on p.session_id = s.user_id::text where s.kitchen_id = o.kitchen_id loop
    if not exists (select 1 from push_outbox x where x.order_id = o.id and x.kind = 'kitchen_alert' and x.status = p_status and x.session_id = r.sid) then
      insert into push_outbox (order_id, session_id, status, kind, kitchen_id) values (o.id, r.sid, p_status, 'kitchen_alert', o.kitchen_id);
      n := n + 1;
    end if;
  end loop;
  if n > 0 then perform trace_write(o.id, 'db', 'push_queued', 'kitchen_' || p_status, n || ' staff phone(s)', null); end if;
  return n;
end $$;
revoke all on function kitchen_alert_enqueue(uuid, text) from public, anon, authenticated;

alter table push_outbox drop constraint push_outbox_kind_check;
alter table push_outbox add constraint push_outbox_kind_check check (kind in ('order', 'kitchen_open', 'kitchen_alert'));

create function kitchen_alert_on_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'placed' then
    begin
      perform kitchen_alert_enqueue(new.id, 'new');
    exception when others then
      null;   -- an alert must never stop an order from being placed
    end;
  end if;
  return new;
end $$;
revoke all on function kitchen_alert_on_order() from public, anon, authenticated;
create trigger orders_kitchen_alert after insert on orders for each row execute function kitchen_alert_on_order();

create function kitchen_alert_again_v1() returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from orders where status = 'placed' and created_at <= now() - interval '10 minutes' and created_at > now() - interval '2 hours' loop
    n := n + kitchen_alert_enqueue(r.id, 'again');
  end loop;
  return n;
end $$;
revoke all on function kitchen_alert_again_v1() from public, anon, authenticated;
select cron.schedule('goserve-kitchen-alert-again', '* * * * *', 'select public.kitchen_alert_again_v1()');   -- a named job is replaced, so this file can run twice

-- The web job: a kitchen_alert row builds its own words and url (push_latest is the customer's text and is left alone), and is never skipped for a native Android token
-- (the cook has no native kitchen app). Every other row is exactly as in 20261129200000.
create or replace function push_web_job_v2(p_outbox bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r push_outbox;
  v_subs jsonb;
begin
  select * into r from push_outbox where id = p_outbox and sent_at is null and dead_at is null and taken_at is null for update;
  if r.id is null then return jsonb_build_object('ok', true, 'done', true, 'subscriptions', '[]'::jsonb); end if;
  update push_outbox set taken_at = now() where id = r.id;
  if r.kind = 'kitchen_alert' then
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
             'message', jsonb_build_object('title', 'GoServe Kitchen', 'status', 'kitchen_' || r.status, 'order_id', r.order_id, 'url', '/kitchen/', 'body', kitchen_alert_words(r.order_id, r.status = 'again'))) order by s.id), '[]'::jsonb)
      into v_subs from push_subscriptions s where s.session_id = r.session_id;
    return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', v_subs);
  end if;
  if exists (select 1 from push_devices d where d.session_id = r.session_id and d.platform = 'android') then
    return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', '[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'message', push_latest(s.endpoint)) order by s.id), '[]'::jsonb)
    into v_subs from push_subscriptions s where s.session_id = r.session_id;
  return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', v_subs);
end $$;
