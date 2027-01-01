// 9-S10: the day-one band as a diary line, one a day per place.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { DecisionLine } from "./diary";
import { diaryCheck } from "./diaryCheck";
import { diaryGuard } from "./diaryGuard";
import type { NextKitchenBandChose } from "./nextKitchenBand";
import { nextKitchenDiaryLine } from "./nextKitchenDiary";

const SEEN = { now: "2026-12-11T10:00:00+05:30", place: "p1", askers: 20, lookedNotAsked: 40 };
const BAND = { chose: { people: 33.33, lo: 3, mid: 6, hi: 10, note: null } as NextKitchenBandChose, ruleVersion: "next_kitchen@1" };
const PINS = ["800020", "800026"];

test("a forecast line with the place, the pins and the band", () => {
  const l = nextKitchenDiaryLine(SEEN, PINS, BAND) as DecisionLine;
  assert.deepEqual([l.kind, l.at, l.ruleVersion, l.kitchenId, l.orderId], ["forecast", SEEN.now, "next_kitchen@1", undefined, undefined]);
  assert.deepEqual(l.seen, { now: SEEN.now, place: "p1", pins: PINS, people: 33.33, askers: 20, lookedNotAsked: 40 });
  assert.deepEqual(l.chose, { lo: 3, mid: 6, hi: 10, note: null });
});

test("one id a day", () => {
  const a = nextKitchenDiaryLine(SEEN, PINS, BAND) as DecisionLine;
  const b = nextKitchenDiaryLine({ ...SEEN, now: "2026-12-11T18:00:00+05:30" }, PINS, BAND) as DecisionLine;
  assert.equal(a.id, "forecast:place:p1:2026-12-11");
  assert.equal(b.id, a.id);
});

test("nothing personal, and the F2 check passes", () => {
  const l = nextKitchenDiaryLine(SEEN, PINS, BAND) as DecisionLine;
  assert.deepEqual(diaryGuard(l), []);
  assert.deepEqual(diaryCheck(l), []);
});
