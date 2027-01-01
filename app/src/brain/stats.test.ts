import { test } from "node:test";
import assert from "node:assert/strict";
import { mean, median, percentile } from "./stats";

test("the median of an odd and an even list", () => {
  assert.equal(median([10, 30, 14]), 14);
  assert.equal(median([10, 30, 14, 20]), 17);
});

test("the mean", () => {
  assert.equal(mean([2, 4, 9]), 5);
});

test("the percentile is straight-line between neighbours (web percentile_cont)", () => {
  const xs = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.ok(Math.abs((percentile(xs, 95) ?? 0) - 95.05) < 1e-9);
  assert.equal(percentile([5], 95), 5);
  assert.equal(percentile([7, 3, 9], 0), 3);
  assert.equal(percentile([7, 3, 9], 100), 9);
});

test("an empty list gives null, never 0", () => {
  assert.equal(median([]), null);
  assert.equal(mean([]), null);
  assert.equal(percentile([], 50), null);
});

test("the caller's list keeps its order", () => {
  const xs = [3, 1, 2];
  median(xs); mean(xs); percentile(xs, 50);
  assert.deepEqual(xs, [3, 1, 2]);
});
