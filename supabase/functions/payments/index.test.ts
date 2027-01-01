// Story #348: POST /payments/create and POST /payments/webhook, built with a TEST DOUBLE (FakeGateway) until the owner's Razorpay KYC click.
// The webhook checks an HMAC-SHA256 signature over `provider_order_id|provider_payment_id` with OUR secret (the Razorpay shape): a bad one is 400 and writes
// nothing. The state is in the database (scripts/test_payments.py); the gateway is an injected dep. Everything is in process, no network.
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { makeHandler, sign, type Deps, type Due } from "./index.ts";
import { fakeAllowed, FakeGateway, gatewayFromEnv, GatewayError } from "../_shared/gateway.ts";

const O = "7e57ab1e-0000-4000-8000-0000000000f1";
const SECRET = "test-webhook-secret";
let gw: FakeGateway;
const stored: unknown[][] = [];
const paidCalls: unknown[][] = [];
const cashCalls: unknown[][] = [];
const deps = (o: Partial<Deps> = {}): Deps => ({
  session: async (req) => (req.headers.get("authorization") ? "u1" : null),
  gateway: gw,
  prepare: async () => ({ ok: true, amount_paise: 28000, existing: null }),
  store: async (...a) => { stored.push(a); return { ok: true }; },
  markPaid: async (...a) => { paidCalls.push(a); return { ok: true, order_id: O }; },
  switchCash: async (...a) => { cashCalls.push(a); return { ok: true }; },
  secret: () => SECRET, ...o,
});
const post = (h: ReturnType<typeof makeHandler>, route: string, b: unknown, opts: { token?: string | null; method?: string } = {}) =>
  h(new Request(`https://x.test/payments/${route}`, { method: opts.method ?? "POST", headers: { "content-type": "application/json", ...(opts.token === null ? {} : { authorization: `Bearer ${opts.token ?? "t"}` }) }, body: (opts.method ?? "POST") === "POST" ? JSON.stringify(b) : undefined }));
const hook = async (o: Record<string, unknown> = {}) => {
  const base = { provider_order_id: "fake_order_1", provider_payment_id: "fake_pay_1" };
  const b = { ...base, ...o } as { provider_order_id: string; provider_payment_id: string; signature?: string };
  return { ...b, signature: b.signature ?? await sign(SECRET, b.provider_order_id, b.provider_payment_id) };
};
Deno.test.beforeEach?.(() => { gw = new FakeGateway(); stored.length = 0; paidCalls.length = 0; });

Deno.test("create: the gateway is asked for the amount the database says, and the payment is stored", async () => {
  gw = new FakeGateway(); stored.length = 0;
  const res = await post(makeHandler(deps()), "create", { order_id: O });
  assertEquals(res.status, 200);
  const o = await res.json();
  assertEquals([o.ok, o.provider, o.amount_paise, o.currency, o.provider_order_id.startsWith("fake_order_")], [true, "fake", 28000, "INR", true]);
  assertEquals(gw.calls.map((c) => [c.kind, c.amount_paise]), [["create", 28000]]);   // the amount never comes from the request
  assertEquals(stored.length, 1);
});

Deno.test("create: an existing open payment is returned and the gateway is not asked again", async () => {
  gw = new FakeGateway();
  const res = await post(makeHandler(deps({ prepare: async () => ({ ok: true, amount_paise: 28000, existing: "fake_order_1" }) })), "create", { order_id: O });
  assertEquals([res.status, (await res.json()).provider_order_id], [200, "fake_order_1"]);
  assertEquals(gw.calls.length, 0);
});

Deno.test("create: refusals map to 404 and 409, no login is 401, a bad body is 400, a dead gateway is 502 with no detail", async () => {
  gw = new FakeGateway();
  for (const [error, status] of [["order_not_found", 404], ["order_not_payable", 409], ["already_paid", 409]] as const) {
    const res = await post(makeHandler(deps({ prepare: async () => ({ ok: false, error, message: "m" }) })), "create", { order_id: O });
    assertEquals([error, res.status, (await res.json()).error], [error, status, error]);
  }
  assertEquals((await post(makeHandler(deps()), "create", { order_id: O }, { token: null })).status, 401);
  assertEquals((await post(makeHandler(deps()), "create", { order_id: "x" })).status, 400);
  const dead = { createOrder: () => Promise.reject(new Error("key=secret")), refund: async () => ({}) } as unknown as FakeGateway;
  const res = await post(makeHandler(deps({ gateway: dead })), "create", { order_id: O });
  assertEquals([res.status, await res.json()], [502, { ok: false, error: "payment_unavailable" }]);
});

