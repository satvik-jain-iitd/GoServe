import { test } from "node:test";
import assert from "node:assert/strict";
import { RISK_SIGNAL_KEYS, riskSignalsCheck } from "./riskSignals";

const GOOD = { pastDelivered: 3, pastRefused: 0, pastNotHome: 1, pastMoneyNotCollected: 0, ordersLast60Min: 1, billRs: 340, firstOrder: false, placedHour: 13 };

test("good signals pass", () => {
  assert.deepEqual(riskSignalsCheck(GOOD), []);
  assert.deepEqual(riskSignalsCheck({ ...GOOD, now: "2026-12-12T13:05:00+05:30" }), []);
  assert.deepEqual(riskSignalsCheck({ ...GOOD, now: 5 }), ["bad:now"]);
});

test("a personal key is named", () => {
  assert.deepEqual(riskSignalsCheck({ ...GOOD, phone: "9876543210" }), ["not_allowed:phone"]);
  assert.deepEqual(riskSignalsCheck({ ...GOOD, address: "x" }), ["not_allowed:address"]);
});

test("bad numbers are named", () => {
  assert.deepEqual(riskSignalsCheck({ ...GOOD, billRs: -5 }), ["bad:billRs"]);
  assert.deepEqual(riskSignalsCheck({ ...GOOD, placedHour: 24 }), ["bad:placedHour"]);
  assert.deepEqual(riskSignalsCheck({ ...GOOD, pastRefused: 1.5 }), ["bad:pastRefused"]);
  assert.deepEqual(riskSignalsCheck({ ...GOOD, firstOrder: "no" }), ["bad:firstOrder"]);
});

test("missing keys are named", () => {
  const p = riskSignalsCheck({});
  assert.equal(p.length, 8);
  assert.equal(p[0], "missing:pastDelivered");
  assert.equal(RISK_SIGNAL_KEYS.length, 8);
  assert.deepEqual(riskSignalsCheck(null), ["bad:signals"]);
});
