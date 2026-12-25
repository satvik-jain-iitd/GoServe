import { test } from "node:test";
import assert from "node:assert/strict";
import { healthOrdersOf, type HealthEventRow } from "./healthOrders";

const at = (day: string, hm: string) => new Date(`${day}T${hm}:00+05:30`).toISOString();
const ev = (order_id: string, event: string, created_at: string, kitchen_id = "k1"): HealthEventRow => ({ order_id, kitchen_id, event: `order.${event}`, created_at });
const D = "2026-12-10";
const seven = (id: string, kitchen = "k1"): HealthEventRow[] => [
  ev(id, "placed", at(D, "13:00"), kitchen), ev(id, "accepted", at(D, "13:01"), kitchen), ev(id, "preparing", at(D, "13:02"), kitchen),
  ev(id, "ready", at(D, "13:20"), kitchen), ev(id, "picked_up", at(D, "13:25"), kitchen), ev(id, "arriving", at(D, "13:38"), kitchen),
  ev(id, "delivered", at(D, "13:41"), kitchen),
];

test("the seven steps of o-1 come back, delivered, not synthetic, no pings read", () => {
  const out = healthOrdersOf(D, seven("o-1"), []);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], {
    orderId: "o-1", kitchenId: "k1", day: D, status: "delivered", closedWithoutCode: false, synthetic: false, pings: null,
    steps: {
      placed: at(D, "13:00"), accepted: at(D, "13:01"), preparing: at(D, "13:02"), ready: at(D, "13:20"),
      picked_up: at(D, "13:25"), arriving: at(D, "13:38"), delivered: at(D, "13:41"),
    },
  });
});

test("order.delivered_without_code sets closedWithoutCode", () => {
  const out = healthOrdersOf(D, [...seven("o-2"), ev("o-2", "delivered_without_code", at(D, "13:41"))], []);
  assert.equal(out[0].closedWithoutCode, true);
});

test("an order that ends after midnight belongs to the next India day only", () => {
  const rows = [ev("o-3", "placed", at(D, "23:50")), ev("o-3", "delivered", at("2026-12-11", "00:20"))];
  assert.deepEqual(healthOrdersOf(D, rows, []), []);
  assert.deepEqual(healthOrdersOf("2026-12-11", rows, []).map((o) => o.orderId), ["o-3"]);
});

test("a kitchen in the synthetic list gives synthetic true", () => {
  assert.equal(healthOrdersOf(D, seven("o-4", "k9"), ["k9"])[0].synthetic, true);
});

test("an order with no end is left out", () => {
  assert.deepEqual(healthOrdersOf(D, [ev("o-5", "placed", at(D, "12:00")), ev("o-5", "accepted", at(D, "12:01"))], []), []);
});

test("a cancelled order has status cancelled and only the steps it has", () => {
  const out = healthOrdersOf(D, [ev("o-6", "placed", at(D, "12:00")), ev("o-6", "cancelled", at(D, "12:05"))], []);
  assert.equal(out[0].status, "cancelled");
  assert.deepEqual(out[0].steps, { placed: at(D, "12:00") });
});

test("two order.ready rows: the first one counts, and the list is sorted by orderId", () => {
  const rows = [...seven("o-8"), ev("o-8", "ready", at(D, "13:24")), ...seven("o-7")].reverse();
  const out = healthOrdersOf(D, rows, []);
  assert.deepEqual(out.map((o) => o.orderId), ["o-7", "o-8"]);
  assert.equal(out[1].steps.ready, at(D, "13:20"));
});
