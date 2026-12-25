import { test } from "node:test";
import assert from "node:assert/strict";
import { MENU_COMMENT_GOLDEN } from "./golden/menuComment.golden";
import { menuCommentRead, menuCommentScore } from "./menuComment";
import { MENU_PARAMS } from "./menu.params";

// A5-S01 food codes, copied here, plus "none".
const TAGS = ["missing_item", "wrong_item", "spilled", "cold", "taste", "small_portion", "other", "none"];
const MENU = ["Dal Tadka", "Jeera Rice", "Veg Thali", "Paneer Roll", "Raita", "Roti", "Aloo Paratha"];
const { cases } = MENU_COMMENT_GOLDEN;

test("40 cases, each whole: a comment, its dishes, a dish id from its own dishes or null, and a tag from the list", () => {
  assert.equal(cases.length, 40);
  for (const c of cases) {
    assert.ok(c.comment.trim().length > 0, c.id);
    assert.ok(c.dishes.length >= 1, c.id);
    assert.ok(c.wantDishId === null || c.dishes.some((d) => d.id === c.wantDishId), c.id);
    assert.ok(TAGS.includes(c.wantTag), c.id);
  }
});

test("at least 15 cases are in Hinglish", () => {
  assert.ok(cases.filter((c) => c.hinglish).length >= 15);
});

test("every case is made up and the ids are unique", () => {
  assert.ok(cases.every((c) => c.madeUp === true));
  assert.equal(new Set(cases.map((c) => c.id)).size, 40);
});

test("no person is in it: no run of 6 digits, no @, and dish names only from the sample menu", () => {
  for (const c of cases) {
    assert.doesNotMatch(c.comment, /\d{6,}|@/, c.id);
    assert.ok(c.dishes.every((d) => MENU.includes(d.name)), c.id);
  }
});

test("the keyword rule's tag score on the set is a number from 0 to 1, and it is printed", () => {
  const answers = Object.fromEntries(cases.map((c) => [c.id, menuCommentRead({ now: "2026-12-11T07:30:00.000Z", orderId: c.id, comment: c.comment, dishes: c.dishes }, MENU_PARAMS).chose]));
  const got = menuCommentScore(cases, answers, TAGS);
  assert.ok(got.tagScore >= 0 && got.tagScore <= 1);
  console.log(`menu_comment_golden@1 keyword rule: tagScore ${got.tagScore}, dishScore ${got.dishScore}, misses ${got.misses.join(" ")}`);
});
