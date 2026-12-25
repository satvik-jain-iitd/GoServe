// A2-S02: the step an order was in when it stopped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stopStepOf, type StopEvent } from "./stopStep";

const e = (event: string, hhmmss: string, actor: string | null = null): StopEvent => ({ event, actor, at: `2026-12-10T${hhmmss}.000Z` });
const cooking = [e("order.placed", "06:30:00"), e("order.accepted", "06:32:00"), e("order.preparing", "06:35:00"), e("order.cancelled", "06:39:00", "kitchen")];

test("a stop after cooking started is preparing", () => {
  assert.equal(stopStepOf(cooking), "preparing");
});

test("a stop 40 seconds after placing is placed", () => {
  assert.equal(stopStepOf([e("order.placed", "06:30:00"), e("order.cancelled", "06:30:40")]), "placed");
});

test("picked up and arriving both read as out_for_delivery; assigned after ready reads as ready", () => {
  const road = [e("order.placed", "06:30:00"), e("order.accepted", "06:32:00"), e("order.preparing", "06:35:00"), e("order.ready", "06:50:00"),
    e("order.picked_up", "07:01:00"), e("watch.late", "07:05:00"), e("order.arriving", "07:14:00"), e("order.cancelled", "07:17:00")];
  assert.equal(stopStepOf(road), "out_for_delivery");
  assert.equal(stopStepOf([e("order.ready", "06:50:00"), e("order.arriving", "07:14:00"), e("order.cancelled", "07:17:00")]), "out_for_delivery");
  assert.equal(stopStepOf([e("order.placed", "06:30:00"), e("order.ready", "06:50:00"), e("order.assigned", "06:52:00"), e("order.cancelled", "06:55:00")]), "ready");
});

test("the order of the list does not matter", () => {
  assert.equal(stopStepOf([...cooking].reverse()), "preparing");
});

test("no cancel event is no answer; a cancel with no step before it is placed", () => {
  assert.equal(stopStepOf(cooking.slice(0, 3)), null);
  assert.equal(stopStepOf([]), null);
  assert.equal(stopStepOf([e("customer.call", "06:29:00"), e("order.cancelled", "06:30:00")]), "placed");
});
