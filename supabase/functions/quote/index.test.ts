// Story #345: POST /quote. The data sources are injected, so these tests need no network.
import { assertEquals } from "jsr:@std/assert@1";
import { makeHandler, type Deps } from "./index.ts";
import { DEFAULT_RULES, type Coupon } from "./quote.ts";

const K = "7e57ab1e-0000-4000-8000-000000000001";
const D1 = "7e57ab1e-0000-4000-8000-0000000000d1";
const O1 = "7e57ab1e-0000-4000-8000-0000000000e1";
const flat: Coupon = { code: "FLAT50", title: "Rs 50 off", kind: "flat", amount_paise: 5000, percent: 0, cap_paise: 0, min_order_paise: 0, first_order_only: false };
const deps = (o: Partial<Deps> = {}): Deps => ({
  catalog: async () => ({ dishes: { [D1]: { id: D1, name: "Thali", price_paise: 14000, available: true } }, options: { [O1]: { id: O1, name: "Raita", price_paise: 2000 } } }),
  rules: async () => DEFAULT_RULES, coupon: async (c) => (c === "FLAT50" ? flat : null), coupons: async () => [flat], validate: async () => ({ ok: true }), firstOrder: async () => false, session: async (req) => req.headers.get("authorization") ? "s1" : null, ...o,
});
const body = (o: Record<string, unknown> = {}) => ({ kitchen_id: K, lines: [{ menu_item_id: D1, qty: 2, option_ids: [O1] }], address: { pin_code: "110016" }, ...o });
const post = (h: ReturnType<typeof makeHandler>, b: unknown, method = "POST", auth = false) =>
  h(new Request("https://x.test/quote", { method, headers: { "content-type": "application/json", ...(auth ? { authorization: "Bearer t" } : {}) }, body: method === "POST" ? JSON.stringify(b) : undefined }));

Deno.test("a good request answers 200 with the quote", async () => {
  const res = await post(makeHandler(deps()), body({ coupon_code: "FLAT50" }));
  assertEquals(res.status, 200);
  const q = await res.json();
  assertEquals([q.ok, q.kitchen_id, q.item_total_paise, q.discount_paise, q.to_pay_paise, q.saved_paise], [true, K, 32000, 5000, 27000, 5000]);
});

Deno.test("the price comes from the catalog, never from the request", async () => {
  const q = await (await post(makeHandler(deps()), body({ lines: [{ menu_item_id: D1, qty: 1, option_ids: [], price_paise: 1 }] }))).json();
  assertEquals(q.item_total_paise, 14000);
});

Deno.test("a refusal is 422 with its code and message (sold out, coupon rules, a bad add-on pick)", async () => {
  const bad = makeHandler(deps({ validate: async () => ({ ok: false, error: "option_group_max", message: "Pick at most 2 for Extras." }) }));
  const res = await post(bad, body());
  assertEquals(res.status, 422);
  assertEquals(await res.json(), { ok: false, error: "option_group_max", message: "Pick at most 2 for Extras." });
});

Deno.test("an unknown coupon code is refused as coupon_invalid, never dropped", async () => {
  const res = await post(makeHandler(deps()), body({ coupon_code: "NOPE" }));
  assertEquals([res.status, (await res.json()).error], [422, "coupon_invalid"]);
});

Deno.test("a malformed request is 400 invalid_request: no kitchen, no lines, a bad pin, a bad coupon, too many lines, not JSON", async () => {
  const h = makeHandler(deps());
  for (const b of [body({ kitchen_id: "x" }), body({ lines: "no" }), body({ address: {} }), body({ address: { pin_code: "11" } }), body({ coupon_code: 5 }),
    body({ lines: Array.from({ length: 31 }, () => ({ menu_item_id: D1, qty: 1 })) }), body({ lines: [{ menu_item_id: "not-a-uuid", qty: 1 }] })]) {
    const res = await post(h, b);
    assertEquals([res.status, (await res.json()).error], [400, "invalid_request"]);
  }
  const res = await h(new Request("https://x.test/quote", { method: "POST", body: "{nope" }));
  assertEquals(res.status, 400);
});

Deno.test("when a data source fails the answer is 502 quote_unavailable and no detail leaks", async () => {
  const res = await post(makeHandler(deps({ catalog: () => Promise.reject(new Error("password=secret")) })), body());
  assertEquals([res.status, await res.json()], [502, { ok: false, error: "quote_unavailable" }]);
});

Deno.test("anything but POST is 405", async () => {
  const res = await post(makeHandler(deps()), null, "GET");
  assertEquals([res.status, res.headers.get("allow")], [405, "POST"]);
});

// Story #346: the server picks the best coupon and returns the list.
const pct10: Coupon = { code: "PCT10", title: "10% off", kind: "percent", amount_paise: 0, percent: 10, cap_paise: 3000, min_order_paise: 0, first_order_only: false };
const flat40: Coupon = { ...flat, code: "FLAT40", title: "Rs 40 off", amount_paise: 4000 };
const many = (list: Coupon[], o: Partial<Deps> = {}) => deps({ coupons: async () => list, coupon: async (c) => list.find((x) => x.code === c) ?? null, ...o });

