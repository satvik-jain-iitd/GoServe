// Story #351: POST /push/register and POST /push/notify, built with a TEST DOUBLE (FakePush) until the owner's FCM and Apple Developer clicks.
// Scenario: Given a device token, when an order changes, then a push is sent to Android or iOS. Everything is in process, no network.
import { assertEquals } from "jsr:@std/assert@1";
import { makeHandler, type Deps } from "./index.ts";
import { FakePush } from "../_shared/push.ts";
import { parseBody, type WebDeps, type WebJob } from "./index.ts";

const O = "7e57ab1e-0000-4000-8000-0000000000f1";
const SECRET = "test-notify-secret";
let fake: FakePush;
const saved: unknown[][] = [];
const forgotten: string[] = [];
const deps = (o: Partial<Deps> = {}): Deps => ({
  session: async (req) => (req.headers.get("authorization") ? "u1" : null),
  push: fake,
  register: async (...a) => { saved.push(a); return { ok: true }; },
  job: async () => ({ ok: true, status: "accepted", devices: [{ platform: "android", token: "tok-a" }, { platform: "ios", token: "tok-i" }] }),
  forget: async (t) => { forgotten.push(t); },
  secret: () => SECRET, ...o,
});
const post = (h: ReturnType<typeof makeHandler>, route: string, b: unknown, headers: Record<string, string> = { authorization: "Bearer t" }, method = "POST") =>
  h(new Request(`https://x.test/push/${route}`, { method, headers: { "content-type": "application/json", ...headers }, body: method === "POST" ? JSON.stringify(b) : undefined }));
const reset = () => { fake = new FakePush(); saved.length = 0; forgotten.length = 0; };

Deno.test("register: a signed-in device is saved with its platform", async () => {
  reset();
  const res = await post(makeHandler(deps()), "register", { platform: "ios", token: "tok-i" });
  assertEquals([res.status, (await res.json()).ok], [200, true]);
  assertEquals(saved, [["u1", "ios", "tok-i"]]);
});

Deno.test("register: no login is 401, a bad body is 400, a refusal keeps its code, a dead database is 502 with no detail", async () => {
  reset();
  assertEquals((await post(makeHandler(deps()), "register", { platform: "ios", token: "t" }, {})).status, 401);
  for (const b of [{}, { platform: "windows", token: "t" }, { platform: "ios", token: "" }, { platform: "ios", token: 5 }]) {
    assertEquals((await post(makeHandler(deps()), "register", b)).status, 400, JSON.stringify(b));
  }
  const refused = await post(makeHandler(deps({ register: async () => ({ ok: false, error: "invalid_request", message: "m" }) })), "register", { platform: "ios", token: "t" });
  assertEquals(refused.status, 400);
  const dead = await post(makeHandler(deps({ register: async () => { throw new Error("db host 10.0.0.1 down"); } })), "register", { platform: "ios", token: "t" });
  assertEquals([dead.status, JSON.stringify(await dead.json()).includes("10.0.0.1")], [502, false]);
  assertEquals(saved.length, 0);
});

Deno.test("notify: every device of the order gets a push that says the order status", async () => {
  reset();
  const res = await post(makeHandler(deps()), "notify", { order_id: O }, { "x-push-secret": SECRET });
  assertEquals(res.status, 200);
  assertEquals((await res.json()).sent, 2);
  assertEquals(fake.sent.map((s) => [s.platform, s.token, s.title, s.body]), [
    ["android", "tok-a", "Cooking now", "The kitchen accepted your order."],
    ["ios", "tok-i", "Cooking now", "The kitchen accepted your order."],
  ]);
});

Deno.test("notify: a wrong or missing secret is 401 and nothing is sent; an unset secret is 503", async () => {
  reset();
  for (const h of [{} as Record<string, string>, { "x-push-secret": "nope" }]) {
    assertEquals((await post(makeHandler(deps()), "notify", { order_id: O }, h)).status, 401);
  }
  assertEquals((await post(makeHandler(deps({ secret: () => "" })), "notify", { order_id: O }, { "x-push-secret": "" })).status, 503);
  assertEquals(fake.sent.length, 0);
});

Deno.test("notify: a token the push service says is gone is forgotten; other failures are counted, not hidden", async () => {
  reset();
  fake.gone.add("tok-a"); fake.broken.add("tok-i");
  const res = await post(makeHandler(deps()), "notify", { order_id: O }, { "x-push-secret": SECRET });
  const o = await res.json();
  assertEquals([res.status, o.sent, o.failed, o.forgotten], [200, 0, 1, 1]);
  assertEquals(forgotten, ["tok-a"]);
});

