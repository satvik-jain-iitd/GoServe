// What the people of the crowd do (run by k6; city/crowd/crowd.mjs starts it). The calls are those of the web app of 24 Dec 2026.
import http from "k6/http";
import exec from "k6/execution";
import { sleep } from "k6";
import { Counter, Trend } from "k6/metrics";
import { WebSocket } from "k6/websockets";
const D = JSON.parse(open("/out/people.json")), DOOR = "http://127.0.0.1:54321", COLS = "id,session_id,kitchen_id,status,items,total_paise,bill,created_at,updated_at,rider_id,payment_method,paid_by";
const NAMES = ["app_status", "can_you_deliver", "kitchen_page", "menu", "quote", "place_order", "my_orders", "kitchen_reads", "kitchen_step", "rider_place", "rider_reads", "rider_step"];
const times = {}, bad = {}; for (const n of NAMES) { times[n] = new Trend(`t_${n}`, true); bad[n] = new Counter(`f_${n}`); }
const seen = new Trend("t_seen", true), placed = new Counter("placed"), lost = new Counter("not_delivered");
const TAIL = `${D.minutes * 60 + D.wait}s`;
export const options = {
  summaryTrendStats: ["count", "p(50)", "p(95)", "max"], discardResponseBodies: false,
  scenarios: {
    lookers: { executor: "constant-arrival-rate", exec: "look", rate: D.lookers, timeUnit: "1m", duration: `${D.minutes}m`, preAllocatedVUs: 20, maxVUs: 200 },
    buyers: { executor: "constant-arrival-rate", exec: "buy", rate: D.rate, timeUnit: "1m", duration: `${D.minutes}m`, preAllocatedVUs: 30, maxVUs: 400, gracefulStop: `${D.wait}s` },
    kitchen: { executor: "constant-vus", exec: "cook", vus: 1, duration: TAIL, gracefulStop: "5s" },
    riders: { executor: "constant-vus", exec: "ride", vus: D.riders.length, duration: TAIL, gracefulStop: "5s" },
  },
};
const head = (t) => ({ headers: { apikey: D.anon, authorization: `Bearer ${t}`, "content-type": "application/json" }, timeout: "30s" });
function call(name, method, path, body, t, fine = []) {
  const r = http.request(method, `${DOOR}${path}`, body ? JSON.stringify(body) : null, head(t));
  times[name].add(r.timings.duration);
  if ((r.status < 200 || r.status > 299) && !fine.includes(r.status)) { bad[name].add(1); if (exec.scenario.iterationInTest < 40) console.warn(`${name} ${r.status} ${String(r.body).slice(0, 160)}`); }
  try { return r.json(); } catch { return null; }
}
const rpc = (name, fn, body, t) => call(name, "POST", `/rest/v1/rpc/${fn}`, body, t);
function open_(t) {
  rpc("app_status", "app_status_v1", { p: { app: "customer", platform: "android" } }, t);
  call("can_you_deliver", "GET", "/functions/v1/serviceability?lat=28.5494&lng=77.2001&pin=110016", null, t);
  rpc("kitchen_page", "kitchen_page_v1", { p_kitchen: D.kitchen }, t);
  call("menu", "GET", `/rest/v1/menu_items?select=id,name,price_paise,image_url,veg,category,available,description&kitchen_id=eq.${D.kitchen}`, null, t);
}
export function look() { open_(D.anon); sleep(2); call("quote", "POST", "/functions/v1/quote", { kitchen_id: D.kitchen, lines: [{ menu_item_id: D.dish[exec.scenario.iterationInTest % D.dish.length], qty: 1, option_ids: [] }], address: { pin_code: "110016" }, no_coupon: true }, D.anon); }

