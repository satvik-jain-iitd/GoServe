import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteMoney } from "./wasteMoney";
import type { WasteRow } from "./wasteRow";

const row = (o: Partial<WasteRow> = {}): WasteRow => ({
  dishId: "d-dal", dishName: "Dal Tadka", carriedIn: 0, cooked: 40, sold: 31, lost: 0, left: 6, went: "thrown",
  there: 40, countedLeft: 6, notExplained: 3, share: 0.15, note: null, ...o,
});

test("left-over plates cost money", () => {
  assert.equal(wasteMoney(row(), 3800).leftPaise, 22800);
});

test("lost plates cost money", () => {
  assert.deepEqual(wasteMoney(row({ lost: 2 }), 3800), { leftPaise: 22800, lostPaise: 7600, totalPaise: 30400, note: null });
});

test("no cost is never Rs 0", () => {
  assert.deepEqual(wasteMoney(row({ lost: 2 }), null), { leftPaise: null, lostPaise: null, totalPaise: null, note: "cost not set" });
});

test("kept food costs nothing", () => {
  assert.equal(wasteMoney(row({ went: "kept", countedLeft: 0 }), 3800).leftPaise, 0);
});

test("a row not counted still prices its lost plates", () => {
  const m = wasteMoney(row({ countedLeft: null, left: null, cooked: null, there: null, lost: 2, note: "not counted" }), 3800);
  assert.equal(m.leftPaise, 0);
  assert.equal(m.lostPaise, 7600);
});
