// A2-S11: the scorer for a reason sorter: right, unknown, wrong.
import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreReasonSorter } from "./reasonScore";
import type { ReasonGoldenRow } from "./golden/stopReason.golden";

const row = (o: Partial<ReasonGoldenRow> = {}): ReasonGoldenRow => ({ words: "paneer khatam", actor: "kitchen", code: "dish_finished", script: "en", hard: false, madeUp: true, ...o });
const ten = () => Array.from({ length: 10 }, (_, i) => row({ words: `w${i}` }));
const byIndex = (answers: (string | null)[]) => (r: ReasonGoldenRow) => answers[Number(r.words.slice(1))] as never;

test("right, unknown and wrong shares", async () => {
  const sort = byIndex(["dish_finished", "dish_finished", "dish_finished", "dish_finished", "dish_finished", "dish_finished", "dish_finished", "unknown", "unknown", "closing"]);
  const s = await scoreReasonSorter(ten(), sort);
  assert.deepEqual(s?.all, { n: 10, right: 0.7, unknown: 0.2, wrong: 0.1 });
});

test("each script and the hard rows get their own share", async () => {
  const rows = [
    row({ script: "hi-Latn" }), row({ script: "hi-Latn" }), row({ script: "hi-Latn" }), row({ script: "hi-Latn", words: "x" }),
    row({ hard: true, words: "x" }), row({ hard: true }),
  ];
  const s = await scoreReasonSorter(rows, (r) => (r.words === "x" ? "closing" : r.code));
  assert.equal(s?.byScript["hi-Latn"]?.right, 0.75);
  assert.equal(s?.byScript["hi-Deva"], null);
  assert.deepEqual(s?.hard, { n: 2, right: 0.5, unknown: 0, wrong: 0.5 });
  assert.deepEqual(s?.notHard, { n: 4, right: 0.75, unknown: 0, wrong: 0.25 });
});

test("a throw or a null is unknown, the run goes on", async () => {
  const s = await scoreReasonSorter(ten(), async (r) => {
    if (r.words === "w3") throw new Error("model down");
    return r.words === "w4" ? null : r.code;
  });
  assert.deepEqual(s?.all, { n: 10, right: 0.8, unknown: 0.2, wrong: 0 });
});

test("no rows, no score", async () => {
  assert.equal(await scoreReasonSorter([], () => "unknown"), null);
});

test("a right unknown is right; a code on a junk row is wrong", async () => {
  const s = await scoreReasonSorter([row({ code: "unknown", words: "ok ok" }), row({ code: "unknown", words: "hmm" })], (r) => (r.words === "hmm" ? "closing" : "unknown"));
  assert.deepEqual(s?.all, { n: 2, right: 0.5, unknown: 0, wrong: 0.5 });
});
