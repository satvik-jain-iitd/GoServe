-- Skip Chrome Web Push when the customer already has a registered native Android FCM token.
-- iPhone Safari ("Add to Home Screen") PWA users have no android row in push_devices and keep receiving web push.
create or replace function push_web_job_v2(p_outbox bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r push_outbox;
  v_subs jsonb;
begin
  select * into r from push_outbox where id = p_outbox and sent_at is null and dead_at is null and taken_at is null for update;
  if r.id is null then return jsonb_build_object('ok', true, 'done', true, 'subscriptions', '[]'::jsonb); end if;
  update push_outbox set taken_at = now() where id = r.id;
  if exists (select 1 from push_devices d where d.session_id = r.session_id and d.platform = 'android') then
    return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', '[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'message', push_latest(s.endpoint)) order by s.id), '[]'::jsonb)
    into v_subs from push_subscriptions s where s.session_id = r.session_id;
  return jsonb_build_object('ok', true, 'done', false, 'order_id', r.order_id, 'status', r.status, 'subscriptions', v_subs);
end $$;
