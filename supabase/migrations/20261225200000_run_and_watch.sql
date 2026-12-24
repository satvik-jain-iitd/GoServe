-- Two people run this server. It has to say by itself when something stands still, answer an app in one question, and forget what nobody reads (system design review, 24 Dec 2026).
-- 1 app_status_v1: one answer at the start of an app and when it comes back to the front. Before: three questions every 8 seconds from every open customer app.
-- 2 system_ok_v1: is the server itself all right? A watcher outside asks /health once a minute. Before: a server that had died told nobody, because the one who tells had died too.
-- 3 order_story_v1: what happened to one order, from every part, in one list (CR-0129's "what happened with the times"). Before: five places, and the log of the functions did not know the order.
-- 4 tidy_v1: every night. 5 What is live: server_level_v1 (the release asks before a page goes out) and schema_print_v1 (what differs between two servers).

create function server_level_v1() returns integer language sql immutable set search_path = public as 'select 1';   -- goes up with a file a page cannot work without; app/server-level.txt says what the page needs
revoke all on function server_level_v1() from public;
grant execute on function server_level_v1() to anon, authenticated, service_role;

-- 1 ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
insert into settings (name, value) values ('app_least', '{}') on conflict (name) do nothing;   -- the oldest build of an installed app that may still order: {"customer": {"android": 12}}; empty: every build may
alter table settings add constraint settings_app_least_rule check (name <> 'app_least' or jsonb_typeof(value) = 'object');
create function app_status_v1(p jsonb default '{}') returns jsonb   -- p: app, platform, build (a number, only from an installed app)
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ok', true, 'at', ms(now()), 'level', server_level_v1(),
    'login', jsonb_build_object('otp', coalesce(v -> 'otp_login_on' = 'true', false), 'email', coalesce(v -> 'email_login_on' = 'true', false), 'google', coalesce(v -> 'google_login_on' = 'true', false)),
    'pay_online', coalesce(v -> 'pay_online_on' = 'true', false), 'paused', coalesce(v -> 'orders_paused' = 'true', false),
    'too_old', case when p ->> 'build' ~ '^[0-9]{1,9}$' then coalesce((p ->> 'build')::integer < (v -> 'app_least' -> (p ->> 'app') ->> (p ->> 'platform'))::integer, false) else false end)
  from (select coalesce(jsonb_object_agg(name, value), '{}') as v from settings where name in ('otp_login_on', 'email_login_on', 'google_login_on', 'pay_online_on', 'orders_paused', 'app_least')) s
$$;
revoke all on function app_status_v1(jsonb) from public;
grant execute on function app_status_v1(jsonb) to anon, authenticated, service_role;

create function admin_switch_v1(p_name text, p_on boolean) returns jsonb   -- stop all orders; paying online
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  if p_name not in ('orders_paused', 'pay_online_on') or p_on is null then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'The request is not complete.'); end if;
  update settings set value = to_jsonb(p_on), updated_by = auth.uid(), updated_at = now() where name = p_name;
  return jsonb_build_object('ok', true, 'on', p_on);
end $$;
revoke all on function admin_switch_v1(text, boolean) from public, anon;
grant execute on function admin_switch_v1(text, boolean) to authenticated;

-- 2 ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
create function system_ok_v1() returns jsonb
language sql stable security definer set search_path = public as $$
  with p as (
    select 'clock' as part, exists (select 1 from job_runs where name = 'tick' and ran_at > now() - interval '90 seconds') as ok                                   -- the job of every 15 seconds
    union all select 'jobs', not exists (select 1 from job_runs where name = 'tick' and last_error_at > now() - interval '3 minutes')                               -- a part of it fails
    union all select 'alerts', not exists (select 1 from notice_sends s join notices n on n.id = s.notice_id where s.sent_at is null and s.error is null and not s.stop and n.closed_at is null and s.made_at between now() - interval '10 minutes' and now() - interval '60 seconds')
    union all select 'orders', not exists (select 1 from orders o join kitchens k on k.id = o.kitchen_id and not k.synthetic where o.status = 'placed' and kitchen_can_accept(o) and o.created_at between now() - interval '3 hours' and now() - interval '32 minutes'))   -- an order that should have ended by itself
  select jsonb_build_object('ok', bool_and(ok), 'wrong', coalesce(jsonb_agg(part) filter (where not ok), '[]'::jsonb)) from p
