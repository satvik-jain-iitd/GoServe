import { test } from "node:test";
import assert from "node:assert/strict";
import { confidenceTableOf } from "./confidenceTable";
import { CONFIDENCE_TABLE_PARAMS } from "./seat.params";
import type { LineScore } from "./scoreGuess";

const s = (confidence: number | undefined, adviserRight: boolean): LineScore => ({
  result: "judged", ruleRight: true, adviserRight, winner: "tie", ...(confidence === undefined ? {} : { confidence }),
});
const eights = Array.from({ length: 10 }, (_, i) => s(0.8 + i / 100, i < 6));

test("a full band shows its share", () => {
  assert.deepEqual(confidenceTableOf(eights, CONFIDENCE_TABLE_PARAMS), [{ band: "0.8 to 0.9", answers: 10, right: 6, text: "10 answers, 6 right, 60%" }]);
});

test("a thin band says too few", () => {
  const rows = confidenceTableOf([s(0.9, true), s(0.95, true), s(1, false), ...eights], CONFIDENCE_TABLE_PARAMS);
  assert.deepEqual(rows[1], { band: "0.9 to 1.0", answers: 3, right: 2, text: "3 answers, too few" });
  assert.equal(rows[0].band, "0.8 to 0.9");
});

test("answers with no confidence get their own row", () => {
  const rows = confidenceTableOf([s(undefined, true), s(0.3, false)], CONFIDENCE_TABLE_PARAMS);
  assert.deepEqual(rows.map((r) => r.band), ["0.3 to 0.4", "no confidence"]);
  assert.deepEqual(rows[1], { band: "no confidence", answers: 1, right: 1, text: "1 answers, too few" });
});

test("choices that differ are not counted", () => {
  const rows = confidenceTableOf([
    { result: "differ", winner: "not_known", confidence: 0.9 }, { result: "same", confidence: 0.9 },
    { result: "judged", winner: "adviser", ruleMiss: 3, adviserMiss: 1, confidence: 0.9 }, { result: "waiting" },
  ], CONFIDENCE_TABLE_PARAMS);
  assert.deepEqual(rows, []);
});

test("1.0 falls in the top band", () => {
  assert.equal(confidenceTableOf([s(1, true)], CONFIDENCE_TABLE_PARAMS)[0].band, "0.9 to 1.0");
  assert.equal(confidenceTableOf([s(0.7, true)], CONFIDENCE_TABLE_PARAMS)[0].band, "0.7 to 0.8");
});
