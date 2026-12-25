import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandKindOf } from "./lostDemandKind";

test("a sold-out code is sold_out (web orders/index.ts turns dish_sold_out into sold_out)", () => {
  assert.equal(lostDemandKindOf("sold_out"), "sold_out");
  assert.equal(lostDemandKindOf("dish_sold_out"), "sold_out");
});

test("the other five refusal codes", () => {
  assert.deepEqual(["kitchen_closed", "not_served", "zone_closed", "kill_switch", "session_order_cap"].map(lostDemandKindOf), ["kitchen_closed", "not_served", "too_busy", "paused", "day_cap"]);
});

test("a code the customer can fix is not lost demand", () => {
  for (const c of ["price_changed", "coupon_invalid", "empty_order", "unauthorized", "network"]) assert.equal(lostDemandKindOf(c), null);
});

test("an unknown code is null and never throws", () => {
  assert.equal(lostDemandKindOf("xyz"), null);
  assert.equal(lostDemandKindOf(""), null);
  assert.equal(lostDemandKindOf("toString"), null);
});
