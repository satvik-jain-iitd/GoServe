import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS, nextKitchenParamsCheck } from "./nextKitchen.params";

test("version 1 holds the agreed numbers", () => {
  assert.deepEqual(NEXT_KITCHEN_PARAMS, {
    version: "next_kitchen@1", reachM: 2500, lookWeight: 1, askWeight: 3, lookBackDays: 60, halfLifeDays: 30, privacyFloor: 3,
    rateLow: 0.1, rateMid: 0.2, rateHigh: 0.3, ordersPerCustomer: 4, firstDays: 30, minPeopleToTrust: 10, minAsksForRate: 10,
    kitchenRadiusDefaultM: 3000, pilotBox: { south: 25.4, north: 25.8, west: 84.9, east: 85.4 },
  });
  assert.match(NEXT_KITCHEN_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});

test("an ask must weigh more than nothing", () => {
  assert.ok(nextKitchenParamsCheck({ ...NEXT_KITCHEN_PARAMS, askWeight: 0 }).includes("ask weight must be above 0"));
});

test("the rates must go up", () => {
  assert.ok(nextKitchenParamsCheck({ ...NEXT_KITCHEN_PARAMS, rateLow: 0.3, rateHigh: 0.1 }).includes("rate low must not be above rate high"));
  assert.ok(nextKitchenParamsCheck({ ...NEXT_KITCHEN_PARAMS, rateMid: 0.5, rateHigh: 0.3 }).includes("rate mid must be between low and high"));
});

test("the privacy floor is 3 or more", () => {
  assert.ok(nextKitchenParamsCheck({ ...NEXT_KITCHEN_PARAMS, privacyFloor: 1 }).includes("privacy floor must be 3 or more"));
});

test("the shipped numbers are good and frozen", () => {
  assert.deepEqual(nextKitchenParamsCheck(NEXT_KITCHEN_PARAMS), []);
  assert.ok(Object.isFrozen(NEXT_KITCHEN_PARAMS));
  assert.ok(Object.isFrozen(NEXT_KITCHEN_PARAMS.pilotBox));
  try { (NEXT_KITCHEN_PARAMS as { reachM: number }).reachM = 1; } catch { /* strict mode throws */ }
  assert.equal(NEXT_KITCHEN_PARAMS.reachM, 2500);
});
