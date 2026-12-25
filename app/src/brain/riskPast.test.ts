// A6-S03: signals from a customer's past orders. Shadow only: they feed a score and never block an order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riskSignalsOf, type RiskPastOrder } from "./riskPast";
import { RISK_RULE_PARAMS } from "./riskRule.params";
import { riskSignalsCheck } from "./riskSignals";

const P = { ...RISK_RULE_PARAMS, version: "risk_rule@0" };
const past = (placedAt: string, o: Partial<RiskPastOrder> = {}): RiskPastOrder => ({ placedAt, status: "delivered", stopCode: null, moneyDueReason: null, ...o });
const NEW = { placedAt: "2026-12-12T20:05:00+05:30", billPaise: 24000 };

test("counts from the past", () => {
  const s = riskSignalsOf(NEW, [
    past("2026-12-01T13:00:00+05:30"), past("2026-12-02T13:00:00+05:30"),
    past("2026-12-03T13:00:00+05:30", { status: "cancelled", stopCode: "refused_at_door" }),
    past("2026-12-04T13:00:00+05:30", { moneyDueReason: "did_not_have_money" }),
  ], P);
  assert.deepEqual([s.pastDelivered, s.pastRefused, s.pastNotHome, s.pastMoneyNotCollected, s.firstOrder], [2, 1, 0, 1, false]);
});

test("no past", () => {
  const s = riskSignalsOf(NEW, [], P);
  assert.deepEqual([s.pastDelivered, s.pastRefused, s.pastNotHome, s.pastMoneyNotCollected, s.ordersLast60Min, s.firstOrder], [0, 0, 0, 0, 0, true]);
});

test("the last hour", () => {
  const s = riskSignalsOf(NEW, ["19:10", "19:40", "18:00"].map((hm) => past(`2026-12-12T${hm}:00+05:30`)), P);
  assert.equal(s.ordersLast60Min, 2);
});

test("hour and bill", () => {
  const s = riskSignalsOf({ placedAt: "2026-12-12T23:30:00+05:30", billPaise: 62000 }, [], P);
  assert.deepEqual([s.placedHour, s.billRs], [23, 620]);
  assert.equal(riskSignalsOf({ ...NEW, billPaise: 34050 }, [], P).billRs, 341);
});

test("only orders before this one count", () => {
  const s = riskSignalsOf(NEW, [past("2026-12-12T20:30:00+05:30", { status: "cancelled", stopCode: "refused_at_door" }), past("2026-12-03T13:00:00+05:30", { status: "cancelled", stopCode: "not_at_home" })], P);
  assert.deepEqual([s.pastRefused, s.pastNotHome, s.ordersLast60Min, s.firstOrder], [0, 1, 0, false]);
  assert.equal(riskSignalsOf(NEW, [past("2026-12-12T20:30:00+05:30")], P).firstOrder, true);
});

test("the output passes the check", () => {
  assert.deepEqual(riskSignalsCheck(riskSignalsOf(NEW, [past("2026-12-12T19:10:00+05:30")], P)), []);
});