Deno.test("several valid coupons: the one that saves most is applied and the list is returned, best first (the scenario)", async () => {
  const q = await (await post(makeHandler(many([pct10, flat40, flat])), body())).json();
  assertEquals([q.coupon?.code, q.discount_paise, q.to_pay_paise], ["FLAT50", 5000, 27000]);
  assertEquals(q.offers, [{ code: "FLAT50", title: "Rs 50 off", saves_paise: 5000 }, { code: "FLAT40", title: "Rs 40 off", saves_paise: 4000 }, { code: "PCT10", title: "10% off", saves_paise: 3000 }]);
});

Deno.test("two coupons that save the same: the smaller code wins, every time", async () => {
  const b: Coupon = { ...flat, code: "BBB" }, a: Coupon = { ...flat, code: "AAA" };
  const q = await (await post(makeHandler(many([b, a])), body())).json();
  assertEquals([q.coupon.code, q.offers.map((o: { code: string }) => o.code)], ["AAA", ["AAA", "BBB"]]);
});

Deno.test("a coupon the cart cannot use is not offered: minimum not met, first order only for a returning customer", async () => {
  const big: Coupon = { ...flat, code: "BIG", min_order_paise: 90000 }, first: Coupon = { ...flat, code: "FIRST", amount_paise: 9000, first_order_only: true };
  let q = await (await post(makeHandler(many([big, first, flat40])), body())).json();
  assertEquals([q.coupon.code, q.offers.map((o: { code: string }) => o.code)], ["FLAT40", ["FLAT40"]]);
  q = await (await post(makeHandler(many([big, first, flat40], { firstOrder: async () => true })), body())).json();
  assertEquals([q.coupon.code, q.offers.map((o: { code: string }) => o.code)], ["FIRST", ["FIRST", "FLAT40"]]);
});

Deno.test("a code the customer typed is applied even when another saves more, and the list still comes back", async () => {
  const q = await (await post(makeHandler(many([flat, flat40])), body({ coupon_code: "flat40" }))).json();
  assertEquals([q.coupon.code, q.discount_paise, q.offers.map((o: { code: string }) => o.code)], ["FLAT40", 4000, ["FLAT50", "FLAT40"]]);
});

Deno.test("no valid coupon: no discount and an empty list", async () => {
  const q = await (await post(makeHandler(many([])), body())).json();
  assertEquals([q.coupon, q.discount_paise, q.to_pay_paise, q.offers], [null, 0, 32000, []]);
});

// Story #579: a personal coupon (the late-order sorry) is in the offers of its own customer only.
const late: Coupon = { ...flat, code: "LATE-AB12CD34", title: "Sorry we were late", amount_paise: 6000 };
const mine = (o: Partial<Deps> = {}) => deps({
  coupons: async (s) => (s === "s1" ? [flat, late] : [flat]),
  coupon: async (c, s) => (c === "LATE-AB12CD34" ? (s === "s1" ? late : null) : c === "FLAT50" ? flat : null), ...o,
});

Deno.test("the customer's own late coupon is in their offers and wins (the scenario)", async () => {
  const q = await (await post(makeHandler(mine()), body(), "POST", true)).json();
  assertEquals([q.coupon.code, q.offers.map((o: { code: string }) => o.code)], ["LATE-AB12CD34", ["LATE-AB12CD34", "FLAT50"]]);
});

Deno.test("typing the own late code applies it; for anyone else it is coupon_invalid", async () => {
  const own = await post(makeHandler(mine()), body({ coupon_code: "late-ab12cd34" }), "POST", true);
  assertEquals([own.status, (await own.json()).coupon.code], [200, "LATE-AB12CD34"]);
  const other = await post(makeHandler(mine({ session: async () => "s2" })), body({ coupon_code: "LATE-AB12CD34" }), "POST", true);
  assertEquals([other.status, (await other.json()).error], [422, "coupon_invalid"]);
  const anon = await post(makeHandler(mine()), body({ coupon_code: "LATE-AB12CD34" }));
  assertEquals([anon.status, (await anon.json()).error], [422, "coupon_invalid"]);
});

Deno.test("a caller with no login sees the public offers only", async () => {
  const q = await (await post(makeHandler(mine()), body())).json();
  assertEquals(q.offers.map((o: { code: string }) => o.code), ["FLAT50"]);
});

// Story #589: no_coupon true means no coupon, not even the best one. coupon_code null stays "best".
Deno.test("no_coupon true: no discount, the offers are still listed (the scenario)", async () => {
  const q = await (await post(makeHandler(many([pct10, flat40, flat])), body({ no_coupon: true }))).json();
  assertEquals([q.coupon, q.discount_paise, q.to_pay_paise, q.offers.map((o: { code: string }) => o.code)], [null, 0, 32000, ["FLAT50", "FLAT40", "PCT10"]]);
});

Deno.test("coupon_code null or missing stays: the server picks the best", async () => {
  for (const b of [body({ coupon_code: null }), body({ no_coupon: false })]) {
    const q = await (await post(makeHandler(many([flat40, flat])), b)).json();
    assertEquals(q.coupon.code, "FLAT50");
  }
});