export function buy() {
  const i = exec.scenario.iterationInTest, me = D.customers[i]; if (!me) return;
  open_(me.t); sleep(1 + Math.random() * 2);
  const lines = [{ menu_item_id: D.dish[i % D.dish.length], qty: 1 + (i % 3), option_ids: [] }];
  const q = call("quote", "POST", "/functions/v1/quote", { kitchen_id: D.kitchen, lines, address: { pin_code: "110016" }, no_coupon: true }, me.t);
  if (!q || !q.ok) return;
  const body = { kitchen_id: D.kitchen, lines, address: { pin_code: "110016", text: `Flat ${i}, Test Lane, Hauz Khas`, lat: 28.5494, lng: 77.2001, landmark: "Blue gate" }, app: { platform: "android", version: "crowd" }, method: "cod", no_coupon: true, idempotency_key: `crowd-${me.id}`, expected_to_pay_paise: q.to_pay_paise };
  const a = call("place_order", "POST", "/functions/v1/orders", body, me.t);
  if (!a || !a.ok) return;
  placed.add(1);
  if (i % 5 === 0) call("place_order", "POST", "/functions/v1/orders", body, me.t);   // each fifth phone lost the answer and asks again
  // The open page: a live line on his own orders, and a read every 30 seconds under it.
  const ws = new WebSocket(`${DOOR.replace("http", "ws")}/realtime/v1/websocket?apikey=${D.anon}&vsn=1.0.0`), topic = `realtime:orders-${me.id}`; let ref = 1, over = false;
  const send = (event, payload, to = topic) => ws.send(JSON.stringify({ topic: to, event, payload, ref: String(ref++) }));
  const end = (ok) => { if (over) return; over = true; if (!ok) lost.add(1); clearInterval(beat); clearInterval(read); clearTimeout(late); ws.close(); };
  let beat, read, late;
  const reread = () => { const r = call("my_orders", "GET", `/rest/v1/orders?select=${COLS}&session_id=eq.${me.id}&order=created_at.desc`, null, me.t); if (Array.isArray(r) && r[0] && r[0].status === "delivered") end(true); };
  ws.onopen = () => {
    send("phx_join", { config: { broadcast: { ack: false, self: false }, presence: { key: "" }, postgres_changes: [{ event: "*", schema: "public", table: "orders", filter: `session_id=eq.${me.id}` }] }, access_token: me.t });
    beat = setInterval(() => send("heartbeat", {}, "phoenix"), 25_000); read = setInterval(reread, 30_000); late = setTimeout(() => { reread(); end(false); }, (D.wait - 5) * 1000);
  };
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data); if (d.event !== "postgres_changes") return;
    const x = d.payload.data; if (x.commit_timestamp) seen.add(Math.max(0, Date.now() - Date.parse(x.commit_timestamp)));
    if (x.record && x.record.status === "delivered") end(true);
  };
  ws.onerror = () => { reread(); };
}

const STEP = { placed: "accept", accepted: "prepare", preparing: "ready" };
export function cook() {
  const list = call("kitchen_reads", "GET", `/rest/v1/orders?select=${COLS}&kitchen_id=eq.${D.kitchen}&status=in.(placed,accepted,preparing)&order=created_at`, null, D.cook.t);
  for (const o of Array.isArray(list) ? list.slice(0, 40) : []) call("kitchen_step", "POST", "/functions/v1/order-actions", { order_id: o.id, action: STEP[o.status] }, D.cook.t, [409]);
  sleep(2);
}
let mine;   // each phone takes its own rider in its first round; k6 numbers its phones over all the groups, so that number cannot be used
export function ride() {
  mine ??= exec.scenario.iterationInTest % D.riders.length; const me = D.riders[mine];
  rpc("rider_place", "rider_ping", { p_lat: 28.5494, p_lng: 77.2001 }, me.t);
  const list = call("rider_reads", "GET", `/rest/v1/orders?select=${COLS}&rider_id=eq.${me.id}&status=in.(accepted,preparing,ready,out_for_delivery)`, null, me.t);
  for (const o of Array.isArray(list) ? list : []) {
    if (o.status === "ready") call("rider_step", "POST", "/functions/v1/order-actions", { order_id: o.id, action: "pickup" }, me.t, [409]);
    if (o.status === "out_for_delivery") call("rider_step", "POST", "/functions/v1/order-actions", { order_id: o.id, action: "deliver", method: "cash" }, me.t, [409]);
  }
  sleep(4);
}
export function handleSummary(d) {
  const v = (n) => (d.metrics[n] ? d.metrics[n].values : {}), r = (x) => Math.round(x || 0), calls = {};
  for (const n of NAMES) { const t = v(`t_${n}`); if (t.count) calls[n] = { n: t.count, p50: r(t["p(50)"]), p95: r(t["p(95)"]), max: r(t.max), failed: v(`f_${n}`).count || 0 }; }
  const s = v("t_seen");
  return { "/out/summary.json": JSON.stringify({ calls, seen: { n: s.count || 0, p50: r(s["p(50)"]), p95: r(s["p(95)"]), max: r(s.max) }, counts: { placed: v("placed").count || 0, not_delivered: v("not_delivered").count || 0, dropped: v("dropped_iterations").count || 0 } }) };
}
