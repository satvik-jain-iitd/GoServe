import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgeRush, type NudgeZone } from "./nudgeRush";

const zone = (x: Partial<NudgeZone> = {}): NudgeZone => ({ kitchenId: "k1", state: "open", waiting: 4, riders: 3, updatedAt: "2026-12-11T07:19:00.000Z", ...x });
const NOW = "2026-12-11T07:20:00.000Z";

test("an open zone is calm", () => {
  assert.equal(nudgeRush(zone(), NOW, NUDGE_PARAMS), "calm");
});

test("a slow zone is a rush", () => {
  assert.equal(nudgeRush(zone({ state: "slow" }), NOW, NUDGE_PARAMS), "rush");
});

test("a closed zone is full", () => {
  assert.equal(nudgeRush(zone({ state: "closed" }), NOW, NUDGE_PARAMS), "full");
});

test("old or missing is unknown", () => {
  assert.equal(nudgeRush(zone({ updatedAt: "2026-12-11T07:10:00.000Z" }), NOW, NUDGE_PARAMS), "unknown");
  assert.equal(nudgeRush(zone({ state: "slow", updatedAt: "2026-12-11T07:15:00.000Z" }), NOW, NUDGE_PARAMS), "rush");
  assert.equal(nudgeRush(null, NOW, NUDGE_PARAMS), "unknown");
  assert.equal(nudgeRush(zone({ state: "busy" as NudgeZone["state"] }), NOW, NUDGE_PARAMS), "unknown");
  assert.equal(nudgeRush(zone({ updatedAt: "yesterday" }), NOW, NUDGE_PARAMS), "unknown");
});
