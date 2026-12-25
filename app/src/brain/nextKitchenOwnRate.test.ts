import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS as P, nextKitchenParamsCheck } from "./nextKitchen.params";
import { nextKitchenOwnRate, nextKitchenParamsWithRate } from "./nextKitchenOwnRate";

const OPEN = "2026-12-01T05:30:00.000Z";
const w = (i: number) => `w${String(i).padStart(2, "0")}`;
const asks = (n: number) => Array.from({ length: n }, (_, i) => ({ who: w(i + 1), at: "2026-11-20T05:30:00.000Z" }));
const orders = Array.from({ length: 6 }, (_, i) => ({ who: w(i + 1), at: "2026-12-10T05:30:00.000Z" }));

test("the rate is ordered over asked", () => {
  assert.deepEqual(nextKitchenOwnRate({ openAt: OPEN, asks: asks(25), orders }, P), { rate: 0.24, asked: 25, ordered: 6 });
});

test("too few asks", () => {
  assert.deepEqual(nextKitchenOwnRate({ openAt: OPEN, asks: asks(8), orders }, P), { rate: null, reason: "fewer than 10 asks" });
});

test("a late order does not count", () => {
  const late = [...orders, { who: "w07", at: "2027-01-01T05:31:00.000Z" }];
  assert.equal((nextKitchenOwnRate({ openAt: OPEN, asks: asks(25), orders: late }, P) as { ordered: number }).ordered, 6);
  const justIn = [...orders, { who: "w07", at: "2026-12-31T05:29:00.000Z" }];
  assert.equal((nextKitchenOwnRate({ openAt: OPEN, asks: asks(25), orders: justIn }, P) as { ordered: number }).ordered, 7);
});

test("a late ask does not count", () => {
  const x = { openAt: OPEN, asks: [...asks(25), { who: "w26", at: "2026-12-02T05:30:00.000Z" }], orders: [...orders, { who: "w26", at: "2026-12-10T05:30:00.000Z" }] };
  const r = nextKitchenOwnRate(x, P) as { asked: number; ordered: number };
  assert.equal(r.asked, 25);
  assert.equal(r.ordered, 6);
});

test("a new version, the old one kept", () => {
  const q = nextKitchenParamsWithRate(P, 0.24);
  assert.equal(q.version, "next_kitchen@2");
  assert.equal(q.rateMid, 0.24);
  assert.equal(P.rateMid, 0.2);
  assert.equal(P.version, "next_kitchen@1");
  assert.ok(Object.isFrozen(q));
  const hi = nextKitchenParamsWithRate(P, 0.4);
  assert.equal(hi.rateHigh, 0.4);
  assert.deepEqual(nextKitchenParamsCheck(hi), []);
});