Deno.test("no_coupon true with a code, or no_coupon that is not true or false, is invalid_request", async () => {
  for (const b of [body({ no_coupon: true, coupon_code: "FLAT50" }), body({ no_coupon: "yes" })]) {
    const res = await post(makeHandler(many([flat])), b);
    assertEquals([res.status, (await res.json()).error], [400, "invalid_request"]);
  }
});

// Story #1145: the early-friend gift is on the quote, before Place order, from the database's rule (earlyFriend), never from the request.
Deno.test("a customer with the promise sees the gift on the bill and pays that much less", async () => {
  const asked: unknown[][] = [];
  const h = makeHandler(deps({ coupons: async () => [], earlyFriend: async (...a) => { asked.push(a); return 10000; } }));
  const q = await (await post(h, body(), "POST", true)).json();
  assertEquals([q.item_total_paise, q.early_friend_paise, q.to_pay_paise], [32000, 10000, 22000]);
  assertEquals(asked, [["s1", "110016", 32000]]);   // the session, the pin of the address, the item total
});

Deno.test("no promise, no line: the bill is as before", async () => {
  const q = await (await post(makeHandler(deps({ coupons: async () => [], earlyFriend: async () => 0 })), body(), "POST", true)).json();
  assertEquals([q.early_friend_paise, q.to_pay_paise], [undefined, 32000]);
});

Deno.test("the gift never takes the bill below zero, and a request cannot ask for one", async () => {
  const q = await (await post(makeHandler(deps({ coupons: async () => [], earlyFriend: async () => 40000 })), body({ early_friend_paise: 99999 }), "POST", true)).json();
  assertEquals(q.to_pay_paise, 0);
});

Deno.test("no login, no gift", async () => {
  const q = await (await post(makeHandler(deps({ coupons: async () => [], earlyFriend: async () => 10000 })), body())).json();
  assertEquals(q.early_friend_paise, undefined);
});

// CR-0101 (24 Dec 2026): the bill asks with ask: true. A sold-out dish is then no refusal: it is named, and every total is worked out the same way, coupon and gift included.
const D2 = "7e57ab1e-0000-4000-8000-0000000000d2", D3 = "7e57ab1e-0000-4000-8000-0000000000d3", D4 = "7e57ab1e-0000-4000-8000-0000000000d4";
const board = [{ id: D1, name: "Thali", price_paise: 12500, available: true, veg: true }, { id: D2, name: "Rajma", price_paise: 11000, available: false, veg: true }, { id: D3, name: "Chhole", price_paise: 11000, available: true, veg: true }, { id: D4, name: "Khichdi", price_paise: 9000, available: true, veg: true }];
const bill = (o: Partial<Deps> = {}) => deps({ catalog: async (_k, ids) => ({ options: {}, dishes: Object.fromEntries(board.filter((d) => ids.includes(d.id)).map((d) => [d.id, d])) }), coupons: async () => [], menu: async () => board, swapPct: async () => 10, ...o });
const two = (more: Record<string, unknown> = {}) => body({ ask: true, lines: [{ menu_item_id: D1, qty: 1 }, { menu_item_id: D2, qty: 2, ...more }] });

Deno.test("ask: the sold-out dish is named with both totals; without ask the old refusal stands", async () => {
  const res = await post(makeHandler(bill()), two()), q = await res.json();
  assertEquals([res.status, q.to_pay_paise, q.was_to_pay_paise, q.sold_out], [200, 12500, 34500, [{ menu_item_id: D2, name: "Rajma", qty: 2, line_paise: 22000, answer: null, alternative: { menu_item_id: D3, name: "Chhole", price_paise: 11000, discount_paise: 1100 }, to_pay_with_paise: 32300 }]]);
  assertEquals("effective" in q, false);
  assertEquals((await post(makeHandler(bill()), { ...two(), ask: false })).status, 422);
});

Deno.test("ask: the total above an answer is the bill after it, with a coupon that needs a minimum and with the early-friend gift", async () => {
  const from200: Coupon = { ...flat, min_order_paise: 20000 };
  const h = makeHandler(bill({ coupons: async () => [from200], earlyFriend: async (_s, _p, total) => Math.min(10000, total) }));
  const q = await (await post(h, two(), "POST", true)).json(), after = await (await post(h, two({ swap: true }), "POST", true)).json();
  assertEquals([q.to_pay_paise, q.sold_out[0].to_pay_with_paise, q.was_to_pay_paise], [2500, 34500 - 2200 - 5000 - 10000, 34500 - 5000 - 10000]);
  assertEquals([after.to_pay_paise, after.sold_out[0].answer], [q.sold_out[0].to_pay_with_paise, "swap"]);
});

Deno.test("a suggestion that needs a choice of add-ons makes room for the next nearest dish", async () => {
  const q = await (await post(makeHandler(bill({ validate: async (id) => (id === D3 ? { ok: false, error: "option_required", message: "Pick one." } : { ok: true }) })), two())).json();
  assertEquals(q.sold_out[0].alternative.menu_item_id, D4);
});
