import { test } from "node:test";
import assert from "node:assert/strict";
import { healthFinding, HEALTH_USES, type HealthFindingBase } from "./health";
import { healthCleanFor } from "./healthClean";

const base: HealthFindingBase = { checkVersion: "data_health@1", day: "2026-12-10", orderId: "o-101" };

test("ready_at_pickup is not clean for cook_time", () => {
  assert.equal(healthCleanFor([healthFinding("ready_at_pickup", base)], "cook_time"), false);
});

test("ready_at_pickup is clean for ride_time", () => {
  assert.equal(healthCleanFor([healthFinding("ready_at_pickup", base)], "ride_time"), true);
});

test("no finding is clean for each of the six uses", () => {
  for (const u of HEALTH_USES) assert.equal(healthCleanFor([], u), true, u);
});

test("accuracy_missing is a note: still clean for rider_track", () => {
  assert.equal(healthCleanFor([healthFinding("accuracy_missing", base)], "rider_track"), true);
});
