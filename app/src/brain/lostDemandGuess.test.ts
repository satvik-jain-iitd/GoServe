import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandGuess } from "./lostDemandGuess";
import { LOST_DEMAND_PARAMS } from "./lostDemand.params";

const P = { ...LOST_DEMAND_PARAMS, minOpenMin: 10, maxScale: 3, version: "lost_demand@0" };
const x = (o: Partial<{ sold: number; openMin: number; slotMin: number; lost: number }> = {}) => ({ sold: 6, openMin: 20, slotMin: 60, lost: 0, ...o });

test("scale up a cut-short slot", () => {
  assert.equal(lostDemandGuess(x(), P), 18);
});

test("too few open minutes is cannot tell", () => {
  assert.equal(lostDemandGuess(x({ openMin: 5 }), P), null);
});

test("a whole slot is what was sold", () => {
  assert.equal(lostDemandGuess(x({ openMin: 60 }), P), 6);
});

test("the cap holds", () => {
  assert.equal(lostDemandGuess(x({ openMin: 5 }), { ...P, minOpenMin: 5 }), 18);
});

test("never under sold plus lost", () => {
  assert.equal(lostDemandGuess(x({ lost: 14 }), P), 20);
  assert.equal(lostDemandGuess(x({ sold: 0, lost: 3 }), P), 3);
});
