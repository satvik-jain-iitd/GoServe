// F2-S03: a line id that stays the same on a retry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaryLineId } from "./diaryId";

test("the same decision gives the same id", () => {
  const a = diaryLineId("promise", "2026-12-11T07:00:00.000Z", { orderId: "o-101" });
  const b = diaryLineId("promise", "2026-12-11T07:00:00.000Z", { orderId: "o-101" });
  assert.equal(a, "promise:o-101:2026-12-11T07:00:00.000Z");
  assert.equal(b, a);
});

test("the same moment in India time gives the same id", () => {
  assert.equal(diaryLineId("promise", "2026-12-11T12:30:00+05:30", { orderId: "o-101" }), "promise:o-101:2026-12-11T07:00:00.000Z");
});

test("two runs a minute apart give two ids", () => {
  assert.notEqual(
    diaryLineId("rider_choice", "2026-12-11T07:10:00.000Z", { orderId: "o-101" }),
    diaryLineId("rider_choice", "2026-12-11T07:11:00.000Z", { orderId: "o-101" }),
  );
});

test("with no order the kitchen is the subject", () => {
  assert.equal(diaryLineId("forecast", "2026-12-11T00:30:00.000Z", { kitchenId: "k-1" }), "forecast:k-1:2026-12-11T00:30:00.000Z");
});

test("no order and no kitchen is refused, and so is a time that is not ISO", () => {
  assert.deepEqual(diaryLineId("forecast", "2026-12-11T00:30:00.000Z", {}), { refused: "no_subject" });
  assert.deepEqual(diaryLineId("promise", "11 Dec, 12:40", { orderId: "o-101" }), { refused: "at_not_iso" });
});
