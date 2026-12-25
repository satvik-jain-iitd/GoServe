import { test } from "node:test";
import assert from "node:assert/strict";
import { briefDiaryLines } from "./briefDiary";
import { BRIEF_PARAMS } from "./brief.params";
import type { DiaryCoverageRow } from "./diaryCoverage";

const row = (kind: DiaryCoverageRow["kind"], orders: number, full: number): DiaryCoverageRow =>
  ({ kind, orders, lines: full, withOutcome: full, versionUnknown: 0, full, share: orders === 0 ? null : full / orders, missing: [] });

test("the emptiest kind first", () => {
  const got = briefDiaryLines([row("rider_choice", 10, 9), row("promise", 10, 0)], BRIEF_PARAMS);
  assert.deepEqual(got[0], { text: "Promise: 0 of 10 orders have a full line.", mark: "bad" });
  assert.equal(got.length, 2);
});

test("at the limit is ok; below is bad", () => {
  assert.deepEqual(briefDiaryLines([row("rider_choice", 10, 9)], BRIEF_PARAMS), [
    { text: "Rider choice: 9 of 10 orders have a full line.", mark: "ok" },
  ]);
  assert.equal(briefDiaryLines([row("rider_choice", 100, 89)], BRIEF_PARAMS)[0].mark, "bad");
});

test("all full is one ok line", () => {
  assert.deepEqual(briefDiaryLines([row("rider_choice", 10, 10), row("promise", 10, 10)], BRIEF_PARAMS), [
    { text: "Every decision left a full line.", mark: "ok" },
  ]);
});

test("no order is none", () => {
  assert.deepEqual(briefDiaryLines([row("rider_choice", 0, 0), row("promise", 0, 0)], BRIEF_PARAMS), [
    { text: "No order to count.", mark: "none" },
  ]);
  assert.deepEqual(briefDiaryLines([], BRIEF_PARAMS), [{ text: "No order to count.", mark: "none" }]);
});

test("no diary is bad", () => {
  assert.deepEqual(briefDiaryLines(null, BRIEF_PARAMS), [{ text: "The decision diary is not recorded yet.", mark: "bad" }]);
});

test("same share sorts by kind", () => {
  const got = briefDiaryLines([row("ready_time", 10, 5), row("promise", 10, 5)], BRIEF_PARAMS);
  assert.deepEqual(got.map((l) => l.text.split(":")[0]), ["Promise", "Ready time"]);
});
