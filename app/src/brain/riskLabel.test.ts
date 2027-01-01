// A6-S06: the label after the order ends. It only feeds the shadow score; it never changes an order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riskLabelOf, type RiskEnd } from "./riskLabel";

const end = (o: Partial<RiskEnd>): RiskEnd => ({ status: "delivered", stopCode: null, moneyDueReason: null, ...o });

test("refused is bad", () => {
  assert.deepEqual(riskLabelOf(end({ status: "cancelled", stopCode: "refused_at_door" })), { label: "bad", cause: "refused_at_door" });
  assert.deepEqual(riskLabelOf(end({ status: "cancelled", stopCode: "not_at_home" })), { label: "bad", cause: "not_at_home" });
});

test("money not collected is bad", () => {
  for (const r of ["did_not_have_money", "will_pay_later", "other"]) assert.deepEqual(riskLabelOf(end({ moneyDueReason: r })), { label: "bad", cause: "money_not_collected" }, r);
});

test("paid is good", () => {
  assert.deepEqual(riskLabelOf(end({})), { label: "good", cause: null });
});

test("unknown", () => {
  assert.deepEqual(riskLabelOf(end({ status: "cancelled", stopCode: "address_not_found" })), { label: "unknown", cause: "address_not_found" });
  assert.deepEqual(riskLabelOf(end({ status: "cancelled", stopCode: "too_busy" })), { label: "unknown", cause: "too_busy" });
  assert.deepEqual(riskLabelOf(end({ status: "cancelled" })), { label: "unknown", cause: null });
  assert.deepEqual(riskLabelOf(end({ moneyDueReason: "says_already_paid" })), { label: "unknown", cause: "says_already_paid" });
});

test("not ended", () => {
  assert.equal(riskLabelOf(end({ status: "out_for_delivery" })), null);
  assert.equal(riskLabelOf(end({ status: "placed" })), null);
});