Deno.test("webhook: a good signature marks the order paid (the scenario)", async () => {
  paidCalls.length = 0;
  const res = await post(makeHandler(deps()), "webhook", await hook(), { token: null });
  assertEquals([res.status, await res.json()], [200, { ok: true, order_id: O }]);
  assertEquals(paidCalls, [["fake", "fake_order_1", "fake_pay_1", null, null]]);
});

Deno.test("webhook: a bad, missing or wrong-field signature is 400 and writes nothing", async () => {
  paidCalls.length = 0;
  const h = makeHandler(deps());
  const good = await hook();
  for (const b of [{ ...good, signature: "0".repeat(64) }, { ...good, signature: "" }, { ...good, provider_payment_id: "fake_pay_OTHER" }, { ...good, provider_order_id: "fake_order_OTHER" },
    { provider_order_id: "a", provider_payment_id: "b" }, { ...good, signature: await sign("another-secret", "fake_order_1", "fake_pay_1") }]) {
    const res = await post(h, "webhook", b, { token: null });
    assertEquals([res.status, (await res.json()).error], [400, "invalid_signature"]);
  }
  assertEquals(paidCalls.length, 0);
});

Deno.test("webhook: an unknown payment is 404, a repeat is 200, no secret set is 503, and a database failure is 502", async () => {
  const b = await hook();
  assertEquals((await post(makeHandler(deps({ markPaid: async () => ({ ok: false, error: "payment_not_found", message: "m" }) })), "webhook", b, { token: null })).status, 404);
  const again = await post(makeHandler(deps({ markPaid: async () => ({ ok: true, order_id: O, already_paid: true }) })), "webhook", b, { token: null });
  assertEquals([again.status, (await again.json()).ok], [200, true]);
  assertEquals((await post(makeHandler(deps({ secret: () => "" })), "webhook", b, { token: null })).status, 503);
  const res = await post(makeHandler(deps({ markPaid: () => Promise.reject(new Error("password=secret")) })), "webhook", b, { token: null });
  assertEquals([res.status, await res.json()], [502, { ok: false, error: "payment_unavailable" }]);
});

Deno.test("switch-to-cash: the signed-in caller switches their order to cash (the scenario)", async () => {
  cashCalls.length = 0;
  const res = await post(makeHandler(deps()), "switch-to-cash", { order_id: O });
  assertEquals([res.status, await res.json()], [200, { ok: true }]);
  assertEquals(cashCalls, [[O, "u1"]]);
});

Deno.test("switch-to-cash: refusals keep their code, no login is 401, a bad body is 400, a dead database is 502 with no detail", async () => {
  cashCalls.length = 0;
  for (const [error, status] of [["order_not_found", 404], ["already_paid", 409], ["order_not_payable", 409]] as const) {
    const res = await post(makeHandler(deps({ switchCash: async () => ({ ok: false, error, message: "m" }) })), "switch-to-cash", { order_id: O });
    assertEquals([error, res.status, (await res.json()).error], [error, status, error]);
  }
  assertEquals((await post(makeHandler(deps()), "switch-to-cash", { order_id: O }, { token: null })).status, 401);
  assertEquals((await post(makeHandler(deps()), "switch-to-cash", { order_id: "x" })).status, 400);
  const dead = await post(makeHandler(deps({ switchCash: () => Promise.reject(new Error("db host 10.0.0.1")) })), "switch-to-cash", { order_id: O });
  assertEquals([dead.status, await dead.json()], [502, { ok: false, error: "payment_unavailable" }]);
  assertEquals(cashCalls.length, 0);
});

Deno.test("the FakeGateway records a refund and answers an id", async () => {
  const g = new FakeGateway();
  const r = await g.refund("fake_pay_1", 28000);
  assertEquals([r.refund_id.startsWith("fake_refund_"), g.calls.at(-1)], [true, { kind: "refund", provider_payment_id: "fake_pay_1", amount_paise: 28000 }]);
});

