// A2-S08: one stop line for each stopped order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stopLineOf, type StopFacts } from "./stopLine";
import { REASON_WORDS_PARAMS as P } from "./reasonWords.params";
import type { StopEvent } from "./stopStep";

const e = (event: string, hhmm: string, actor: string | null = null): StopEvent => ({ event, actor, at: `2026-12-10T${hhmm}:00.000Z` });
const facts = (o: Partial<StopFacts> = {}): StopFacts => ({
  orderId: "o1", kitchenId: "k1", placedAt: "2026-12-10T06:31:00.000Z", stoppedAt: "2026-12-10T06:34:00.000Z",
  cancelledBy: "kitchen", cancelActor: "kitchen", words: null,
  events: [e("order.placed", "06:31"), e("order.cancelled", "06:34", "kitchen")], ...o,
});
const road = [e("order.placed", "06:31"), e("order.accepted", "06:33"), e("order.ready", "06:50"), e("order.picked_up", "07:01"), e("order.cancelled", "07:20", "rider")];

test("a kitchen decline is sorted", () => {
  assert.deepEqual(stopLineOf(facts({ words: "Sorry, paneer khatam ho gaya hai" }), P), {
    orderId: "o1", kitchenId: "k1", by: "kitchen", step: "placed", minutes: 3, code: "dish_finished", source: "sorted",
    side: "kitchen", loss: { thali: "no", trip: false }, words: "Sorry, paneer khatam ho gaya hai", ruleVersion: "reason_words@1",
  });
});

test("a rider refusal is a fixed line", () => {
  const l = stopLineOf(facts({ cancelledBy: "rider", cancelActor: "rider", words: "refused_at_door", events: road, stoppedAt: "2026-12-10T07:20:00.000Z" }), P);
  assert.equal(l.code, "refused_at_door");
  assert.equal(l.source, "fixed");
  assert.equal(l.step, "out_for_delivery");
  assert.deepEqual(l.loss, { thali: "yes", trip: true });
});

test("a customer cancel with no words is not_given", () => {
  const l = stopLineOf(facts({ cancelledBy: "customer", cancelActor: "customer", words: null }), P);
  assert.equal(l.code, "not_given");
  assert.equal(l.source, "none");
  assert.equal(stopLineOf(facts({ cancelledBy: "customer", words: "   " }), P).code, "not_given");
});

test("a pick wins, an owner fix wins over a pick", () => {
  const rider = { cancelledBy: "rider", cancelActor: "rider", words: "refused_at_door", events: road };
  const picked = stopLineOf(facts({ ...rider, picked: { code: "not_at_home", by: "person" } }), P);
  assert.deepEqual([picked.code, picked.source, picked.side], ["not_at_home", "picked", "customer"]);
  const owner = stopLineOf(facts({ ...rider, picked: { code: "kitchen_problem", by: "owner" } }), P);
  assert.deepEqual([owner.code, owner.source], ["kitchen_problem", "owner"]);
});

test("words the rule cannot place stay on the line", () => {
  const l = stopLineOf(facts({ words: "ok ok ok ok ok ok ok ok" }), P);
  assert.deepEqual([l.code, l.source, l.words], ["unknown", "none", "ok ok ok ok ok ok ok ok"]);
});

test("no events give a null step and a null loss; minutes keep one decimal", () => {
  const l = stopLineOf(facts({ events: null, words: "Item sold out", stoppedAt: "2026-12-10T06:33:20.000Z" }), P);
  assert.equal(l.step, null);
  assert.equal(l.loss, null);
  assert.equal(l.code, "dish_finished");
  assert.equal(l.minutes, 2.3);
});

test("the auto-cancel is the system's, with its fixed code", () => {
  const l = stopLineOf(facts({ cancelledBy: "admin", cancelActor: "system", words: "The kitchen did not answer in 30 minutes." }), P);
  assert.deepEqual([l.by, l.code, l.source, l.side], ["system", "kitchen_no_answer", "fixed", "kitchen"]);
});
