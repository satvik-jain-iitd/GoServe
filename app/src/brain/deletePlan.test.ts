import { test } from "node:test";
import assert from "node:assert/strict";
import { accountDeletePlan } from "./deletePlan";
import { KEEP_LIST_V1 } from "./keepList";
import type { KeepList } from "./keepRule";

test("today's list deletes the customer's orders", () => {
  const p = accountDeletePlan(KEEP_LIST_V1, "customer");
  for (const s of ["orders", "order_events", "decision_log", "feedback", "addresses"]) assert.ok(p.delete.includes(s), s);
  assert.ok(p.delete.indexOf("orders") < p.delete.indexOf("order_events"));
  assert.ok(p.delete.indexOf("decision_log") < p.delete.indexOf("feedback"));
  assert.ok(p.delete.indexOf("orders") < p.delete.indexOf("addresses"));
  assert.deepEqual(p.nameOff, []);
});

test("a name-off orders rule moves orders", () => {
  const list: KeepList = {
    ...KEEP_LIST_V1,
    rules: KEEP_LIST_V1.rules.map((r) => (r.id === "K01" ? { ...r, onAccountDelete: "name_off" as const } : r)),
  };
  const p = accountDeletePlan(list, "customer");
  assert.deepEqual(p.nameOff, [{
    store: "orders",
    columns: ["customer_name", "customer_phone", "address", "drop_lat", "drop_lng", "instructions", "pin_code", "money_due_note"],
  }]);
  assert.ok(!p.delete.includes("orders"));
});

test("a rider's rule is not in a customer's plan", () => {
  const p = accountDeletePlan(KEEP_LIST_V1, "customer");
  for (const part of [p.delete, p.keep, p.nameOff.map((n) => n.store)]) {
    assert.ok(!part.includes("rider_pings"));
    assert.ok(!part.includes("data_health_findings"));
  }
  assert.ok(p.delete.includes("consent_lines"));
  assert.ok(p.keep.includes("google_drive_feedback"));
  const r = accountDeletePlan(KEEP_LIST_V1, "rider");
  assert.ok(r.delete.includes("rider_pings") && r.delete.includes("consent_lines"));
  assert.ok(!r.delete.includes("orders"));
});

test("a store is placed once, at its first rule", () => {
  const list: KeepList = { ...KEEP_LIST_V1, rules: [...KEEP_LIST_V1.rules, { ...KEEP_LIST_V1.rules[0]!, id: "K99", onAccountDelete: "keep" }] };
  const p = accountDeletePlan(list, "customer");
  assert.equal(p.delete.filter((s) => s === "orders").length, 1);
  assert.ok(!p.keep.includes("orders"));
});

test("the plan is the same every time", () => {
  assert.deepEqual(accountDeletePlan(KEEP_LIST_V1, "customer"), accountDeletePlan(KEEP_LIST_V1, "customer"));
});