Deno.test("anything but POST is 405, an unknown route is 404", async () => {
  assertEquals((await post(makeHandler(deps()), "create", null, { method: "GET" })).headers.get("allow"), "POST");
  assertEquals((await post(makeHandler(deps()), "other", {})).status, 404);
});

// 24 Dec 2026: the gateway's own books are asked, not only its messages waited for; and what is owed back is sent by the database's own call.
Deno.test("check: back from the UPI app, money the gateway has pays the order at once; none yet is a plain no; a paid order is a yes", async () => {
  const seen: unknown[][] = [];
  const with_ = (c: unknown, o: Partial<Deps> = {}) => makeHandler(deps({ gateway: Object.assign(new FakeGateway(), { captured: async () => c }), prepare: async () => ({ ok: true, amount_paise: 28000, existing: "fake_order_1" }), markPaid: async (...a) => { seen.push(a); return { ok: true, order_id: O }; }, ...o }));
  const money = { provider_payment_id: "p9", amount_paise: 28000, currency: "INR" };
  assertEquals(await (await post(with_(money), "check", { order_id: O })).json(), { ok: true, paid: true });
  assertEquals(seen, [["fake", "fake_order_1", "p9", 28000, "INR"]]);
  assertEquals(await (await post(with_(null), "check", { order_id: O })).json(), { ok: true, paid: false });
  assertEquals(await (await post(with_(null, { prepare: async () => ({ ok: false, error: "already_paid", message: "m" }) }), "check", { order_id: O })).json(), { ok: true, paid: true });
  assertEquals(await (await post(with_(money, { markPaid: async () => ({ ok: true, order_id: O, held: true }) }), "check", { order_id: O })).json(), { ok: true, paid: false });   // another amount: a person looks, the order is not paid
  assertEquals((await post(with_(money), "check", { order_id: O }, { token: null })).status, 401);
  assertEquals((await post(with_(null, { prepare: async () => ({ ok: false, error: "order_not_payable", message: "m" }) }), "check", { order_id: O })).status, 409);
});

const MONEY = "money-secret";
const tendWith = (o: { due?: Due[]; open?: { provider: string; provider_order_id: string }[]; unsure?: { id: number; provider_payment_id: string; provider_refund_id: string }[]; gateway?: object }) => {
  const log: unknown[][] = [];
  const h = makeHandler(deps({
    gateway: Object.assign(new FakeGateway(), o.gateway ?? {}), markPaid: async (...a) => { log.push(["paid", ...a]); return { ok: true, order_id: O }; },
    tend: { secret: () => MONEY, due: async () => o.due ?? [], sent: async (...a) => { log.push(["sent", ...a]); }, failed: async (...a) => { log.push(["failed", ...a]); }, open: async () => o.open ?? [], unsure: async () => o.unsure ?? [] },
  }));
  const go = (secret: string | null = MONEY) => h(new Request("https://x.test/payments/tend", { method: "POST", headers: secret === null ? {} : { "x-money-secret": secret }, body: "{}" }));
  return { log, go };
};
const row = (id: number, provider = "fake"): Due => ({ id, provider, provider_payment_id: `p${id}`, amount_paise: 100 * id });

Deno.test("tend: only our own secret opens it, and without one it is shut", async () => {
  const t = tendWith({ due: [row(1)] });
  assertEquals([(await t.go(null)).status, (await t.go("x")).status, t.log.length], [401, 401, 0]);
  assertEquals((await post(makeHandler(deps()), "tend", {}, { token: null })).status, 503);
});

Deno.test("tend: each refund is sent with its own key; one that fails never holds the next back; a final no is marked final", async () => {
  const keys: string[] = [];
  const refund = async (p: string, _a: number, key: string) => { keys.push(key); if (p === "p2") throw new GatewayError("the gateway did not answer"); if (p === "p3") throw new GatewayError("the gateway said 400", true); return { refund_id: `r-${p}`, done: p === "p4" }; };
  const t = tendWith({ due: [row(1), row(2), row(3), row(4), row(5, "razorpay")], gateway: { refund } });
  assertEquals(await (await t.go()).json(), { ok: true, sent: 2, failed: 3, found: 0 });
  assertEquals(t.log, [["sent", 1, "r-p1", false], ["failed", 2, "the gateway did not answer", false], ["failed", 3, "the gateway said 400", true], ["sent", 4, "r-p4", true], ["failed", 5, "this refund belongs to razorpay", true]]);
  assertEquals(keys, ["goserve-refund-1", "goserve-refund-2", "goserve-refund-3", "goserve-refund-4"]);
});