$$;
revoke all on function system_ok_v1() from public, anon, authenticated;
grant execute on function system_ok_v1() to service_role;

-- 3 ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
alter table run_log add column order_id uuid;
create index run_log_order on run_log (order_id) where order_id is not null;
create index run_log_at on run_log (created_at);

create function order_story_v1(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb; o orders;
begin
  if not is_admin() and coalesce(auth.role(), '') <> 'service_role' then return jsonb_build_object('ok', false, 'error', 'not_allowed', 'message', 'Only an admin can do this.'); end if;
  select * into o from orders where id = p_order;
  if o.id is null then return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.'); end if;
  -- The kitchen's ring and your own are one line for the whole kitchen: they belong to the story while this order waited.
  with told as (select * from notices n where n.told_at is not null and (n.order_id = p_order or (n.kitchen_id = o.kitchen_id and n.kind in ('kitchen_ring', 'no_answer') and n.created_at <= coalesce(o.accepted_at, case when o.status = 'cancelled' then o.updated_at end, now()) and coalesce(n.closed_at, now()) >= o.created_at))),
  who as (select u.id, coalesce((select r.name from riders r where r.user_id = u.id), (select c.name from customers c where c.user_id = u.id), split_part(u.email, '@', 1)) as name from auth.users u
                where u.id in (select by_user from order_events where order_id = p_order union select rider_id from order_riders where order_id = p_order) or u.id::text in (select person from told)),
  lines (at, part, what, who, more) as (
    select e.created_at, 'step', replace(e.event, 'order.', ''), coalesce((select name from who where id = e.by_user), e.actor), jsonb_build_object('actor', e.actor, 'reason', e.reason) from order_events e where e.order_id = p_order
    union all select r.named_at, 'rider', 'named', (select name from who where id = r.rider_id), null from order_riders r where r.order_id = p_order
    union all select r.signed_at, 'rider', 'signed', (select name from who where id = r.rider_id), null from order_riders r where r.order_id = p_order and r.signed_at is not null
    union all select r.left_at, 'rider', 'left', (select name from who where id = r.rider_id), jsonb_build_object('why', r.left_why) from order_riders r where r.order_id = p_order and r.left_at is not null
    union all select n.told_at, 'alert', n.kind, (select name from who where id::text = n.person), jsonb_build_object('app', n.app, 'title', n.words ->> 'title', 'rounds', n.round, 'phones', (select count(distinct device_id) from notice_sends s where s.notice_id = n.id and s.sent_at is not null),
             'failed', (select count(*) from notice_sends s where s.notice_id = n.id and s.error is not null and s.error <> 'over'), 'heard', ms(n.heard_at), 'tapped', n.action, 'why', n.why) from told n
    union all select p.updated_at, 'money', 'payment_' || p.status, null, jsonb_build_object('paise', p.amount_paise, 'provider', p.provider) from payments p where p.order_id = p_order
    union all select r.updated_at, 'money', 'refund_' || r.state, null, jsonb_build_object('paise', r.amount_paise, 'why', r.why, 'tries', r.tries, 'error', r.last_error) from refunds r where r.order_id = p_order
    union all select m.at, 'money', m.kind, null, jsonb_build_object('paise', m.amount_paise, 'from', m.from_acct, 'to', m.to_acct) from money_log m where m.order_id = p_order
    union all select l.created_at, 'server', replace(l.workflow, 'fn:', ''), null, jsonb_build_object('status', l.status, 'error', l.error, 'ms', l.duration_ms, 'request', l.request_id) from run_log l where l.order_id = p_order and l.status >= 400
    union all select t.at, 'phone', t.event, null, jsonb_strip_nulls(jsonb_build_object('result', t.result, 'detail', t.detail)) from order_trace t where t.order_id = p_order and t.actor in ('app', 'db'))
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('at', ms(at), 'part', part, 'what', what, 'who', who, 'more', nullif(jsonb_strip_nulls(more), '{}'::jsonb))) order by at, part), '[]') into v from lines;
  return jsonb_build_object('ok', true, 'lines', v);
