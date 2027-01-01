import { test } from "node:test";
import assert from "node:assert/strict";
import { briefModelLines, type BriefModelView } from "./briefModels";
import type { Scorecard } from "./scorecard";

const card = (o: Partial<Scorecard>): Scorecard => ({
  kind: "ready_time", kitchenId: "k1", from: "2026-12-04", to: "2026-12-10", adviser: "fake@1",
  decisions: 10, answered: 8, judged: 7, adviserCloser: 4, ruleCloser: 2, tie: 1, waiting: 1, same: 0, differ: 0, days: 7, ...o,
});
const NO_MODEL = [{ text: "No model is watching yet. The rule makes every decision.", mark: "none" }];

test("a guess shows who was closer and why not ready", () => {
  const v: BriefModelView = { kind: "ready_time", kitchenId: "k1", card: card({}), gate: { pass: false, why: ["Only 7 judged decisions. It needs 200."] } };
  assert.deepEqual(briefModelLines([v]), [{ text: "Ready time: the model was closer on 4 of 7, the rule on 2. Not ready: Only 7 judged decisions. It needs 200.", mark: "none" }]);
});

test("two gate reasons are joined with one space", () => {
  const v: BriefModelView = { kind: "ready_time", kitchenId: "k1", card: card({}), gate: { pass: false, why: ["A.", "B."] } };
  assert.equal(briefModelLines([v])[0].text, "Ready time: the model was closer on 4 of 7, the rule on 2. Not ready: A. B.");
});

test("a choice says same and different only", () => {
  const c = card({ kind: "rider_choice", judged: 0, same: 6, differ: 2, adviserCloser: "not_known", ruleCloser: "not_known", tie: "not_known" });
  const v: BriefModelView = { kind: "rider_choice", kitchenId: "k1", card: c, gate: { pass: false, why: ["A choice cannot be judged in shadow."] } };
  assert.deepEqual(briefModelLines([v]), [{ text: "Rider choice: same as the rule 6 times, different 2 times. Who was right cannot be known in shadow.", mark: "none" }]);
});

test("a passed gate asks for the yes", () => {
  const v: BriefModelView = { kind: "ready_time", kitchenId: "k1", card: card({ judged: 250, adviserCloser: 150, ruleCloser: 60 }), gate: { pass: true, why: [] } };
  const [l] = briefModelLines([v]);
  assert.ok(l.text.endsWith("Ready for your yes."), l.text);
  assert.equal(l.text, "Ready time: the model was closer on 150 of 250, the rule on 60. Ready for your yes.");
  assert.equal(l.mark, "watch");
});

test("no seat is one plain line", () => {
  assert.deepEqual(briefModelLines([]), NO_MODEL);
  assert.deepEqual(briefModelLines(null), NO_MODEL);
});

test("no scorer is said plainly", () => {
  assert.deepEqual(briefModelLines([{ kind: "promise", kitchenId: "k1", card: null, gate: null }]),
    [{ text: "Promise: a model watches. No score is set for it yet.", mark: "none" }]);
});
