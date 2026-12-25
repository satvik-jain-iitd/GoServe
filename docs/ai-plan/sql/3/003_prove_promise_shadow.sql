-- Epic 3, story 3-S13: the learned promise watches on the test server, then 14 pilot days at one kitchen.
-- Read-only: every line is a select. It adds no table, function, trigger or row. Safe to run twice.
-- Not a server change. The owner's yes is for the apply it checks: 001_promise_p80_v1.sql (3-S12) and
--   002_promise_shadow.sql (3-S17), on the test server only, after F2's 001_decision_lines.sql (F2-S16) and
--   004_promise_line.sql (F2-S18). The outcome fill (F2's 006_outcome_fill.sql) is not needed: delivered_at is read from orders.
-- Run as an admin (decision_lines is admin read only, F2-S16) or in the SQL editor of the test server.
-- Set the psql variables first: kitchen_id, since (the time the 5 test orders began), from_day and to_day (India days, both inside).
-- How to run: psql -v kitchen_id=<uuid> -v since=<time> -v from_day=<day> -v to_day=<day> -f this file. `supabase db query` cannot read psql variables: there, replace the four values by hand.
-- Personal data (F6): ids, times and minutes only. No name, phone, address, drop point, lat or lng is read.
-- The scorecard is the SQL twin of promiseScore (packages/brain/src/promiseScore.ts, 3-S07) on the replay columns of
--   promiseReplay (3-S08): n delivered, onTimeShare (took <= promised), meanEarlyMin (mean of max(0, promised - took)),
--   both rounded to 2. Took minutes are exact, as minutesBetween (time.ts). The p80 rule's promise is the shadow's
--   promisedMin when its status is 'ok'; else its fallback, the fixed promise of the line (promiseP80 falls back to fixedMin).
-- 200 delivered orders: the floor of the epic's eval (min_quality_score, docs/ai-plan/epics/3.json). Under it, no switch.
-- Partner files: docs/ai-plan/sql/3/001_promise_p80_v1.sql (params promise_rules, promise_p80_v1),
--   docs/ai-plan/sql/3/002_promise_shadow.sql (trigger promise_shadow, decision_lines.shadow),
--   docs/ai-plan/sql/F2/004_promise_line.sql (the 'promise' line: chose { promisedAt, promisedMin }),
--   docs/ai-plan/sql/F2/001_decision_lines.sql (decision_lines). The pattern of a proof file: docs/ai-plan/sql/F1/003_prove_the_record.sql.
-- Web refs (origin/main d7bd1305):
--   orders (id, kitchen_id, status, created_at default now()), app/supabase/migrations/0001_schema.sql:19-30;
--   orders.promised_at = now() + promise_min, before insert, supabase/migrations/20261028030000_on_time_promise.sql:8,18-25;
--   orders.delivered_at, supabase/migrations/20261114090000_rider_change_paid.sql:3-11;
--   params (session_id, key, value, version, kitchen_id), as read in 20261028030000_on_time_promise.sql:13.

-- check 1: the shadow is switched on.
-- expect: 1 row, mode shadow, version 1
select version, value ->> 'mode' as mode from params
where session_id = 'global' and key = 'promise_rules' and kitchen_id is null
order by version desc limit 1;

-- check 2: place 5 test orders at kitchen :kitchen_id after :since. Each has one promise line, promise 45 and a shadow.
-- expect: 5 rows. promised_min 45, line_min 45, rule_version 'promise_fixed@1', adviser 'promise_p80', version '1',
--   shadow_status 'ok' or 'no_answer' (a test kitchen with fewer than 20 past orders this India hour says 'no_answer')
select o.id as order_id,
       extract(epoch from (o.promised_at - o.created_at)) / 60 as promised_min,
       (d.chose ->> 'promisedMin')::integer as line_min,
       d.rule_version,
       d.shadow ->> 'adviser' as adviser,
       d.shadow ->> 'version' as version,
       d.shadow -> 'chose' ->> 'status' as shadow_status,
       d.shadow -> 'chose' ->> 'promisedMin' as shadow_min
from orders o
left join decision_lines d on d.order_id = o.id and d.kind = 'promise'
where o.kitchen_id = :'kitchen_id' and o.created_at >= :'since'
order by o.created_at;
-- expect: 0 (no test order without a line, a shadow, or a promise of exactly 45 minutes)
select count(*) from orders o
where o.kitchen_id = :'kitchen_id' and o.created_at >= :'since'
  and (o.promised_at is distinct from o.created_at + interval '45 minutes'
    or not exists (select 1 from decision_lines d
                   where d.order_id = o.id and d.kind = 'promise'
                     and (d.chose ->> 'promisedMin')::integer = 45
                     and d.shadow ->> 'adviser' = 'promise_p80'));

-- check 3: after 14 pilot days at one kitchen, the scorecard. Both rules side by side, one row each.
-- expect: 2 rows, rule 'fixed' and 'p80', the same n; days 14; answered = lines whose shadow said 'ok'.
--   n under 200: verdict 'too few orders: no switch' on both rows. Else: 'enough orders: F4 gate may judge'.
with lines as (
  select d.chose, d.shadow, o.status, o.created_at, o.delivered_at
  from decision_lines d
  join orders o on o.id = d.order_id
  where d.kind = 'promise'
    and o.kitchen_id = :'kitchen_id'
    and o.created_at >= (:'from_day'::date)::timestamp at time zone 'Asia/Kolkata'
    and o.created_at < (:'to_day'::date + 1)::timestamp at time zone 'Asia/Kolkata'
), scored as (
  select r.rule, r.promised_min,
         extract(epoch from (l.delivered_at - l.created_at)) / 60 as took_min,
         (l.created_at at time zone 'Asia/Kolkata')::date as india_day,
         (l.shadow -> 'chose' ->> 'status') = 'ok' as answered
  from lines l
  cross join lateral (values
    ('fixed', (l.chose ->> 'promisedMin')::numeric),
    ('p80', case when l.shadow -> 'chose' ->> 'status' = 'ok'
                 then (l.shadow -> 'chose' ->> 'promisedMin')::numeric
                 else (l.chose ->> 'promisedMin')::numeric end)
  ) as r (rule, promised_min)
  where l.status = 'delivered' and l.delivered_at is not null
)
select rule,
       count(*) as n,
       round(avg(case when took_min <= promised_min then 1 else 0 end)::numeric, 2) as on_time_share,
       round(avg(greatest(0, promised_min - took_min))::numeric, 2) as mean_early_min,
       count(distinct india_day) as days,
       count(*) filter (where answered) as answered,
       case when count(*) < 200 then 'too few orders: no switch'
            else 'enough orders: F4 gate may judge' end as verdict
from scored
group by rule
order by rule;
-- expect: 0 rows on a kitchen with no delivered promise line in those days (no score, never 0, as promiseScore gives null)

-- undo: nothing to undo; this file only reads.
