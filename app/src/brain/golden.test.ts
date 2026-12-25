import { test } from "node:test";
import assert from "node:assert/strict";
import { goldenRun, type GoldenSet } from "./golden";
import type { Adviser } from "./adviser";

type S = { n: number };
type C = { pick: string };
const set: GoldenSet<S, C> = {
  kind: "rider_choice",
  version: "test_golden@1",
  cases: Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, seen: { n: i }, want: { pick: `r${i}` }, madeUp: true })),
};
const same = (a: C, b: C) => a.pick === b.pick;
/** Right on the first `right` cases; a wrong pick after that. `none` ids answer null, `boom` ids throw. */
const ruleRight = (right: number) => (s: S): C => ({ pick: s.n < right ? `r${s.n}` : "x" });
const adviser = (right: number, none: string[] = [], boom: string[] = []): Adviser<S, C> => ({
  name: "fake", version: "1",
  async advise(s) {
    const id = `c${s.n}`;
    if (boom.includes(id)) throw new Error("boom");
    if (none.includes(id)) return null;
    return { pick: s.n < right ? `r${s.n}` : "x" };
  },
});

test("the adviser score is its share of right answers", async () => {
  const r = await goldenRun(set, ruleRight(7), adviser(9), same, { min_quality_score: 0.8 });
  assert.equal(r.adviserScore, 0.9);
  assert.equal(r.cases, 10);
  assert.equal(r.pass, true);
  assert.equal(r.why, "");
});

test("the rule is scored on the same set and the gap is shown", async () => {
  const r = await goldenRun(set, ruleRight(7), adviser(9), same, { min_quality_score: 0.8 });
  assert.equal(r.ruleScore, 0.7);
  assert.equal(r.ahead, 0.2);
});

test("a score under the floor fails and says by how much", async () => {
  const r = await goldenRun(set, ruleRight(7), adviser(9), same, { min_quality_score: 0.95 });
  assert.equal(r.pass, false);
  assert.equal(r.why, "fail: 0.90 is under 0.95");
});

test("no answer counts as wrong", async () => {
  const r = await goldenRun(set, ruleRight(7), adviser(10, ["c0", "c1"]), same, { min_quality_score: 0.5 });
  assert.equal(r.noAnswer, 2);
  assert.equal(r.adviserScore, 0.8);
  const t = await goldenRun(set, ruleRight(7), adviser(10, ["c0"], ["c1"]), same, { min_quality_score: 0.5 });
  assert.equal(t.noAnswer, 2);
  assert.equal(t.adviserScore, 0.8);
});

test("an empty set is refused", async () => {
  await assert.rejects(goldenRun({ ...set, cases: [] }, ruleRight(7), adviser(9), same, { min_quality_score: 0.8 }), /empty golden set/);
});

test("a pass needs to beat the rule too", async () => {
  const r = await goldenRun(set, ruleRight(8), adviser(8), same, { min_quality_score: 0.8 });
  assert.equal(r.pass, false);
  assert.equal(r.why, "fail: not ahead of the rule");
});
