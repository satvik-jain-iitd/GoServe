import { test } from "node:test";
import assert from "node:assert/strict";
import { seatGateOf } from "./seatGate";
import { SEAT_GATE_PARAMS } from "./seat.params";
import type { Scorecard } from "./scorecard";
import type { AdviserSpeed } from "./adviserSpeed";

const card = (o: Partial<Scorecard> = {}): Scorecard => ({
  kind: "ready_time", kitchenId: "k1", from: "2026-11-24", to: "2026-12-07", adviser: "fake@1",
  decisions: 250, answered: 240, judged: 240, adviserCloser: 130, ruleCloser: 80, tie: 30, waiting: 0, same: 0, differ: 0, days: 14, ...o,
});
const speed = (p95: number | null): AdviserSpeed => ({ median: p95 === null ? null : 400, p95, over: 0, of: p95 === null ? 0 : 240 });

test("a good card passes", () => {
  assert.deepEqual(seatGateOf(card(), speed(900), 1500, SEAT_GATE_PARAMS), { pass: true, why: [] });
});

test("too few judged", () => {
  assert.deepEqual(seatGateOf(card({ judged: 120, adviserCloser: 70, ruleCloser: 30, tie: 20 }), speed(900), 1500, SEAT_GATE_PARAMS), { pass: false, why: ["Only 120 judged decisions. It needs 200."] });
});

test("not closer often enough", () => {
  assert.deepEqual(seatGateOf(card({ adviserCloser: 100, ruleCloser: 110 }), speed(900), 1500, SEAT_GATE_PARAMS), { pass: false, why: ["The model was closer on 48 of 100. It needs 60."] });
});

test("too slow", () => {
  assert.deepEqual(seatGateOf(card(), speed(1800), 1500, SEAT_GATE_PARAMS).why, ["Slow: 1800 ms. The limit is 1500 ms."]);
  assert.deepEqual(seatGateOf(card(), speed(null), 1500, SEAT_GATE_PARAMS).why, ["No answer times yet."]);
});

test("a choice in shadow never passes", () => {
  const c = card({ kind: "rider_choice", judged: 0, same: 190, differ: 50, adviserCloser: "not_known", ruleCloser: "not_known", tie: "not_known", days: 2 });
  assert.deepEqual(seatGateOf(c, speed(9000), 1500, SEAT_GATE_PARAMS), { pass: false, why: ["A choice cannot be judged in shadow."] });
});

test("few days and few answers are named", () => {
  assert.deepEqual(seatGateOf(card({ days: 9 }), speed(900), 1500, SEAT_GATE_PARAMS).why, ["Only 9 days in shadow. It needs 14."]);
  assert.deepEqual(seatGateOf(card({ answered: 200 }), speed(900), 1500, SEAT_GATE_PARAMS).why, ["It answered 80 of 100. It needs 95."]);
});
