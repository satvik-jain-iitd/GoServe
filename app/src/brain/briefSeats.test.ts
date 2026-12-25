import { test } from "node:test";
import assert from "node:assert/strict";
import { BRIEF_PARAMS } from "./brief.params";
import { briefModelViews } from "./briefSeats";
import type { DecisionKind, DecisionLine } from "./diary";
import type { SeatRow } from "./seat";

const row = (kind: DecisionKind, mode: string, kitchenId = "k1"): SeatRow =>
  ({ key: `seat:${kind}:${kitchenId}`, version: 1, value: { mode, adviser: "fake@1" }, created_at: "2026-12-01T00:00:00.000Z" });
const line = (kind: DecisionKind, at: string, chose: Record<string, unknown>, shadow: Record<string, unknown>, outcome?: Record<string, unknown>): DecisionLine =>
  ({ id: `${kind}:${at}`, kind, at, kitchenId: "k1", seen: {}, ruleVersion: "r@1", chose, shadow: { adviser: "fake", version: "1", chose: { ...shadow, status: "ok" }, ms: 100 }, ...(outcome ? { outcome } : {}) });

test("a shadow seat gets a card and a gate", () => {
  const lines = ["2026-12-04", "2026-12-07", "2026-12-10"].map((d) => line("ready_time", `${d}T06:00:00.000Z`, { readyMin: 20 }, { readyMin: 18 }, { readyMin: 19 }));
  lines.push(line("ready_time", "2026-12-03T06:00:00.000Z", { readyMin: 20 }, { readyMin: 18 }, { readyMin: 19 }));
  const views = briefModelViews([row("ready_time", "shadow")], ["k1"], lines, "2026-12-10", BRIEF_PARAMS);
  assert.equal(views.length, 1);
  const v = views[0];
  assert.equal(v.kind, "ready_time");
  assert.equal(v.kitchenId, "k1");
  assert.equal(v.card?.from, "2026-12-04");
  assert.equal(v.card?.to, "2026-12-10");
  assert.equal(v.card?.decisions, 3);
  assert.equal(v.gate?.pass, false);
});

test("off seats give nothing", () => {
  assert.deepEqual(briefModelViews(null, ["k1"], [], "2026-12-10", BRIEF_PARAMS), []);
  assert.deepEqual(briefModelViews([row("ready_time", "off"), row("promise", "off")], ["k1"], [], "2026-12-10", BRIEF_PARAMS), []);
});

test("no scorer gives a null card", () => {
  assert.deepEqual(briefModelViews([row("nudge", "shadow")], ["k1"], [], "2026-12-10", BRIEF_PARAMS), [{ kind: "nudge", kitchenId: "k1", card: null, gate: null }]);
});

test("a choice uses the choice scorer", () => {
  const lines = [line("rider_choice", "2026-12-10T06:00:00.000Z", { riderId: "r1" }, { riderId: "r1" })];
  const [v] = briefModelViews([row("rider_choice", "shadow")], ["k1"], lines, "2026-12-10", BRIEF_PARAMS);
  assert.equal(v.card?.same, 1);
});

test("a seat at another kitchen is read for that kitchen", () => {
  const views = briefModelViews([row("promise", "shadow", "k2")], ["k1", "k2"], [], "2026-12-10", BRIEF_PARAMS);
  assert.deepEqual(views.map((v) => [v.kind, v.kitchenId]), [["promise", "k2"]]);
});
