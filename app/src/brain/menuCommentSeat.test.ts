import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser, type Adviser } from "./adviser";
import { menuCommentRead, type MenuCommentChose, type MenuCommentSeen } from "./menuComment";
import { menuCommentSeat } from "./menuCommentSeat";
import { MENU_PARAMS } from "./menu.params";

const P = { ...MENU_PARAMS, version: "menu_check@0" };
const TAGS = ["missing_item", "wrong_item", "spilled", "cold", "taste", "small_portion", "other", "none"];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const seen: MenuCommentSeen = { now: "2026-12-11T07:30:00.000Z", orderId: "o1", comment: "dal bahut thanda tha", dishes: [{ id: "d-dal", name: "Dal Tadka" }, { id: "d-rice", name: "Jeera Rice" }] };
const adv = (answer: MenuCommentChose, waitMs: number) =>
  fakeAdviser<MenuCommentChose>({ name: "menu-comment-local", version: "1", answer, waitMs, sleep }) as Adviser<MenuCommentSeen, MenuCommentChose>;

/** Runs the seat on fake time, moving the clock by tickMs. */
async function run(s: MenuCommentSeen, a: Adviser<MenuCommentSeen, MenuCommentChose>, tickMs: number) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const p = menuCommentSeat(s, a, { clock: () => Date.now(), sleep, tagList: TAGS }, P);
    await Promise.resolve();
    mock.timers.tick(tickMs);
    return await p;
  } finally {
    mock.timers.reset();
  }
}

test("the rule's answer is used and the model's answer is kept beside it", async () => {
  const got = await run(seen, adv({ dishId: "d-rice", tag: "cold" }, 900), 900);
  assert.deepEqual(got.used, menuCommentRead(seen, P).chose);
  assert.equal(got.ruleVersion, "menu_check@0");
  assert.deepEqual(got.shadow.chose, { dishId: "d-rice", tag: "cold", status: "ok" });
  assert.equal(got.shadow.ms, 900);
});

test("an adviser slower than 5000 ms is a timeout, and the rule's answer is used", async () => {
  const got = await run(seen, adv({ dishId: "d-rice", tag: "cold" }, 6000), 5000);
  assert.equal(got.shadow.chose.status, "timeout");
  assert.deepEqual(got.used, menuCommentRead(seen, P).chose);
});

test("a tag off the list, or a dish not on the order, is a bad reply", async () => {
  assert.equal((await run(seen, adv({ dishId: null, tag: "burnt" }, 10), 10)).shadow.chose.status, "bad_reply");
  assert.equal((await run(seen, adv({ dishId: "d-roti", tag: "cold" }, 10), 10)).shadow.chose.status, "bad_reply");
});

test("no digit reaches the adviser", async () => {
  let got = "";
  const spy: Adviser<MenuCommentSeen, MenuCommentChose> = { name: "spy", version: "1", advise: async (s) => { got = s.comment; return { dishId: null, tag: "cold" }; } };
  await run({ ...seen, comment: "call 9876543210, dal cold" }, spy, 0);
  assert.equal(got, "call , dal cold");
  assert.doesNotMatch(got, /[0-9]/);
});
