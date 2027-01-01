import { test } from "node:test";
import assert from "node:assert/strict";
import { briefText } from "./brief";
import { BRIEF_PARAMS } from "./brief.params";
import { briefOfInputs, type BriefInputs } from "./briefOfInputs";
import type { DecisionKind, DecisionLine } from "./diary";
import type { HealthSummary } from "./healthSummary";
import type { OrderRow } from "./orderRow";

let n = 0;
const row = (o: Partial<OrderRow> = {}): OrderRow => ({
  orderId: `o-${++n}`, kitchenId: "k1", status: "delivered", synthetic: false, placedAt: "2026-12-10T07:00:00.000Z",
  promisedMin: 40, totalMin: 35, keptPromise: true, lateMin: 0,
  stages: { accept: null, cook: null, shelf: null, ride: null, door: null, total: 35 },
  itemCount: 1, billPaise: 10000, firstShownMin: null, lastShownMin: null, ...o,
});
const KINDS: DecisionKind[] = ["rider_choice", "promise", "kitchen_pick", "ready_time"];
const linesFor = (rows: OrderRow[], kinds = KINDS): DecisionLine[] => rows.flatMap((r) => kinds.map((kind) => ({
  id: `${kind}:${r.orderId}`, kind, at: r.placedAt, orderId: r.orderId, kitchenId: r.kitchenId, seen: {}, ruleVersion: "rule@1", chose: {}, outcome: { done: true },
})));
const summary: HealthSummary = { day: "2026-12-10", checkVersion: "data_health@1", ordersChecked: 2, ordersClean: 2, cleanShare: 1, perCheck: {}, kitchens: [] };
const night = { source: "night" as const, run: { day: "2026-12-10", status: "ok" as const, summary, error: null } };
const two = [row(), row()];
const base = (o: Partial<BriefInputs> = {}): BriefInputs => ({
  day: "2026-12-10", rows: two, weekBefore: [row()], kitchenNames: { k1: "HSR Test Kitchen" }, health: night,
  lines: linesFor(two), seats: [], modelLines: null, extraCameIn: [], ...o,
});
const part = (b: ReturnType<typeof briefOfInputs>, name: string) => b.parts.find((p) => p.name === name)?.lines.map((l) => l.text);

test("three parts from the line makers", () => {
  const b = briefOfInputs(base(), BRIEF_PARAMS);
  assert.deepEqual(b.parts.map((p) => p.name), ["came_in", "missing", "models"]);
  assert.deepEqual(part(b, "came_in"), ["HSR Test Kitchen: 2 orders (last week 1). 2 delivered, 0 cancelled.", "2 of 2 delivered on time (100%)."]);
  assert.deepEqual(part(b, "missing"), ["2 of 2 orders are clean (100%).", "Every decision left a full line."]);
  assert.deepEqual(part(b, "models"), ["No model is watching yet. The rule makes every decision."]);
  assert.equal(b.top, "Nothing needs you today.");
});

test("coverage counts ended real orders", () => {
  const ended = [...Array.from({ length: 7 }, () => row()), ...Array.from({ length: 3 }, () => row({ status: "cancelled" }))];
  const fake = row({ synthetic: true }), cooking = row({ status: "preparing" });
  const lines = [...linesFor(ended, ["rider_choice", "kitchen_pick", "ready_time"]), ...linesFor(ended.slice(1), ["promise"]), ...linesFor([fake, cooking])];
  const b = briefOfInputs(base({ rows: [...ended, fake, cooking], lines }), BRIEF_PARAMS);
  assert.ok(part(b, "missing")?.includes("Promise: 9 of 10 orders have a full line."), JSON.stringify(part(b, "missing")));
});

test("no rows or no lines is no diary", () => {
  for (const o of [{ lines: null }, { rows: null }]) {
    assert.ok(briefText(briefOfInputs(base(o), BRIEF_PARAMS)).includes("[bad] The decision diary is not recorded yet."), JSON.stringify(o));
  }
});

test("no seats is the plain model line", () => {
  assert.deepEqual(part(briefOfInputs(base({ seats: null }), BRIEF_PARAMS), "models"), ["No model is watching yet. The rule makes every decision."]);
});

test("a watching seat is scored from the model lines", () => {
  const seats = [{ key: "seat:promise:k1", version: 1, value: { mode: "shadow" }, created_at: "2026-12-01T00:00:00.000Z" }];
  const b = briefOfInputs(base({ seats, modelLines: [] }), BRIEF_PARAMS);
  assert.equal(part(b, "models")?.[0].startsWith("Promise: the model was closer on 0 of 0"), true, JSON.stringify(part(b, "models")));
});

test("extra came-in lines go on top of what came in", () => {
  assert.equal(part(briefOfInputs(base({ extraCameIn: ["3 lookers from outside the area."] }), BRIEF_PARAMS), "came_in")?.[0], "3 lookers from outside the area.");
});
