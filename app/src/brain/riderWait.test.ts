// 4-S04: how long the food waited for a rider, from the order's saved steps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riderWait, type OrderStep } from "./riderWait";

const at = (hms: string) => `2026-12-11T${hms}+05:30`;
const s = (event: string, hms: string): OrderStep => ({ event: `order.${event}`, at: at(hms) });
const full = [s("ready", "13:05:00"), s("assigned", "13:05:02"), s("picked_up", "13:11:30"), s("delivered", "13:27:00")];

test("ready to first assigned is the wait (web assign_rider writes order.assigned)", () => {
  assert.deepEqual(riderWait(full), { riderWaitS: 2, riderChanged: false, cancelledBeforePickup: false });
});

test("not picked up and not cancelled gives null", () => {
  assert.equal(riderWait([s("ready", "13:05:00"), s("assigned", "13:05:02")]), null);
});

test("a second assigned step is a rider change", () => {
  const r = riderWait([s("ready", "13:05:00"), s("assigned", "13:05:02"), s("assigned", "13:09:40"), s("picked_up", "13:12:00")]);
  assert.deepEqual(r, { riderWaitS: 2, riderChanged: true, cancelledBeforePickup: false });
});

test("cancelled before pick up", () => {
  const r = riderWait([s("ready", "13:05:00"), s("assigned", "13:05:02"), s("cancelled", "13:08:00")]);
  assert.deepEqual(r, { riderWaitS: 2, riderChanged: false, cancelledBeforePickup: true });
});

test("the answer has only three keys", () => {
  assert.deepEqual(Object.keys(riderWait(full)!).sort(), ["cancelledBeforePickup", "riderChanged", "riderWaitS"]);
});

test("steps out of order are sorted by time first", () => {
  const r = riderWait([full[3], s("assigned", "13:09:40"), full[2], full[1], full[0]]);
  assert.deepEqual(r, { riderWaitS: 2, riderChanged: true, cancelledBeforePickup: false });
});

test("a missing ready or assigned step gives no wait", () => {
  assert.equal(riderWait([s("assigned", "13:05:02"), s("picked_up", "13:11:30")])!.riderWaitS, null);
  assert.equal(riderWait([s("ready", "13:05:00"), s("cancelled", "13:06:00")])!.riderWaitS, null);
});