Deno.test("tend: a payment nobody told us about is found, and a refund nobody spoke of again gets its end", async () => {
  const t = tendWith({
    open: [{ provider: "fake", provider_order_id: "o1" }, { provider: "fake", provider_order_id: "o2" }, { provider: "fake", provider_order_id: "o3" }, { provider: "other", provider_order_id: "o1" }],
    unsure: [{ id: 7, provider_payment_id: "p7", provider_refund_id: "done" }, { id: 8, provider_payment_id: "p8", provider_refund_id: "failed" }, { id: 9, provider_payment_id: "p9", provider_refund_id: "sent" }],
    gateway: { captured: async (o: string) => { if (o === "o3") throw new Error("down"); return o === "o1" ? { provider_payment_id: "pay1", amount_paise: 100, currency: "INR" } : null; }, refundState: async (_p: string, r: string) => r },
  });
  assertEquals((await (await t.go()).json()).found, 1);
  assertEquals(t.log, [["paid", "fake", "o1", "pay1", 100, "INR"], ["sent", 7, "done", true], ["failed", 8, "the gateway could not pay it back", true]]);
});

Deno.test("the fake gateway answers only on the test project and on our own machines", () => {
  assertEquals([undefined, "http://127.0.0.1:54321", "http://kong:8000", "https://tmxyizmkpwwfyazvrfhw.supabase.co", "https://somethingelse.supabase.co", "https://api.justgoserve.com"].map(fakeAllowed), [true, true, true, true, false, false]);
});

Deno.test("a live project with a forgotten setting stops the payment; it never makes one up", async () => {   // QA, 24 Dec 2026: this refusal could be taken out and no test noticed
  const at = (url: string, more: Record<string, string> = {}) => gatewayFromEnv((n) => ({ SUPABASE_URL: url, ...more } as Record<string, string>)[n]);
  for (const url of ["https://somethingelse.supabase.co", "https://api.justgoserve.com"]) await assertRejects(() => at(url), GatewayError, "PAYMENTS_PROVIDER is not set");
  assertEquals((await at("http://127.0.0.1:54321")).provider, "fake");
});

Deno.test("create: the page gets the company's public key, and never the secret one; the fake gateway has none", async () => {
  const real = await gatewayFromEnv(() => undefined), keyed = { ...new FakeGateway(), createOrder: () => Promise.resolve({ provider_order_id: "order_1", amount_paise: 28000, currency: "INR" }), provider: "razorpay", key: "rzp_test_public" } as unknown as FakeGateway;
  assertEquals("key" in await (await post(makeHandler(deps({ gateway: real })), "create", { order_id: O })).json(), false);
  for (const existing of [null, "order_1"]) {
    const o = await (await post(makeHandler(deps({ gateway: keyed, prepare: async () => ({ ok: true, amount_paise: 28000, existing }) })), "create", { order_id: O })).json();
    assertEquals([o.key, o.provider_order_id, JSON.stringify(o).includes("secret")], ["rzp_test_public", "order_1", false]);
  }
});

Deno.test("tend: photos to remove are removed; a round that fails says nothing and stops no money", async () => {
  const dropped: string[][] = [];
  const base = { secret: () => MONEY, due: async () => [], sent: async () => {}, failed: async () => {}, open: async () => [], unsure: async () => [] };
  const go = (left: () => Promise<string[]>, drop: (n: string[]) => Promise<void>) => makeHandler({ ...deps(), tend: { ...base, left, drop } })(new Request("https://x.test/payments/tend", { method: "POST", headers: { "x-money-secret": MONEY }, body: "{}" }));
  assertEquals((await go(async () => ["o/a.jpg"], async (n) => { dropped.push(n); })).status, 200);
  assertEquals((await go(async () => [], async (n) => { dropped.push(n); })).status, 200);
  assertEquals((await go(async () => ["o/b.jpg"], async () => { throw new Error("no"); })).status, 200);
  assertEquals(dropped, [["o/a.jpg"]]);
});
