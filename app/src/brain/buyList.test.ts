import { test } from "node:test";
import assert from "node:assert/strict";
import { buyList, type BuyListItemSeen, type BuyListSeen } from "./buyList";
import { AUTOPILOT_PARAMS } from "./autopilot.params";

const it = (o: Partial<BuyListItemSeen> = {}): BuyListItemSeen => ({
  item: "toor dal", baseUnit: "g", packBase: 5000,
  onHand: { base: 4500, baseUnit: "g", ranShort: false, countedAt: "2026-12-11T21:00:00+05:30" },
  plannedPerDay: 9500, pastDailyBuys: [], ...o,
});
const seen = (items: BuyListItemSeen[]): BuyListSeen => ({ now: "2026-12-11T22:00:00+05:30", kitchenId: "k1", day: "2026-12-12", items });
const shelf = (base: number) => ({ base, baseUnit: "g" as const, ranShort: false, countedAt: "2026-12-11T21:00:00+05:30" });

test("need for the cover days plus a safety share, minus on hand, rounded up to packs", () => {
  assert.deepEqual(buyList(seen([it()]), AUTOPILOT_PARAMS).chose.lines, [{ item: "toor dal", buyBase: 20000, baseUnit: "g", packs: 4, basis: "plan" }]);
});

test("enough on the shelf is not bought", () => {
  assert.deepEqual(buyList(seen([it({ item: "onion", onHand: shelf(30000), plannedPerDay: 5000 })]), AUTOPILOT_PARAMS).chose, { lines: [], needsCount: [], noBasis: [] });
});

test("an old count asks for a count", () => {
  const c = buyList(seen([it({ item: "ghee", onHand: { base: null, reason: "count too old" } })]), AUTOPILOT_PARAMS).chose;
  assert.deepEqual(c.needsCount, ["ghee"]);
  assert.deepEqual(c.lines, []);
});

test("no plan uses the median of past buys", () => {
  const atta = it({ item: "atta", packBase: 10000, onHand: shelf(0), plannedPerDay: null, pastDailyBuys: Array(7).fill(12000) });
  assert.deepEqual(buyList(seen([atta]), AUTOPILOT_PARAMS).chose.lines, [{ item: "atta", buyBase: 30000, baseUnit: "g", packs: 3, basis: "history" }]);
});

test("no plan and no history is listed, not guessed", () => {
  assert.deepEqual(buyList(seen([it({ item: "jeera", plannedPerDay: null })]), AUTOPILOT_PARAMS).chose, { lines: [], needsCount: [], noBasis: ["jeera"] });
});

test("a pack of 0 is never divided by", () => {
  assert.deepEqual(buyList(seen([it({ packBase: 0 })]), AUTOPILOT_PARAMS).chose, { lines: [], needsCount: [], noBasis: ["toor dal"] });
});

test("float dust never adds a pack", () => {
  // 25 x 2 x 1.1 is 55.00000000000001 in floating point; with 0 on hand the need is 55, exactly 11 packs of 5.
  const c = buyList(seen([it({ packBase: 5, onHand: shelf(0), plannedPerDay: 25 })]), { ...AUTOPILOT_PARAMS, safetyShare: 0.1 }).chose;
  assert.equal(c.lines[0].packs, 11);
});

test("the answer names its rule and numbers", () => {
  const d = buyList(seen([it(), it({ item: "atta", packBase: 10000, onHand: shelf(0), plannedPerDay: 1000 })]), AUTOPILOT_PARAMS);
  assert.equal(d.ruleVersion, "buy_list_autopilot@1");
  assert.deepEqual(d.chose.lines.map((l) => l.item), ["atta", "toor dal"]);
});
