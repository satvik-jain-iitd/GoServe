import { test } from "node:test";
import assert from "node:assert/strict";
import { stockBaseOf, stockCountCheck, stockItemKey, type StockCount } from "./stockCount";

const sc = (o: Partial<StockCount> = {}): StockCount => ({ kitchenId: "k1", item: "toor dal", amount: 4, unit: "kg", countedAt: "2026-12-10T21:00:00+05:30", ...o });

test("a good count turns into base units", () => {
  assert.deepEqual(stockCountCheck(sc()), { item: "toor dal", base: 4000, baseUnit: "g" });
  assert.deepEqual(stockCountCheck(sc({ amount: 2, unit: "l" })), { item: "toor dal", base: 2000, baseUnit: "ml" });
  assert.deepEqual(stockCountCheck(sc({ amount: 0.1, unit: "kg" })), { item: "toor dal", base: 100, baseUnit: "g" });
});

test("a count below 0 is refused", () => {
  assert.deepEqual(stockCountCheck(sc({ amount: -1 })), { error: "amount must be 0 or more" });
  assert.deepEqual(stockCountCheck(sc({ amount: Number.NaN })), { error: "amount must be 0 or more" });
  assert.deepEqual(stockCountCheck(sc({ amount: 0 })), { item: "toor dal", base: 0, baseUnit: "g" });
});

test("a unit outside the five is refused", () => {
  assert.deepEqual(stockCountCheck(sc({ unit: "cups" })), { error: "unit must be kg, g, l, ml or pc" });
  assert.equal(stockBaseOf(1, "cups"), null);
});

test("pieces must be whole", () => {
  assert.deepEqual(stockCountCheck(sc({ unit: "pc", amount: 2.5 })), { error: "pieces must be whole" });
  assert.deepEqual(stockCountCheck(sc({ unit: "pc", amount: 3 })), { item: "toor dal", base: 3, baseUnit: "pc" });
});

test("names meet", () => {
  assert.equal(stockItemKey(" Toor Dal "), "toor dal");
  assert.equal((stockCountCheck(sc({ item: " Toor Dal " })) as { item: string }).item, "toor dal");
  assert.deepEqual(stockCountCheck(sc({ item: "  " })), { error: "item missing" });
  assert.deepEqual(stockCountCheck(sc({ countedAt: "yesterday" })), { error: "countedAt must be an ISO time" });
});
