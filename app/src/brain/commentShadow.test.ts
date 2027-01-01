import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser, type Adviser } from "./adviser";
import { COMMENT_WORDS_PARAMS } from "./commentWords.params";
import type { CommentSeen } from "./commentSort";
import { sortCommentShadow, type CommentAdvice } from "./commentShadow";
import { SHADOW_PARAMS } from "./seat.params";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const never = () => new Promise<void>(() => {});
const fake = (answer: CommentAdvice | null, more: { waitMs?: number } = {}) =>
  fakeAdviser<CommentAdvice>({ name: "fake", version: "1", answer, sleep, ...more }) as Adviser<CommentSeen, CommentAdvice>;
const o = (adviser: Adviser<CommentSeen, CommentAdvice>, maxMs = 800) =>
  ({ adviser, maxMs, minConfidence: SHADOW_PARAMS.minConfidence, clock: () => 0, sleep: never });

test("the rule decides, the adviser watches", async () => {
  const r = await sortCommentShadow({ comment: "too salty" }, COMMENT_WORDS_PARAMS, o(fake({ foodTags: ["taste"], riderTags: [] })));
  assert.deepEqual(r.chose, { foodTags: ["taste"], riderTags: [], status: "sorted" });
  assert.equal(r.ruleVersion, "comment_words@1");
  assert.deepEqual(r.shadow?.chose, { foodTags: ["taste"], riderTags: [], status: "ok" });
});

test("a slow adviser times out", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const p = sortCommentShadow({ comment: "too salty" }, COMMENT_WORDS_PARAMS,
      { adviser: fake({ foodTags: ["cold"], riderTags: [] }, { waitMs: 2000 }), maxMs: 800, minConfidence: SHADOW_PARAMS.minConfidence, clock: () => Date.now(), sleep });
    await Promise.resolve();
    mock.timers.tick(800);
    const r = await p;
    assert.deepEqual(r.chose.foodTags, ["taste"]);
    assert.deepEqual(r.shadow?.chose, { status: "timeout" });
  } finally {
    mock.timers.reset();
  }
});

test("no phone number leaves", async () => {
  let got: CommentSeen | null = null;
  const keeper: Adviser<CommentSeen, CommentAdvice> = { name: "keep", version: "1", advise: async (s) => { got = s; return { foodTags: [], riderTags: [] }; } };
  const r = await sortCommentShadow({ comment: "call me on 9000000000, roti missing" }, COMMENT_WORDS_PARAMS, o(keeper));
  assert.deepEqual(got, { comment: "call me on, roti missing" });
  assert.doesNotMatch((got as unknown as CommentSeen).comment, /\d/);
  assert.deepEqual(r.chose.foodTags, ["missing_item"]);
});

test("a tag off the list is bad_reply", async () => {
  const r = await sortCommentShadow({ comment: "too salty" }, COMMENT_WORDS_PARAMS, o(fake({ foodTags: ["burnt"], riderTags: [] })));
  assert.deepEqual(r.shadow?.chose, { status: "bad_reply" });
  const rider = await sortCommentShadow({ comment: "too salty" }, COMMENT_WORDS_PARAMS, o(fake({ foodTags: [], riderTags: ["taste"] })));
  assert.deepEqual(rider.shadow?.chose, { status: "bad_reply" });
});

test("no adviser, no shadow", async () => {
  const r = await sortCommentShadow({ comment: "ok" }, COMMENT_WORDS_PARAMS);
  assert.equal("shadow" in r, false);
});
