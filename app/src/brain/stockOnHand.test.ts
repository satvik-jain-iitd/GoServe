import { test } from "node:test";
import assert from "node:assert/strict";
import { stockOnHand } from "./stockOnHand";
import { AUTOPILOT_PARAMS } from "./autopilot.params";
import type { StockCount } from "./stockCount";
import type { Purchase } from "./purchase";

const P = { ...AUTOPILOT_PARAMS, version: "autopilot@0" };
const sc = (o: Partial<StockCount> = {}): StockCount => ({ kitchenId: "k1", item: "toor dal", amount: 4, unit: "kg", countedAt: "2026-12-10T21:00:00+05:30", ...o });
const pu = (o: Partial<Purchase> = {}): Purchase => ({ kitchenId: "k1", vendor: "Vendor A", item: "toor dal", amount: 10, unit: "kg", paidPaise: 130000, boughtAt: "2026-12-11T08:00:00+05:30", ...o });
const NOW = "2026-12-12T00:00:00+05:30";
const q = (o: Partial<Parameters<typeof stockOnHand>[0]> = {}) => ({ now: NOW, item: "toor dal", counts: [sc()], buys: [pu()], usedSinceCount: 9500, ...o });

test("count plus buys since, minus use", () => {
  assert.deepEqual(stockOnHand(q(), P), { base: 4500, baseUnit: "g", ranShort: false, countedAt: "2026-12-10T21:00:00+05:30" });
});

test("a buy before the count is not added", () => {
  assert.equal(stockOnHand(q({ buys: [pu(), pu({ amount: 5, boughtAt: "2026-12-10T18:00:00+05:30" })] }), P).base, 4500);
});

test("a buy after now, of another item, or in another unit is not added", () => {
  const buys = [pu(), pu({ boughtAt: "2026-12-12T08:00:00+05:30" }), pu({ item: "ghee" }), pu({ unit: "pc", amount: 3 })];
  assert.equal(stockOnHand(q({ buys }), P).base, 4500);
});

test("the last count at or before now is used", () => {
  const counts = [sc({ amount: 1, countedAt: "2026-12-10T08:00:00+05:30" }), sc(), sc({ amount: 99, countedAt: "2026-12-12T09:00:00+05:30" })];
  assert.equal(stockOnHand(q({ counts }), P).base, 4500);
});

test("never counted is null, never 0", () => {
  assert.deepEqual(stockOnHand(q({ counts: [sc({ item: "ghee" })] }), P), { base: null, reason: "never counted" });
});

test("an old count is not trusted", () => {
  assert.deepEqual(stockOnHand(q({ counts: [sc({ countedAt: "2026-12-09T00:00:00+05:30" })] }), { ...P, countMaxAgeDays: 2 }), { base: null, reason: "count too old" });
});

test("use bigger than stock ran short", () => {
  const r = stockOnHand(q({ buys: [], usedSinceCount: 6000 }), P);
  assert.equal(r.base, 0);
  assert.equal("ranShort" in r && r.ranShort, true);
});
