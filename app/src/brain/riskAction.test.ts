// A6-S05: the action for a level. Off in shadow by default; version 1 has no block.
import { test } from "node:test";
import assert from "node:assert/strict";
import { riskActionOf } from "./riskAction";
import { RISK_ACTION_PARAMS, type RiskActionParams } from "./riskRule.params";
import type { RiskLevel } from "./riskRule";

const LIVE_ON: RiskActionParams = { version: "risk_action@0", mode: "live", on: ["kitchen_calls_first"] };
const LIVE_OFF: RiskActionParams = { version: "risk_action@0", mode: "live", on: [] };

test("shadow keeps the would-be", () => {
  assert.deepEqual(riskActionOf("high", RISK_ACTION_PARAMS), { action: "none", wouldBe: "kitchen_calls_first" });
  assert.deepEqual(riskActionOf("check", RISK_ACTION_PARAMS), { action: "none", wouldBe: "kitchen_calls_first" });
});

test("live and on", () => {
  assert.deepEqual(riskActionOf("check", LIVE_ON), { action: "kitchen_calls_first", wouldBe: "kitchen_calls_first" });
});

test("live but not on", () => {
  assert.equal(riskActionOf("high", LIVE_OFF).action, "none");
});

test("on but in shadow is still none", () => {
  assert.equal(riskActionOf("high", { ...LIVE_ON, mode: "shadow" }).action, "none");
});

test("low is none", () => {
  for (const p of [RISK_ACTION_PARAMS, LIVE_ON]) assert.deepEqual(riskActionOf("low", p), { action: "none", wouldBe: "none" });
});

test("never block", () => {
  for (const l of ["low", "check", "high"] as RiskLevel[]) for (const p of [RISK_ACTION_PARAMS, LIVE_ON, LIVE_OFF]) {
    const r = riskActionOf(l, p);
    for (const a of [r.action, r.wouldBe]) assert.ok(a === "none" || a === "kitchen_calls_first", a);
  }
});
