import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandOpenMinutes } from "./lostDemandOpenMinutes";

const at = (hm: string) => `2026-12-14T${hm}:00+05:30`;
const w = (a: string, b: string) => ({ from: at(a), to: at(b) });
const SOLD = [w("13:10", "15:00")];

test("a window that starts inside the slot", () => {
  assert.deepEqual(lostDemandOpenMinutes(w("13:00", "14:00"), SOLD), { slotMin: 60, openMin: 10, cutShort: true });
});

test("a slot before the window is whole", () => {
  assert.deepEqual(lostDemandOpenMinutes(w("12:00", "13:00"), SOLD), { slotMin: 60, openMin: 60, cutShort: false });
});

test("a slot inside the window is all off", () => {
  assert.deepEqual(lostDemandOpenMinutes(w("14:00", "15:00"), SOLD), { slotMin: 60, openMin: 0, cutShort: true });
});

test("two windows are both taken off", () => {
  assert.equal(lostDemandOpenMinutes(w("13:00", "14:00"), [w("13:10", "13:15"), w("13:20", "14:00")]).openMin, 15);
});

test("windows that overlap are not taken off twice", () => {
  assert.equal(lostDemandOpenMinutes(w("13:00", "14:00"), [w("13:30", "13:50"), w("13:10", "13:40")]).openMin, 20);
});

test("no window leaves the slot whole", () => {
  assert.deepEqual(lostDemandOpenMinutes(w("13:00", "14:00"), []), { slotMin: 60, openMin: 60, cutShort: false });
});
