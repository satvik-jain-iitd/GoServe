import { test } from "node:test";
import assert from "node:assert/strict";
import { healthFinding, type HealthFinding, type HealthOrder } from "./health";
import { healthSummary } from "./healthSummary";

const DAY = "2026-12-10", V = "data_health@1";
const order = (orderId: string, kitchenId = "k-hsr", synthetic = false): HealthOrder =>
  ({ orderId, kitchenId, day: DAY, status: "delivered", steps: {}, closedWithoutCode: false, synthetic, pings: null });
const orders = (n: number, kitchenId = "k-hsr", from = 0) => Array.from({ length: n }, (_, i) => order(`${kitchenId}-o${from + i}`, kitchenId));
const find = (check: string, orderId?: string, spoils?: Parameters<typeof healthFinding>[3]): HealthFinding =>
  healthFinding(check, { checkVersion: V, day: DAY, orderId }, {}, spoils);

// 7 findings on 6 orders: o0 holds two.
const seven = (): HealthFinding[] => [
  find("ready_at_pickup", "k-hsr-o0"), find("ready_at_pickup", "k-hsr-o1"), find("ready_at_pickup", "k-hsr-o2"),
  find("ping_gap", "k-hsr-o0"), find("ping_gap", "k-hsr-o3"),
  find("missing_step", "k-hsr-o4", ["cook_time"]), find("missing_step", "k-hsr-o5", ["ride_time"]),
];

test("40 orders, 6 spoiled: 40 checked, 34 clean, share 0.85", () => {
  const s = healthSummary(DAY, orders(40), seven(), V);
  assert.equal(s.ordersChecked, 40);
  assert.equal(s.ordersClean, 34);
  assert.equal(s.cleanShare, 0.85);
  assert.equal(s.day, DAY);
  assert.equal(s.checkVersion, V);
});

test("perCheck counts findings, not orders", () => {
  assert.deepEqual(healthSummary(DAY, orders(40), seven(), V).perCheck, { ready_at_pickup: 3, ping_gap: 2, missing_step: 2 });
});

test("an order whose only finding is accuracy_missing is clean, and the note is counted", () => {
  const s = healthSummary(DAY, orders(2), [find("accuracy_missing", "k-hsr-o0")], V);
  assert.equal(s.ordersClean, 2);
  assert.equal(s.perCheck.accuracy_missing, 1);
});

test("no orders: 0 checked and share null", () => {
  const s = healthSummary(DAY, [], [], V);
  assert.equal(s.ordersChecked, 0);
  assert.equal(s.cleanShare, null);
  assert.deepEqual(s.kitchens, []);
});

test("one line per kitchen, sorted by kitchenId", () => {
  const f = [0, 1, 2].map((i) => find("ready_at_pickup", `k-hsr-o${i}`)).concat([0, 1, 2].map((i) => find("ping_gap", `k-2-o${i}`)));
  const s = healthSummary(DAY, [...orders(30), ...orders(10, "k-2")], f, V);
  assert.deepEqual(s.kitchens, [
    { kitchenId: "k-2", ordersChecked: 10, ordersClean: 7, cleanShare: 0.7 },
    { kitchenId: "k-hsr", ordersChecked: 30, ordersClean: 27, cleanShare: 0.9 },
  ]);
});

test("a synthetic order is not counted, nor its findings", () => {
  const s = healthSummary(DAY, [...orders(2), order("fake-1", "k9", true)], [find("ping_gap", "fake-1")], V);
  assert.equal(s.ordersChecked, 2);
  assert.equal(s.ordersClean, 2);
  assert.deepEqual(s.perCheck, {});
  assert.deepEqual(s.kitchens.map((k) => k.kitchenId), ["k-hsr"]);
});

test("a no_outcome finding with no order is counted in perCheck and spoils no order", () => {
  const s = healthSummary(DAY, orders(3), [find("no_outcome")], V);
  assert.equal(s.perCheck.no_outcome, 1);
  assert.equal(s.ordersClean, 3);
});

test("the share is rounded to 3 places", () => {
  assert.equal(healthSummary(DAY, orders(3), [find("ping_gap", "k-hsr-o0")], V).cleanShare, 0.667);
});
