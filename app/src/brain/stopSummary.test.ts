// A2-S09: the summary of a day's stops.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stopSummaryOf } from "./stopSummary";
import type { StopLine } from "./stopLine";
import { stopSideOf } from "./stopReason";

const line = (o: Partial<StopLine> = {}): StopLine => {
  const l: StopLine = { orderId: "o1", kitchenId: "k1", by: "kitchen", step: "placed", minutes: 3, code: "dish_finished", source: "sorted",
    side: "kitchen", loss: { thali: "no", trip: false }, words: null, ruleVersion: "reason_words@0", ...o };
  return { ...l, side: o.side ?? stopSideOf(l.code) };
};
const ten = (): StopLine[] => [
  ...Array.from({ length: 4 }, () => line({ code: "dish_finished", by: "kitchen" })),
  ...Array.from({ length: 2 }, () => line({ code: "not_given", by: "customer", source: "none" })),
  ...Array.from({ length: 2 }, () => line({ code: "refused_at_door", by: "rider", source: "fixed" })),
  line({ code: "unknown", by: "admin", source: "none" }),
  line({ code: "kitchen_no_answer", by: "system", source: "fixed" }),
];

test("counts by side", () => {
  const s = stopSummaryOf(ten());
  assert.equal(s.stops, 10);
  assert.deepEqual(s.bySide, { kitchen: 5, customer: 2, riders: 0, unclear: 3 });
  assert.deepEqual(s.byCode, { dish_finished: 4, not_given: 2, refused_at_door: 2, unknown: 1, kitchen_no_answer: 1 });
});

test("known share: unknown, other and not_given are not known", () => {
  assert.equal(stopSummaryOf(ten()).knownShare, 0.7);
  assert.equal(stopSummaryOf([line({ code: "other" }), line()]).knownShare, 0.5);
  assert.equal(stopSummaryOf([line({ code: "other" }), line()]).otherShare, 0.5);
});

test("thalis and trips; a null loss counts as nothing", () => {
  const lines = [
    ...Array.from({ length: 2 }, () => line({ loss: { thali: "yes", trip: true } })),
    line({ loss: { thali: "yes", trip: false } }),
    ...Array.from({ length: 2 }, () => line({ loss: { thali: "maybe", trip: false } })),
    ...Array.from({ length: 5 }, () => line({ loss: { thali: "no", trip: false } })),
    line({ loss: null }),
  ];
  const s = stopSummaryOf(lines);
  assert.deepEqual([s.thalisLost, s.thalisMaybe, s.tripsLost], [3, 2, 2]);
});

test("no lines is no share", () => {
  assert.deepEqual(stopSummaryOf([]), {
    stops: 0, bySide: { kitchen: 0, customer: 0, riders: 0, unclear: 0 }, byCode: {}, knownShare: null,
    thalisLost: 0, thalisMaybe: 0, tripsLost: 0, firstRowShare: { customer: null, kitchen: null, admin: null, rider: null }, otherShare: null,
  });
});

test("the first-row share shows hurried taps", () => {
  const lines = [
    ...Array.from({ length: 4 }, () => line({ by: "customer", source: "picked", code: "ordered_by_mistake" })),
    ...Array.from({ length: 2 }, () => line({ by: "customer", source: "picked", code: "too_slow" })),
    line({ by: "customer", source: "none", code: "not_given" }),
    line({ by: "kitchen", source: "sorted", code: "dish_finished" }),
  ];
  const s = stopSummaryOf(lines);
  assert.equal(s.firstRowShare.customer, 0.67);
  assert.equal(s.firstRowShare.kitchen, null);
});
