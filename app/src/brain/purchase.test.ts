import { test } from "node:test";
import assert from "node:assert/strict";
import { purchaseCheck, type Purchase, type PurchaseChecked } from "./purchase";

const pu = (o: Partial<Purchase> = {}): Purchase => ({ kitchenId: "k1", vendor: "Vendor A", item: "toor dal", amount: 5, unit: "kg", paidPaise: 65000, boughtAt: "2026-12-11T09:00:00+05:30", ...o });

test("a price per gram", () => {
  const r = purchaseCheck(pu()) as PurchaseChecked;
  assert.equal(r.base, 5000);
  assert.equal(r.baseUnit, "g");
  assert.equal(r.pricePerBase, 13);
  assert.equal(r.vendor, "Vendor A");
});

test("a price per millilitre", () => {
  assert.equal((purchaseCheck(pu({ item: "oil", amount: 2, unit: "l", paidPaise: 30000 })) as PurchaseChecked).pricePerBase, 15);
});

test("nothing paid is refused", () => {
  assert.deepEqual(purchaseCheck(pu({ paidPaise: 0 })), { error: "price must be more than 0" });
});

test("no vendor is refused", () => {
  assert.deepEqual(purchaseCheck(pu({ vendor: "" })), { error: "vendor missing" });
  assert.deepEqual(purchaseCheck(pu({ vendor: "  " })), { error: "vendor missing" });
});

test("a buy of nothing is refused", () => {
  assert.deepEqual(purchaseCheck(pu({ amount: 0 })), { error: "amount must be more than 0" });
  assert.deepEqual(purchaseCheck(pu({ unit: "cups" })), { error: "unit must be kg, g, l, ml or pc" });
});
