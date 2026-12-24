// A dinner rush on this machine: many people at once, through the same doors and with the same calls as the real apps. It answers two questions:
// how long does each call take when it is full, and is everything still right afterwards (one order each, everybody told, the money adds up)?
//   node city/crowd/crowd.mjs [orders a minute] [minutes] [people only looking, a minute]      (city/up.sh first; Docker runs the k6 load tool)
// The numbers say how our own work behaves and what gets slow first. They are not the numbers of the rented server: here one small machine is the server and the crowd at the same time.
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), RUN = process.env.CITY_RUN ?? "/tmp/goserve-city", OUT = `${RUN}/crowd`;
const [rate = 20, minutes = 3, lookers = 60] = process.argv.slice(2).map(Number), RIDERS = Number(process.env.RIDERS ?? 12), WAIT_S = 60;
const PG = "postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres", KITCHEN = "11111111-1111-1111-1111-111111111111";
const SECRET = "super-secret-jwt-token-with-at-least-32-characters-long";   // the city's own, on this machine only (city/up.sh)
const sql = (q) => execFileSync("psql", [PG, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", "set client_min_messages = warning", "-c", q], { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const rows = (q) => JSON.parse(sql(`select coalesce(json_agg(x), '[]') from (${q}) x`));
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url"), now = Math.floor(Date.now() / 1000);
const token = (id) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", aud: "authenticated", is_anonymous: false, iat: now, exp: now + 7200 })}`; return `${h}.${createHmac("sha256", SECRET).update(h).digest("base64url")}`; };

mkdirSync(OUT, { recursive: true });
const n = Math.ceil(rate * minutes * 1.1) + 5, make = (count, name) => Array.from({ length: count }, (_, i) => ({ id: randomUUID(), name: `${name} ${i + 1}`, i }));
const customers = make(n, "Guest"), riders = make(RIDERS, "Rider"), cooks = make(1, "Cook"), owners = make(1, "Owner"), all = [...customers, ...riders, ...cooks, ...owners];
sql(`do $$ begin perform set_config('goserve.reset', 'on', true); truncate orders, notices, notice_devices, order_events, run_log, order_trace, otp_asks, otp_codes, admin_log, money_log cascade; delete from riders; delete from kitchen_staff; delete from admins; delete from auth.users; end $$;
  update kitchens set open = true, active = true, opens_at = null, closes_at = null, lat = 28.5494, lng = 77.2001, radius_m = 5000, prep_minutes = 12, pin_codes = '{110016}', synthetic = false where id = '${KITCHEN}';
  update menu_items set available = true where kitchen_id = '${KITCHEN}';
  update settings set value = 'false' where name in ('orders_paused', 'pay_online_on', 'live_customers', 'drop_code_on', 'pickup_code_on'); update job_runs set last_error = null, last_error_at = null;
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, is_anonymous)
    select '00000000-0000-0000-0000-000000000000', x.id, 'authenticated', 'authenticated', x.id || '@goserve.test', now(), '{}', jsonb_build_object('full_name', x.name), now(), now(), '', '', '', '', false from json_to_recordset('${JSON.stringify(all)}') x(id uuid, name text);
  insert into kitchen_staff (kitchen_id, user_id) values ('${KITCHEN}', '${cooks[0].id}'); insert into admins (user_id) values ('${owners[0].id}');
  insert into riders (user_id, name, phone, online, lat, lng, located_at) select x.id, x.name, (9100000000 + x.i)::text, true, 28.5494, 77.2001, now() from json_to_recordset('${JSON.stringify(riders)}') x(id uuid, name text, i integer);
  insert into notice_devices (person, app, kind, address) select x.id::text, x.app, 'android', 'city-' || x.id from json_to_recordset('${JSON.stringify([...customers.map((c) => ({ id: c.id, app: "customer" })), ...riders.map((r) => ({ id: r.id, app: "rider" })), { id: cooks[0].id, app: "kitchen" }, { id: owners[0].id, app: "admin" }])}') x(id uuid, app text);`);
const history = Number(process.env.HISTORY ?? 0);   // orders of earlier days: a year of them must not make today slow
if (history) sql(`do $$ begin perform set_config('session_replication_role', 'replica', true); insert into orders (session_id, kitchen_id, status, items, total_paise, address, created_at, updated_at, delivered_at, payment_method, paid_by, cash_handed_at, client_order_key)
  select 'past-' || (g % 9000), '${KITCHEN}', 'delivered', '[{"name":"Dal Makhani","qty":1}]', 24000, 'x', now() - interval '2 days' - g * interval '10 minutes', now() - interval '2 days' - g * interval '10 minutes', now() - interval '2 days' - g * interval '10 minutes', 'cod', 'cash', now() - interval '2 days', 'past-' || g from generate_series(1, ${history}) g; end $$; analyze orders;`);
const keys = JSON.parse(readFileSync(`${RUN}/keys.json`, "utf8")), dish = rows(`select id from menu_items where kitchen_id = '${KITCHEN}' order by name`).map((d) => d.id);
writeFileSync(`${OUT}/people.json`, JSON.stringify({ anon: keys.anon, kitchen: KITCHEN, dish, rate, minutes, lookers, wait: WAIT_S, customers: customers.map((c) => ({ id: c.id, t: token(c.id) })), riders: riders.map((r) => ({ id: r.id, t: token(r.id) })), cook: { id: cooks[0].id, t: token(cooks[0].id) } }));
sql("select pg_stat_statements_reset()");

const ticks = [];   // the server's clock, as in real life
const clock = setInterval(() => { const p = spawn("psql", [PG, "-XqAt", "-c", "call tick_run()"]), at = Date.now(); p.on("close", () => ticks.push(Date.now() - at)); }, 15_000);
const k6 = spawn("docker", ["run", "--rm", "-i", "--network", "host", "--user", "0", "-v", `${resolve(HERE)}:/crowd:ro`, "-v", `${OUT}:/out`, "grafana/k6@sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e", "run", "--quiet", "--no-usage-report", "/crowd/crowd.js"], { stdio: ["ignore", "inherit", "inherit"] });
await new Promise((r) => k6.on("close", r));
sql("call tick_run()"); await new Promise((r) => setTimeout(r, 4000)); clearInterval(clock);

const one = (q) => rows(q)[0], result = JSON.parse(readFileSync(`${OUT}/summary.json`, "utf8")), c = result.counts;
const checks = [
  ["every order the phones heard a yes for is there, and no other", one("select count(*)::int as n from orders where session_id not like 'past-%'").n === c.placed, `${c.placed} heard, ${one("select count(*)::int as n from orders where session_id not like 'past-%'").n} there`],
  ["nobody has two", one("select count(*)::int as n from (select 1 from orders where session_id not like 'past-%' group by session_id having count(*) > 1) x").n === 0, ""],
  ["every order came to its end", one("select count(*)::int as n from orders where status not in ('delivered', 'cancelled')").n === 0, JSON.stringify(rows("select status, count(*)::int as n from orders where session_id not like 'past-%' group by 1"))],
  ["each step stands once in the order's story", one("select count(*)::int as n from (select 1 from order_events where event in ('order.accepted', 'order.ready', 'order.picked_up', 'order.delivered') group by order_id, event having count(*) > 1) x").n === 0, ""],
  ["the cash of the riders is the sum of the bills", one("select coalesce(sum(total_paise), 0)::bigint = coalesce((select sum(total_paise) from orders where session_id not like 'past-%' and status = 'delivered' and paid_by = 'cash'), 0) as ok from orders where session_id not like 'past-%' and status = 'delivered'").ok === true, ""],
  ["every customer was told that his food came", one("select count(*)::int as n from orders o where o.session_id not like 'past-%' and o.status = 'delivered' and not exists (select 1 from notices n join notice_sends s on s.notice_id = n.id where n.person = o.session_id and n.told_at is not null)").n === 0, ""],
  ["no function of ours broke", one("select count(*)::int as n from run_log where status >= 500").n === 0, JSON.stringify(rows("select workflow, status, left(error, 60) as error, count(*)::int as n from run_log where status >= 500 group by 1, 2, 3 order by 4 desc limit 6"))],
  ["no part of the clock failed", one("select count(*)::int as n from job_runs where last_error is not null").n === 0, JSON.stringify(rows("select name, left(last_error, 120) as error from job_runs where last_error is not null"))],
];
const wait = one("select percentile_disc(0.5) within group (order by d) as p50, percentile_disc(0.95) within group (order by d) as p95, max(d) as max, count(*)::int as n from (select extract(epoch from sent_at - made_at)::numeric(9,2) as d from notice_sends where sent_at is not null) x");
const slow = rows("select left(regexp_replace(query, '\\s+', ' ', 'g'), 130) as what, calls::int, round(mean_exec_time::numeric, 1) as mean_ms, round(total_exec_time::numeric) as total_ms from pg_stat_statements where query not ilike '%pg_stat%' and query not ilike '%auth.users (instance%' order by total_exec_time desc limit 14");
const report = { when: new Date().toISOString(), rate, minutes, lookers, history, calls: result.calls, seen: result.seen, checks: checks.map(([what, ok, more]) => ({ what, ok, more })), alerts_s: wait, clock_ms: ticks, slow, counts: c };
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(`\n${rate} orders and ${lookers} lookers a minute, ${minutes} minutes, ${history} old orders`);
for (const [k, v] of Object.entries(result.calls)) console.log(`${k.padEnd(26)} ${String(v.n).padStart(6)} calls   half under ${String(v.p50).padStart(5)} ms   95 of 100 under ${String(v.p95).padStart(5)} ms   worst ${String(v.max).padStart(6)} ms   failed ${v.failed}`);
console.log(`a change reaches the open phone: half under ${result.seen.p50} ms, 95 of 100 under ${result.seen.p95} ms (${result.seen.n})`);
console.log(`an alert waits to be sent: half under ${wait.p50} s, 95 of 100 under ${wait.p95} s, worst ${wait.max} s (${wait.n})`);
console.log(`the clock's step: worst ${Math.max(0, ...ticks)} ms of 15,000`);
for (const [what, ok, more] of checks) console.log(`${ok ? "right" : "WRONG"}  ${what}  ${ok ? "" : more}`);
for (const s of slow.slice(0, 8)) console.log(`${String(s.total_ms).padStart(8)} ms in all  ${String(s.calls).padStart(6)} x ${String(s.mean_ms).padStart(7)} ms  ${s.what}`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
