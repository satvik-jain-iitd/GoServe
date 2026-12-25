import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTOPILOT_PARAMS, autopilotParamsCheck } from "./autopilot.params";
import { PARAMS_VERSION } from "./params";

test("the shipped numbers are version autopilot@1", () => {
  assert.deepEqual({ ...AUTOPILOT_PARAMS }, {
    version: "autopilot@1", safetyShare: 0.2, coverDays: 2, vendorWindowDays: 30, priceJumpShare: 0.15, countTopN: 10,
    countMaxAgeDays: 2, ordersPerStaffHour: 8, minCrew: 2, historyDays: 7, countWindowDays: 14, priceBuysBack: 4, priceMinBuys: 2,
  });
  assert.match(AUTOPILOT_PARAMS.version, PARAMS_VERSION);
  assert.ok(Object.isFrozen(AUTOPILOT_PARAMS));
});

test("safetyShare outside 0 to 1 is refused", () => {
  assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, safetyShare: 1.5 }), "safetyShare must be 0 to 1");
  assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, safetyShare: -0.1 }), "safetyShare must be 0 to 1");
});

test("priceJumpShare outside 0 to 1 is refused", () => {
  assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, priceJumpShare: 2 }), "priceJumpShare must be 0 to 1");
});

test("a crew of 0 is refused", () => {
  assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, minCrew: 0 }), "minCrew must be 1 or more");
});

test("an empty version is refused", () => {
  assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, version: "" }), "version missing");
});

test("a day count must be a whole number, 1 or more", () => {
  assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, coverDays: 1.5 }), "coverDays must be a whole number, 1 or more");
  for (const k of ["vendorWindowDays", "countTopN", "countMaxAgeDays", "ordersPerStaffHour", "historyDays", "countWindowDays", "priceBuysBack", "priceMinBuys"] as const) {
    assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, [k]: 0 }), `${k} must be a whole number, 1 or more`);
    assert.equal(autopilotParamsCheck({ ...AUTOPILOT_PARAMS, [k]: 2.5 }), `${k} must be a whole number, 1 or more`);
  }
});

test("the shipped numbers pass", () => {
  assert.equal(autopilotParamsCheck(AUTOPILOT_PARAMS), null);
});
