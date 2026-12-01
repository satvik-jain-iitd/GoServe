-- Item 26 (QA 30 Nov): the rider's Arriving tap never reached an Android phone. It is an event (order.arriving), not a status, so only the web path queued a push.
-- 1. A new trigger on order_events queues one push job (status 'arriving') for a customer who has a device, once per order, and asks the Edge Function.
-- 2. push_job_v2 answers status 'arriving' while the order is out for delivery and the event exists, so the function sends the arriving words.
-- Dev first. The Edge Function must know the words for 'arriving' (TEXT in supabase/functions/push/index.ts) before this reaches prod.
create function push_jobs_arriving_enqueue() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_job bigint;
begin
  if new.event is distinct from 'order.arriving' then return new; end if;
  if not exists (select 1 from push_devices where session_id = new.session_id) then return new; end if;
  begin
    insert into push_jobs (order_id, status) values (new.order_id, 'arriving') on conflict do nothing returning id into v_job;
    if v_job is not null then perform push_job_send(v_job); end if;
  exception when others then
    null;   -- a push must never stop the rider's tap
  end;
  return new;
end $$;
revoke all on function push_jobs_arriving_enqueue() from public, anon, authenticated;
create trigger order_events_push_jobs after insert on order_events for each row execute function push_jobs_arriving_enqueue();

create or replace function push_job_v2(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  o orders;
  v_eta integer;
  v_status text;
begin
  select * into o from orders where id = p_order;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  if o.status not in ('delivered', 'cancelled') then
    select t.eta_min into v_eta from order_tracking t where t.order_id = o.id;
  end if;
  v_status := case when o.status = 'out_for_delivery' and exists (select 1 from order_events e where e.order_id = o.id and e.event = 'order.arriving') then 'arriving' else o.status end;
  return jsonb_build_object(
    'ok', true,
    'status', v_status,
    'eta_min', v_eta,
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('platform', platform, 'token', token)), '[]'::jsonb) from push_devices where session_id = o.session_id)
  );
end $$;
