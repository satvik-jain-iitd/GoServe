import { test } from "node:test";
import assert from "node:assert/strict";
import { doorStop } from "./doorStop";
import type { DoorFix } from "./doorFix";
import { DOOR_PARAMS } from "./door.params";

const P = { ...DOOR_PARAMS, version: "true_door@0" };
const fx = (hms: string, lat = 25.61772, lng = 85.117): DoorFix => ({ at: `2026-12-11T${hms}+05:30`, lat, lng });
const row = (fixes: DoorFix[]) => ({ fixes, deliveredAt: "2026-12-11T13:05:00+05:30" });

test("only fixes from 45 seconds before to 5 seconds after the delivery count", () => {
  const s = doorStop(row([fx("13:04:00"), fx("13:04:30"), fx("13:04:40"), fx("13:04:50"), fx("13:05:00")]), P);
  assert.equal(s?.fixes, 4);
});

test("the stop is the middle value of the lats and of the lngs", () => {
  const s = doorStop(row([fx("13:04:30", 25.61772, 85.117), fx("13:04:40", 25.61774, 85.11702), fx("13:04:50", 25.6177, 85.11698), fx("13:05:00", 25.61772, 85.117)]), P);
  assert.deepEqual(s, { lat: 25.61772, lng: 85.117, fixes: 4 });
});

test("one jump does not move the stop", () => {
  const s = doorStop(row([fx("13:04:40", 25.61772), fx("13:04:50", 25.62672), fx("13:05:00", 25.61774)]), P);
  assert.equal(s?.lat, 25.61774);
});

test("no fix in the window is no stop", () => {
  assert.equal(doorStop(row([fx("13:03:00")]), P), null);
  assert.equal(doorStop(row([]), P), null);
  assert.equal(doorStop({ fixes: [fx("13:05:00")], deliveredAt: "soon" }, P), null);
});

test("a bad fix is skipped and the others count", () => {
  const s = doorStop(row([fx("13:04:40", 95), fx("13:04:50", 25.61772), fx("13:05:00", 25.61774)]), P);
  assert.equal(s?.fixes, 2);
});
