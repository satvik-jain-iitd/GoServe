import { test } from "node:test";
import assert from "node:assert/strict";
import { riderQuestion } from "./riderQuestion";
import { riderRule } from "./riderRule";
import { RIDER_RULE_PARAMS } from "./rider.params";
import { RIDER_ADVISER_PARAMS } from "./riderAdviser.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, free: boolean, metres: number, tripsToday: number): RiderEntry => ({ id, free, metres, tripsToday, pingAgeS: 10, rank: null });
const pic = (riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders,
});
// 8 riders, 6 free. Rule order: rider-f (0 trips), rider-c (1), rider-a (2), rider-b (3), rider-e (4), rider-h (5, dropped).
const eight = () => pic([
  r("rider-a", true, 100, 2), r("rider-b", true, 100, 3), r("rider-c", true, 100, 1), r("rider-d", false, 100, 0),
  r("rider-e", true, 100, 4), r("rider-f", true, 100, 0), r("rider-g", false, 100, 0), r("rider-h", true, 100, 5),
]);
const ask = (p: RiderPicture) => riderQuestion(p, RIDER_RULE_PARAMS, RIDER_ADVISER_PARAMS);

test("8 riders, 6 free: options A to E plus none", () => {
  const q = ask(eight());
  assert.deepEqual(Object.keys(q!.body.questions.rider.criteria), ["A", "B", "C", "D", "E", "none"]);
  assert.equal(q!.body.questions.rider.type, "choice");
  assert.equal(q!.body.questions.rider.instructions, RIDER_ADVISER_PARAMS.instructions);
  assert.equal(q!.body.state.riders.length, 5);
});

test("labels follow the list place, not the rule rank", () => {
  const p = eight();
  const q = ask(p)!;
  assert.deepEqual(q.labels, { A: "rider-a", B: "rider-b", C: "rider-c", D: "rider-e", E: "rider-f" });
  // the rule pick is rider-f, fifth in the list: E, not A
  assert.equal(q.labels.E, riderRule(p, RIDER_RULE_PARAMS).chose.riderId);
  const third = pic([r("x1", true, 100, 2), r("x2", true, 100, 2), r("x3", true, 100, 0)]);
  assert.equal(ask(third)!.labels.C, riderRule(third, RIDER_RULE_PARAMS).chose.riderId);
});

test("no real id or personal word in the text", () => {
  const text = JSON.stringify(ask(eight())!.body);
  for (const id of "abcdefgh") assert.equal(text.includes(`rider-${id}`), false);
  assert.doesNotMatch(text, /name|phone|lat|lng|address/i);
});

test("0 or 1 free rider gives null", () => {
  assert.equal(ask(pic([r("a", false, 1, 0)])), null);
  assert.equal(ask(pic([r("a", true, 1, 0), r("b", false, 1, 0)])), null);
  assert.equal(ask(pic([])), null);
});

test("same picture twice gives the same text", () => {
  assert.equal(JSON.stringify(ask(eight())), JSON.stringify(ask(eight())));
});
