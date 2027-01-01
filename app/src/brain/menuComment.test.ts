import { test } from "node:test";
import assert from "node:assert/strict";
import { menuCommentClean, menuCommentRead, menuCommentScore, type MenuCommentCase, type MenuCommentSeen } from "./menuComment";
import { MENU_PARAMS } from "./menu.params";

const P = { ...MENU_PARAMS, version: "menu_check@0" };
const DAL = { id: "d-dal", name: "Dal Tadka" }, RICE = { id: "d-rice", name: "Jeera Rice" };
const seen = (o: Partial<MenuCommentSeen> = {}): MenuCommentSeen => ({ now: "2026-12-11T07:30:00.000Z", orderId: "o1", comment: "", dishes: [DAL, RICE], ...o });

test("a dish word and a cold word name the dish and the tag", () => {
  assert.deepEqual(menuCommentRead(seen({ comment: "dal bahut thanda tha" }), P).chose, { dishId: "d-dal", tag: "cold" });
});

test("a dish not on the order is null, and salty is taste (tags-v1 has no too_salty)", () => {
  assert.deepEqual(menuCommentRead(seen({ comment: "roti was too salty" }), P).chose, { dishId: null, tag: "taste" });
});

test("no problem is none", () => {
  assert.deepEqual(menuCommentRead(seen({ comment: "all good, thanks" }), P).chose, { dishId: null, tag: "none" });
});

test("digits never pass: the answer holds no digit and the cleaned text has none", () => {
  const chose = menuCommentRead(seen({ comment: "call 9876543210 dal cold" }), P).chose;
  assert.doesNotMatch(JSON.stringify(chose), /[0-9]/);
  assert.equal(menuCommentClean("call 9876543210"), "call ");
});

test("a comment that names two dishes equally gives a null dish, never a guess", () => {
  const got = menuCommentRead(seen({ comment: "paneer and dal both cold", dishes: [{ id: "d-paneer", name: "Paneer Roll" }, DAL] }), P).chose;
  assert.equal(got.dishId, null);
});

test("the answer names its rule", () => {
  assert.equal(menuCommentRead(seen({ comment: "dal cold" }), P).ruleVersion, "menu_check@0");
});

const TAGS = ["missing_item", "wrong_item", "spilled", "cold", "taste", "small_portion", "other", "none"];
const kase = (id: string, wantTag = "cold", wantDishId: string | null = null): MenuCommentCase => ({ id, comment: "", dishes: [], wantDishId, wantTag, hinglish: false, madeUp: true });

test("30 right tags of 40 is 0.75, and the 10 misses are listed by case id in case order", () => {
  const cases = Array.from({ length: 40 }, (_, i) => kase(`c${i}`));
  const answers = Object.fromEntries(cases.map((c, i) => [c.id, { dishId: null, tag: i < 30 ? "cold" : "taste" }]));
  const got = menuCommentScore(cases, answers, TAGS);
  assert.equal(got.tagScore, 0.75);
  assert.deepEqual(got.misses, cases.slice(30).map((c) => c.id));
});

test("a tag that is not on the tag list is wrong, even when it equals the wanted tag", () => {
  assert.deepEqual(menuCommentScore([kase("a", "burnt")], { a: { dishId: null, tag: "burnt" } }, TAGS).misses, ["a"]);
  assert.deepEqual(menuCommentScore([kase("a", "other")], { a: { dishId: null, tag: "burnt" } }, TAGS).misses, ["a"]);
});

test("no answer is wrong for the tag and for the dish", () => {
  const got = menuCommentScore([kase("a", "none", null)], { a: null }, TAGS);
  assert.deepEqual(got, { tagScore: 0, dishScore: 0, misses: ["a"] });
});

test("the dish is scored beside the tag: 3 right dish ids of 4 is 0.75 (null equals null)", () => {
  const cases = [kase("a", "cold", "d1"), kase("b", "cold", null), kase("c", "cold", "d2"), kase("d", "cold", "d3")];
  const answers = { a: { dishId: "d1", tag: "cold" }, b: { dishId: null, tag: "cold" }, c: { dishId: "d2", tag: "cold" }, d: { dishId: null, tag: "cold" } };
  assert.equal(menuCommentScore(cases, answers, TAGS).dishScore, 0.75);
});