end $$;
revoke all on function order_story_v1(uuid) from public, anon;
grant execute on function order_story_v1(uuid) to authenticated, service_role;

-- 4 ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
create function tidy_v1() returns jsonb   -- each line alone: one that fails does not stop the others, and the watcher sees it
language plpgsql security definer set search_path = public as $$
declare v_done jsonb := '{}'; v_n bigint; r record;
begin
  for r in select * from (values
    ('job_history', 'delete from cron.job_run_details where end_time < now() - interval ''3 days'''),
    ('run_log', 'delete from run_log where created_at < now() - interval ''30 days'''),
    ('order_trace', 'delete from order_trace where at < now() - interval ''90 days'''),
    ('notices', 'delete from notices where created_at < now() - interval ''45 days'' and closed_at is not null'),   -- "how was it" looks 30 days back
    ('dead_phones', 'delete from notice_devices where dead_at < now() - interval ''30 days'' or seen_at < now() - interval ''400 days'''),
    ('codes_asked', 'delete from otp_asks where at < now() - interval ''2 days'''),
    ('old_queue', 'delete from push_jobs where created_at < now() - interval ''7 days'''),
    ('old_outbox', 'delete from push_outbox where created_at < now() - interval ''7 days'''),
    ('admin_log', 'delete from admin_log where at < now() - interval ''2 years''')) x(name, q) loop
    begin
      execute r.q; get diagnostics v_n = row_count; v_done := v_done || jsonb_build_object(r.name, v_n);
    exception when others then
      v_done := v_done || jsonb_build_object(r.name, sqlerrm);
      insert into job_runs as j (name, last_error, last_error_at) values ('tidy', left(r.name || ': ' || sqlerrm, 300), clock_timestamp()) on conflict (name) do update set last_error = excluded.last_error, last_error_at = excluded.last_error_at;
    end;
  end loop;
  insert into job_runs as j (name) values ('tidy') on conflict (name) do update set ran_at = clock_timestamp();
  return v_done;
end $$;
revoke all on function tidy_v1() from public, anon, authenticated;
grant execute on function tidy_v1() to service_role;
select cron.schedule('goserve-tidy', '40 21 * * *', 'select public.tidy_v1()');   -- ten past three at night in India

-- 5 ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
create function schema_print_v1() returns jsonb   -- a mark for each table, function, rule and job; two servers with the same marks are the same (scripts/what_is_live.py)
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tables', (select jsonb_object_agg(t, md5(c)) from (select table_name as t, string_agg(column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, ''), ',' order by column_name) as c from information_schema.columns where table_schema = 'public' group by 1) x),
    'functions', (select jsonb_object_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', md5(pg_get_functiondef(p.oid) || coalesce((select string_agg(a::text, ',' order by a::text) from unnest(p.proacl) a), ''))) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
    'rules', (select jsonb_object_agg(tablename || '.' || policyname, md5(concat_ws('|', cmd, roles::text, qual, with_check))) from pg_policies where schemaname = 'public'),
    'triggers', (select jsonb_object_agg(tgrelid::regclass || '.' || tgname, md5(pg_get_triggerdef(oid))) from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace)),
    'indexes', (select jsonb_object_agg(indexname, md5(indexdef)) from pg_indexes where schemaname = 'public'),
    'checks', (select jsonb_object_agg(conrelid::regclass || '.' || conname, md5(pg_get_constraintdef(oid))) from pg_constraint where connamespace = 'public'::regnamespace and conrelid <> 0),
    'jobs', (select jsonb_object_agg(jobname, schedule || ' ' || command) from cron.job where jobname is not null))
$$;
revoke all on function schema_print_v1() from public, anon, authenticated;
grant execute on function schema_print_v1() to service_role;
