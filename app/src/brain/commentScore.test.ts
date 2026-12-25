// A5-S08: each tag guess is right, part right, unknown or wrong. Any extra tag is wrong, so a model that guesses too much is caught.
import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreTagGuess, sumTagScores, type TagScore } from "./commentScore";

const food = (...t: string[]) => ({ foodTags: t, riderTags: [] as string[] });

test("the same tags are right", () => {
  assert.equal(scoreTagGuess(food("cold"), food("cold")), "right");
  assert.equal(scoreTagGuess(food(), food()), "right");
  assert.equal(scoreTagGuess(food("cold", "taste"), food("taste", "cold")), "right");
});

test("some of the tags is part right", () => {
  assert.equal(scoreTagGuess(food("cold", "taste"), food("cold")), "part_right");
});

test("no guess is unknown, an extra is wrong", () => {
  assert.equal(scoreTagGuess(food("cold"), food()), "unknown");
  assert.equal(scoreTagGuess(food("cold"), food("missing_item")), "wrong");
  assert.equal(scoreTagGuess(food("cold"), { foodTags: ["cold"], riderTags: ["late"] }), "wrong");
  assert.equal(scoreTagGuess(food(), food("cold")), "wrong");
  assert.equal(scoreTagGuess(food("other"), { foodTags: [], riderTags: ["other"] }), "wrong");   // the same code on the other row is not the same tag
});

test("the shares", () => {
  const s: TagScore[] = [...Array(30).fill("right"), ...Array(4).fill("part_right"), ...Array(4).fill("unknown"), ...Array(2).fill("wrong")];
  assert.deepEqual(sumTagScores(s), { n: 40, right: 30, partRight: 4, unknown: 4, wrong: 2, rightShare: 0.75, wrongShare: 0.05 });
  assert.deepEqual(sumTagScores(["right", "wrong", "wrong"]), { n: 3, right: 1, partRight: 0, unknown: 0, wrong: 2, rightShare: 0.33, wrongShare: 0.67 });
  assert.equal(sumTagScores([]), null);
});