Deno.test("notify: an unknown order is 404, a bad order id is 400, no device is a quiet 200", async () => {
  reset();
  const h = { "x-push-secret": SECRET };
  assertEquals((await post(makeHandler(deps({ job: async () => ({ ok: false, error: "order_not_found", message: "m" }) })), "notify", { order_id: O }, h)).status, 404);
  assertEquals((await post(makeHandler(deps()), "notify", { order_id: "x" }, h)).status, 400);
  const none = await post(makeHandler(deps({ job: async () => ({ ok: true, status: "placed", devices: [] }) })), "notify", { order_id: O }, h);
  assertEquals([none.status, (await none.json()).sent], [200, 0]);
});

Deno.test("other methods and routes: 405 and 404", async () => {
  reset();
  assertEquals((await post(makeHandler(deps()), "register", null, {}, "GET")).status, 405);
  assertEquals((await post(makeHandler(deps()), "nope", {})).status, 404);
});

// Story #1067: POST /push/web, the database's immediate ask for one outbox row.
const sentWeb: { endpoint: string; payload: unknown }[] = [];
const webLog: string[] = [];
const JOB: WebJob = { ok: true, done: false, subscriptions: [
  { endpoint: "https://p.example/a", p256dh: "k1", auth: "a1", message: { title: "GoServe", body: "Your order is ready.", order_id: "o1", status: "ready" } },
  { endpoint: "https://p.example/b", p256dh: "k2", auth: "a2", message: null },
] };
const doneNotes: (string | undefined)[] = [];
const web = (o: Partial<WebDeps> = {}, status: Record<string, number> = {}): WebDeps => ({
  send: async (s, payload) => { sentWeb.push({ endpoint: s.endpoint, payload: JSON.parse(payload) }); return { status: status[s.endpoint] ?? 201 }; },
  job: async (id) => { webLog.push(`job ${id}`); return JOB; },
  forget: async (e) => { webLog.push(`forget ${e}`); },
  done: async (id, sent, failed, note) => { webLog.push(`done ${id} ${sent} ${failed}`); doneNotes.push(note); },
  ...o,
});
const resetWeb = () => { sentWeb.length = 0; webLog.length = 0; };
const SEC = { "x-push-secret": SECRET };

Deno.test("web: every subscription gets one push with the words inside (a generic line when there are none), then the row is reported", async () => {
  resetWeb();
  const res = await post(makeHandler(deps({ web: web() })), "web", { outbox_id: 7 }, SEC);
  assertEquals([res.status, await res.json()], [200, { ok: true, sent: 2, failed: 0, forgotten: 0 }]);
  assertEquals(sentWeb, [
    { endpoint: "https://p.example/a", payload: { title: "Food is ready", body: "Your order is ready.", order_id: "o1", status: "ready", url: null } },
    { endpoint: "https://p.example/b", payload: { title: "Order update", body: "Your order has an update.", order_id: null, status: null, url: null } },
  ]);
  assertEquals(webLog, ["job 7", "done 7 2 0"]);
});

Deno.test("web: a kitchen alert carries the url its tap opens, so the cook lands in /kitchen/", async () => {
  resetWeb();
  const kitchen: WebJob = { ok: true, done: false, subscriptions: [{ endpoint: "https://p.example/a", p256dh: "k1", auth: "a1", message: { title: "GoServe Kitchen", body: "New order abcd1234 · 2 items", order_id: "o1", status: "kitchen_new", url: "/kitchen/" } }] };
  await post(makeHandler(deps({ web: web({ job: async () => kitchen }) })), "web", { outbox_id: 8 }, SEC);
  assertEquals(sentWeb, [{ endpoint: "https://p.example/a", payload: { title: "GoServe Kitchen", body: "New order abcd1234 · 2 items", order_id: "o1", status: "kitchen_new", url: "/kitchen/" } }]);
});

