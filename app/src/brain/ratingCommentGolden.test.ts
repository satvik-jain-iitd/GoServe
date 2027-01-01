// A5-S07: golden set v0 for the comment sorter. The rows are judged here; the rule and any model are judged against the rows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_COMMENT_GOLDEN as G } from "./golden/ratingComment.golden";
import { RATING_TAGS, isRatingTag } from "./ratingTags";

test("40 rows, each made up", () => {
  assert.equal(G.length, 40);
  for (const r of G) assert.equal(r.source, "made-up");
});

test("the mix: Hindi rows, no-tag rows, every tag twice", () => {
  assert.ok(G.filter((r) => r.script === "hi-Latn" || r.script === "hi-Deva").length >= 8);
  assert.ok(G.filter((r) => r.foodTags.length === 0 && r.riderTags.length === 0).length >= 5);
  for (const field of ["food", "rider"] as const)
    for (const t of RATING_TAGS[field]) {
      if (t.code === "other") continue;
      const n = G.filter((r) => (field === "food" ? r.foodTags : r.riderTags).includes(t.code)).length;
      assert.ok(n >= 2, `${field}:${t.code} is in ${n} rows`);
    }
});

test("tags sit on their own row", () => {
  for (const r of G) {
    for (const t of r.foodTags) assert.ok(isRatingTag("food", t), `${r.comment}: food ${t}`);
    for (const t of r.riderTags) assert.ok(isRatingTag("rider", t), `${r.comment}: rider ${t}`);
  }
});

test("no personal text", () => {
  for (const r of G) {
    assert.doesNotMatch(r.comment, /\d{6,}/);
    assert.doesNotMatch(r.comment, /@/);
    assert.doesNotMatch(r.comment, /\b\d+\s*(road|rd|street|nagar|sector|lane)\b/i);
  }
});
