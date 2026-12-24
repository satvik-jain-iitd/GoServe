-- The rider's day (CR-0120, 0123, 0185; owner, 23 and 24 Dec 2026).
-- 1 Why he could not deliver: one of six reasons, and a few words if he likes. The customer reads what he read before; the reason is for the admin.
-- 2 What customers said about him: only his own stars, the last 7 days, as they stood at 6 this morning. A low rating is a count; its words go to the admin. No day, no number, no order: he knows the doors.
-- 3 His yes to the place (purpose R1), asked in Google's words before the phone asks. Unlike a customer's choices nothing counts as a yes until he gave it.
-- 4 The nightly tidying also takes his places older than 30 days: the page says so, and until now nobody did it.
-- Undo: tidy_v1 of 20261225200000; drop function rider_refused_v2, rider_said_v1, rider_place_yes_v1, order_refuse_forget (and its trigger); drop columns orders.refuse_code, refuse_note; put back consent_set_v1 and the check of 20261226100000.

-- 1 --
alter table orders add column refuse_code text check (refuse_code in ('nobody', 'no_answer', 'refused', 'wrong_address', 'spilled', 'other')), add column refuse_note text check (char_length(refuse_note) between 1 and 200);
grant update (refuse_code, refuse_note) on orders to service_role;   -- every column but status, as before
create function rider_refused_v2(p_order uuid, p_code text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_note text := nullif(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), '');
begin
  if p_code is null or p_code not in ('nobody', 'no_answer', 'refused', 'wrong_address', 'spilled', 'other') then return jsonb_build_object('ok', false, 'error', 'invalid_reason', 'message', 'Tap a reason.'); end if;
  if char_length(v_note) > 200 then return jsonb_build_object('ok', false, 'error', 'words', 'message', 'Keep it to 200 letters.'); end if;
  begin
    perform rider_refused(p_order);   -- his own order, on the way; the same tap again is a yes
  exception when raise_exception then return jsonb_build_object('ok', false, 'error', 'not_ready', 'message', 'This order is not on the way any more.');
  end;
  update orders set refuse_code = p_code, refuse_note = case when p_code = 'other' then v_note end where id = p_order and refuse_code is null;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function rider_refused_v2(uuid, text, text) from public, anon; grant execute on function rider_refused_v2(uuid, text, text) to authenticated;
create function order_refuse_forget() returns trigger language plpgsql set search_path = public as $$ begin new.refuse_note := null; return new; end $$;
revoke all on function order_refuse_forget() from public, anon, authenticated;
create trigger order_refuse_forget before update of address on orders for each row when (new.address = '[deleted]' and new.refuse_note is not null) execute function order_refuse_forget();   -- an account that goes takes the words about its door with it

-- 2 --
create function rider_said_v1() returns jsonb
language sql stable security definer set search_path = public as $$
  with upto as (select (date_trunc('day', (now() at time zone 'Asia/Kolkata') - interval '6 hours') + interval '6 hours') at time zone 'Asia/Kolkata' as at),
  r as (
    select o.id, t.rider_score as stars, w.reasons, w.words
    from upto, orders o join order_ratings t on t.order_id = o.id left join order_words w on w.order_id = o.id and w.about = 'rider' and w.updated_at <= (select at from upto)
    where o.rider_id = auth.uid() and o.status = 'delivered' and t.rider_score is not null and t.updated_at <= upto.at and t.updated_at > upto.at - interval '7 days'
      and (o.session_id !~ '^[0-9a-f-]{36}$' or chose(o.session_id::uuid, 'P6'))
  ), c as (select r.stars = 5 as loved, x as reason, count(*) as n from r, unnest(r.reasons) x where x <> 'other' group by 1, 2)
  select case when auth.uid() is null then null else jsonb_build_object(
    'orders', (select count(*) from r), 'rider', (select round(avg(stars), 1) from r),
    'loved', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc, reason) from c where loved), '[]'),
    'better', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc, reason) from c where not loved), '[]'),
    'words', coalesce((select jsonb_agg(jsonb_build_object('stars', stars, 'words', words, 'reasons', reasons)) from (   -- in no order that means anything
      select r.stars, regexp_replace(r.words, '[0-9०-९]{5,}', '…', 'g') as words, array(select x from unnest(r.reasons) x where x <> 'other') as reasons from r where r.stars = 5 and r.words is not null order by md5(r.id::text) limit 10) q), '[]')) end
$$;
revoke all on function rider_said_v1() from public, anon; grant execute on function rider_said_v1() to authenticated;

-- 3 --
alter table consent_lines drop constraint consent_lines_purpose_check, add constraint consent_lines_purpose_check check (purpose in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'R1'));
create or replace function consent_set_v1(p_purpose text, p_given boolean, p_notice_version text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_purpose is null or p_purpose not in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'R1') then return jsonb_build_object('ok', false, 'error', 'bad_purpose'); end if;
  if nullif(btrim(p_notice_version), '') is null then return jsonb_build_object('ok', false, 'error', 'bad_notice'); end if;
  if p_given is null then return jsonb_build_object('ok', false, 'error', 'bad_given'); end if;
  insert into consent_lines (user_id, role, purpose, notice_version, given)
  values (auth.uid(), case when exists (select 1 from riders where user_id = auth.uid()) then 'rider' else 'customer' end, p_purpose, p_notice_version, p_given);
  return jsonb_build_object('ok', true);
end $$;
create function rider_place_yes_v1() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select given from consent_lines where user_id = auth.uid() and purpose = 'R1' order by at desc, id desc limit 1), false)
$$;
revoke all on function rider_place_yes_v1() from public, anon; grant execute on function rider_place_yes_v1() to authenticated;

-- 4 --
create or replace function tidy_v1() returns jsonb   -- each line alone: one that fails does not stop the others, and the watcher sees it
language plpgsql security definer set search_path = public as $$
declare v_done jsonb := '{}'; v_n bigint; r record;
begin
  for r in select * from (values
    ('job_history', 'delete from cron.job_run_details where end_time < now() - interval ''3 days'''),
    ('rider_places', 'delete from rider_pings where at < now() - interval ''30 days'''),   -- what the page Your location promises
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