Deno.test("web: a dead subscription (404 or 410) is forgotten, another failure is counted and the row is not marked sent when nothing went out", async () => {
  resetWeb();
  const gone = await post(makeHandler(deps({ web: web({}, { "https://p.example/a": 410, "https://p.example/b": 404 }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals(await gone.json(), { ok: true, sent: 0, failed: 0, forgotten: 2 });
  assertEquals(webLog, ["job 7", "forget https://p.example/a", "forget https://p.example/b", "done 7 0 0"]);
  resetWeb();
  const bad = await post(makeHandler(deps({ web: web({}, { "https://p.example/a": 500, "https://p.example/b": 429 }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals(await bad.json(), { ok: true, sent: 0, failed: 2, forgotten: 0 });
  assertEquals(webLog, ["job 7", "done 7 0 2"]);
  resetWeb();
  const thrown = await post(makeHandler(deps({ web: web({ send: async () => { throw new Error("network down"); } }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals((await thrown.json()).failed, 2);
});

Deno.test("web: a row already sent or claimed by the retry sends nothing", async () => {
  resetWeb();
  const res = await post(makeHandler(deps({ web: web({ job: async () => ({ ok: true, done: true, subscriptions: [] }) }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals(await res.json(), { ok: true, skipped: true });
  assertEquals(sentWeb, []);
  assertEquals(webLog, []);   // no done call: the row is not touched
});

Deno.test("web: no secret header is 401, a bad id is 400, missing VAPID secrets is 503 and claims nothing, a dead database is 502 with no detail", async () => {
  resetWeb();
  assertEquals((await post(makeHandler(deps({ web: web() })), "web", { outbox_id: 7 }, {})).status, 401);
  for (const b of [{}, { outbox_id: "7" }, { outbox_id: 0 }, { outbox_id: 1.5 }, { outbox_id: null }]) assertEquals((await post(makeHandler(deps({ web: web() })), "web", b, SEC)).status, 400, JSON.stringify(b));
  const off = await post(makeHandler(deps({ web: web({ send: null }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals([off.status, (await off.json()).error], [503, "web_not_configured"]);
  assertEquals(webLog, []);   // the row was not claimed
  const dead = await post(makeHandler(deps({ web: web({ job: async () => { throw new Error("db host 10.0.0.1 down"); } }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals([dead.status, JSON.stringify(await dead.json()).includes("10.0.0.1")], [502, false]);
  assertEquals((await post(makeHandler(deps({ web: web() })), "web", { outbox_id: 7 }, SEC, "GET")).status, 405);
});

Deno.test("web: why the last send failed goes to the report as a short note (a status, or the error's name and start with any address cut out)", async () => {
  resetWeb(); doneNotes.length = 0;
  await post(makeHandler(deps({ web: web({}, { "https://p.example/a": 403, "https://p.example/b": 500 }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals(doneNotes, ["status 500"]);
  doneNotes.length = 0;
  await post(makeHandler(deps({ web: web({ send: async () => { throw new TypeError("fetch failed for https://secret.example/x?token=abc"); } }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals(doneNotes, ["threw TypeError: fetch failed for [url]"]);
  doneNotes.length = 0;
  await post(makeHandler(deps({ web: web() })), "web", { outbox_id: 7 }, SEC);
  assertEquals(doneNotes, [undefined]);   // all went out: no note
});

Deno.test("parseBody: an empty answer (a function that returns nothing) is null, a JSON answer is read", () => {
  assertEquals(parseBody(""), null);
  assertEquals(parseBody('{"ok":true}'), { ok: true });
});

Deno.test("item 26 notify: the status arriving says the rider is at the door", async () => {
  reset();
  const res = await post(makeHandler(deps({ job: async () => ({ ok: true, status: "arriving", devices: [{ platform: "android", token: "tok-a" }] }) })), "notify", { order_id: O }, { "x-push-secret": SECRET });
  assertEquals((await res.json()).sent, 1);
  assertEquals(fake.sent.map((s) => s.body), ["Your rider is at your door."]);
});

Deno.test("item 5 notify: every native send leaves one trace line with the counts; a failing trace does not fail the push", async () => {
  reset();
  const lines: unknown[][] = [];
  const res = await post(makeHandler(deps({ trace: async (...a) => { lines.push(a); } })), "notify", { order_id: O }, { "x-push-secret": SECRET });
  assertEquals((await res.json()).sent, 2);
  assertEquals(lines, [[O, "accepted", 2, 0, 0]]);
  const res2 = await post(makeHandler(deps({ trace: async () => { throw new Error("db down"); } })), "notify", { order_id: O }, { "x-push-secret": SECRET });
  assertEquals(res2.status, 200);
});

// Story 1896: the Android order card reads the kitchen, the line under the step and the two phones from the push message.
Deno.test("notify: the message carries kitchen, line (the same words as the body), kitchen phone and, once the rider has the order, rider phone; no distance, no clock", async () => {
  reset();
  const job = { ok: true as const, status: "out_for_delivery", eta_min: 9, kitchen: "Hauz Khas Kitchen", kitchen_phone: "9000000001", rider_phone: "9000000002", devices: [{ platform: "android" as const, token: "tok-a" }] };
  const res = await post(makeHandler(deps({ job: async () => job })), "notify", { order_id: O }, { "x-push-secret": SECRET });
  assertEquals(res.status, 200);
  const m = fake.sent[0] as Record<string, unknown>;
  assertEquals([m.kitchen, m.line, m.kitchen_phone, m.rider_phone, m.eta_min], ["Hauz Khas Kitchen", "Your order is on the way.", "9000000001", "9000000002", 9]);
  assertEquals(m.line, m.body);   // one source for the words
  for (const k of Object.keys(m)) assertEquals(/dist|km|clock|time|pin/i.test(k), false, k);
});

Deno.test("notify: before a rider has the order the message has no rider phone", async () => {
  reset();
  const job = { ok: true as const, status: "preparing", eta_min: 20, kitchen: "Hauz Khas Kitchen", kitchen_phone: "9000000001", devices: [{ platform: "android" as const, token: "tok-a" }] };
  await post(makeHandler(deps({ job: async () => job })), "notify", { order_id: O }, { "x-push-secret": SECRET });
  const m = fake.sent[0] as Record<string, unknown>;
  assertEquals(m.rider_phone ?? null, null);
  assertEquals(m.kitchen, "Hauz Khas Kitchen");
});

// Story 1936: the title is the fact (the words of capsuleView), never the app name: the iPhone adds "from GoServe" itself.
const TITLES: [string, string][] = [["placed", "Order placed"], ["accepted", "Cooking now"], ["preparing", "Cooking now"], ["ready", "Food is ready"], ["out_for_delivery", "On the way"], ["arriving", "At your door"], ["delivered", "Delivered"], ["cancelled", "Order cancelled"], ["open", "Kitchen is open"]];
Deno.test("story 1936 notify: every order step has its own title and none is GoServe; an unknown step says Order update", async () => {
  for (const [status, title] of [...TITLES, ["something_new", "Order update"]]) {
    reset();
    await post(makeHandler(deps({ job: async () => ({ ok: true, status, devices: [{ platform: "ios" as const, token: "tok-i" }] }) })), "notify", { order_id: O }, SEC);
    assertEquals(fake.sent[0].title, title, status);
  }
});

Deno.test("story 1936 web: the title is the fact for the step and keeps the minutes the database leads with (25 min • On the way); a kitchen alert keeps its own title", async () => {
  resetWeb();
  const sub = (title: string, status: string) => ({ endpoint: `https://p.example/${status}`, p256dh: "k", auth: "a", message: { title, body: "b", order_id: "o1", status } });
  const job: WebJob = { ok: true, done: false, subscriptions: [sub("GoServe", "preparing"), sub("25 min \u2022 GoServe", "out_for_delivery"), sub("GoServe", "door_check"), sub("GoServe", "cancelled"), sub("GoServe", "open"), sub("GoServe Kitchen", "kitchen_new")] };
  await post(makeHandler(deps({ web: web({ job: async () => job }) })), "web", { outbox_id: 9 }, SEC);
  assertEquals(sentWeb.map((w) => (w.payload as { title: string }).title), ["Cooking now", "25 min \u2022 On the way", "At your door", "Order cancelled", "Kitchen is open", "GoServe Kitchen"]);
});

// 24 Dec: the call button never dials a stranger. The database says whose number it is; the message passes it on, null when there is none.
Deno.test("notify: the message says whose number the call button has", async () => {
  for (const call of ["support", null]) {
    reset();
    const job = { ok: true as const, status: "ready", kitchen: "K", rider_phone: call ? "9000000009" : null, call, devices: [{ platform: "android" as const, token: "tok-a" }] };
    await post(makeHandler(deps({ job: async () => job })), "notify", { order_id: O }, SEC);
    const m = fake.sent[0] as Record<string, unknown>;
    assertEquals([m.call, m.rider_phone], [call, call ? "9000000009" : null]);
  }
});

// 24 Dec: the native kitchen app. The keys are the ones its own prompt asks for (goserve-native, web-kitchen-alert-native-prompt.md); done is new: it stops a ringing phone.
const RING = { kind: "kitchen_alert", status: "new", order_id: O, title: "GoServe Kitchen", body: "New order #7e57ab1e · 3 items", url: "/kitchen/" };
const kitchenJob = (o: Partial<WebJob> = {}): WebJob => ({ ok: true, done: false, subscriptions: [], devices: [{ platform: "android", token: "tok-cook" }], device_message: RING, ...o });

Deno.test("web: a kitchen alert goes to the cook's native app too, with exactly the message of the database, and leaves one trace line", async () => {
  reset(); resetWeb();
  const lines: unknown[][] = [];
  const res = await post(makeHandler(deps({ trace: async (...a) => { lines.push(a); }, web: web({ job: async () => kitchenJob() }) })), "web", { outbox_id: 9 }, SEC);
  assertEquals(await res.json(), { ok: true, sent: 1, failed: 0, forgotten: 0 });
  assertEquals(fake.sent as unknown, [{ platform: "android", token: "tok-cook", ...RING }]);
  assertEquals([sentWeb, webLog, lines], [[], ["done 9 1 0"], [[O, "kitchen_new", 1, 0, 0]]]);
});

Deno.test("web: browser and native app together, one row, both are reached", async () => {
  reset(); resetWeb();
  const subs = [{ endpoint: "https://p.example/a", p256dh: "k1", auth: "a1", message: { title: "GoServe Kitchen", body: RING.body, order_id: O, status: "kitchen_new", url: "/kitchen/" } }];
  const res = await post(makeHandler(deps({ web: web({ job: async () => kitchenJob({ subscriptions: subs }) }) })), "web", { outbox_id: 9 }, SEC);
  assertEquals([(await res.json()).sent, sentWeb.length, fake.sent.length], [2, 1, 1]);
});

Deno.test("web: a native token that is gone is forgotten; a failed ring keeps the row for the retry and says why", async () => {
  reset(); resetWeb(); fake.gone.add("tok-cook");
  assertEquals(await (await post(makeHandler(deps({ web: web({ job: async () => kitchenJob() }) })), "web", { outbox_id: 9 }, SEC)).json(), { ok: true, sent: 0, failed: 0, forgotten: 1 });
  assertEquals(forgotten, ["tok-cook"]);
  reset(); resetWeb(); fake.broken.add("tok-cook"); doneNotes.length = 0;
  assertEquals((await (await post(makeHandler(deps({ web: web({ job: async () => kitchenJob() }) })), "web", { outbox_id: 9 }, SEC)).json()).failed, 1);
  assertEquals([webLog, doneNotes], [["done 9 0 1"], ["native 1 failed"]]);
});

Deno.test("web: a customer's row never reaches a native device through this route", async () => {
  reset(); resetWeb();
  await post(makeHandler(deps({ web: web() })), "web", { outbox_id: 7 }, SEC);
  assertEquals(fake.sent, []);
});

Deno.test("web: the sender hears which order and step a push is about, so the push service can drop older ones", async () => {
  resetWeb();
  const about: unknown[] = [];
  await post(makeHandler(deps({ web: web({ send: async (_s, _p, a) => { about.push(a); return { status: 201 }; } }) })), "web", { outbox_id: 7 }, SEC);
  assertEquals(about, [{ order_id: "o1", status: "ready" }, { order_id: undefined, status: undefined }]);
});

// 24 Dec (CR-0175): POST /push/send. The database decides who, when, how loud and the words; this only carries.
import { sendNotices, type NoticeDeps } from "./index.ts";
import type { Row, Told } from "../_shared/push.ts";
const line = (send: number, kind: Row["kind"], address: string, more: Partial<Row["message"]> = {}): Row => ({
  send, kind, address, p256dh: kind === "web" ? "k" : null, auth: kind === "web" ? "a" : null, old: false, ttl: 600,
  message: { title: "New order", body: "2 dishes", v: 2, send, receipt: `r${send}`, kind: "k_new", app: "kitchen", tag: `order:${O}`, level: "ring", ...more },
});
const box = (rows: Row[], o: Partial<NoticeDeps> = {}) => {
  const told: Told[] = [], web: unknown[][] = [];
  let left = [...rows];
  const d: NoticeDeps = {
    take: async (n) => { const now = left.slice(0, n); left = left.slice(n); return now; },
    done: async (t) => { told.push(...t); },
    web: async (...a) => { web.push(a); return { status: a[0].endpoint.endsWith("dead") ? 410 : a[0].endpoint.endsWith("busy") ? 503 : 201 }; }, ...o,
  };
  return { d, told, web };
};

Deno.test("send: web, android and ios each go their own way, and each line is told how it went", async () => {
  reset();
  fake.gone.add("tok-dead"); fake.broken.add("tok-broken");
  const { d, told, web } = box([line(1, "web", "https://p.example/a"), line(2, "web", "https://p.example/dead"), line(3, "web", "https://p.example/busy"), line(4, "android", "tok-a"), line(5, "android", "tok-dead"), line(6, "ios", "tok-i"), line(7, "android", "tok-broken")]);
  assertEquals(await sendNotices(fake, d), { sent: 3, failed: 2, forgotten: 2 });
  assertEquals(told.map((t) => [t.send, t.ok, !!t.gone]), [[1, true, false], [2, false, true], [3, false, false], [4, true, false], [5, false, true], [6, true, false], [7, false, false]]);
  assertEquals(told[2].error, "status 503");
  assertEquals(fake.notices.map((n) => n.address), ["tok-a", "tok-i"]);
  assertEquals(JSON.parse(web[0][1] as string).receipt, "r1");
  assertEquals((web[0][2] as { topic: string; ttl: number; quiet: boolean }).ttl, 600);
});

Deno.test("send: 100 phones go twenty at a time, and one that hangs holds back only its own twenty", async () => {
  reset();
  let now = 0, most = 0;
  const { d, told } = box(Array.from({ length: 100 }, (_, i) => line(i + 1, "web", `https://p.example/${i}`)), {
    web: async () => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 2)); now--; return { status: 201 }; },
  });
  assertEquals((await sendNotices(fake, d)).sent, 100);
  assertEquals([most, told.length], [20, 100]);
});

Deno.test("send: what went out is written down after each twenty, so a call cut off never sends those again", async () => {
  reset();
  const writes: number[] = [];
  const { d } = box(Array.from({ length: 45 }, (_, i) => line(i + 1, "web", `https://p.example/${i}`)), { done: async (t) => { writes.push(t.length); } });
  await sendNotices(fake, d);
  assertEquals(writes, [20, 20, 5]);
});

Deno.test("send: it stops taking new lines after 15 seconds; the next round has them", async () => {
  reset();
  let t = 0, takes = 0;
  const d: NoticeDeps = { take: async () => { takes++; t += 8000; return [line(takes, "web", "https://p.example/a")]; }, done: async () => {}, web: async () => ({ status: 201 }) };
  await sendNotices(fake, d, () => t);
  assertEquals(takes, 2);
});

Deno.test("send: no keys means a failure that says so, never a silent success; an error never carries an address", async () => {
  reset();
  const { d, told } = box([line(1, "web", "https://p.example/a"), line(2, "telegram", "123")], { web: null });
  await sendNotices(fake, d);
  assertEquals(told.map((t) => [t.ok, t.error]), [[false, "web_not_configured"], [false, "telegram_not_configured"]]);
  const two = box([line(3, "web", "https://p.example/secret")], { web: async () => { throw new Error("cannot reach https://p.example/secret now"); } });
  await sendNotices(fake, two.d);
  assertEquals(two.told[0].error, "cannot reach [url] now");
});

Deno.test("send: telegram gets the title and the body as text", async () => {
  reset();
  const texts: string[][] = [];
  const { d, told } = box([line(1, "telegram", "123", { app: "admin", title: "No cook has answered", body: "Order A1B2, 6 minutes" })], { telegram: async (c, x) => { texts.push([c, x]); return { gone: false }; } });
  await sendNotices(fake, d);
  assertEquals([texts, told[0].ok], [[["123", "No cook has answered\nOrder A1B2, 6 minutes"]], true]);
});

Deno.test("send: only the database may call it", async () => {
  reset();
  const { d } = box([line(1, "web", "https://p.example/a")]);
  const h = makeHandler(deps({ notices: d }));
  assertEquals((await post(h, "send", {})).status, 401);
  assertEquals((await post(h, "send", {}, { "x-push-secret": "wrong" })).status, 401);
  const r = await post(h, "send", {}, { "x-push-secret": SECRET });
  assertEquals([r.status, await r.json()], [200, { ok: true, sent: 1, failed: 0, forgotten: 0 }]);
  assertEquals((await post(makeHandler(deps()), "send", {}, { "x-push-secret": SECRET })).status, 503);
});
