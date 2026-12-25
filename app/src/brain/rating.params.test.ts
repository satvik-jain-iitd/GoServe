import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { RATING_ASK_PARAMS, RATING_WEEK_PARAMS } from "./rating.params";

test("the ask numbers", () => {
  assert.deepEqual({ ...RATING_ASK_PARAMS }, { version: "rating_ask@1", askTagsAtOrBelow: 3, maxTags: 3 });
});

test("the week numbers", () => {
  assert.deepEqual({ ...RATING_WEEK_PARAMS }, { version: "rating_week@1", minRatedForShare: 10 });
});

test("both are versioned and frozen", () => {
  for (const p of [RATING_ASK_PARAMS, RATING_WEEK_PARAMS]) {
    assert.match(p.version, PARAMS_VERSION);
    assert.ok(Object.isFrozen(p));
  }
});
