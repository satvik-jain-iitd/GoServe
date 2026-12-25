import { test } from "node:test";
import assert from "node:assert/strict";
import { noticeItems } from "./notice";
import { KEEP_LIST_V1 } from "./keepList";
import { PURPOSES_V1 } from "./purposes";

test("the rider is told about the place", () => {
  const p3 = noticeItems(KEEP_LIST_V1, "rider").items.filter((i) => i.what.match(/every 10 seconds/));
  assert.equal(p3.length, 1);
  assert.equal(p3[0]!.purpose, "P3");
  assert.equal(p3[0]!.howLong, "30 days");
});

test("a customer is not told about a rider's place", () => {
  const items = noticeItems(KEEP_LIST_V1, "customer").items;
  assert.ok(items.length > 0);
  assert.ok(items.every((i) => i.purpose !== "P3"));
});

test("each customer item has three plain parts", () => {
  const names = PURPOSES_V1.list.map((p) => p.name);
  for (const i of noticeItems(KEEP_LIST_V1, "customer").items) {
    assert.ok(i.what.trim().length > 0);
    assert.ok(names.includes(i.why), i.why);
    assert.ok(["1 day", "30 days", "Until you delete your account"].includes(i.howLong), i.howLong);
  }
  assert.equal(noticeItems(KEEP_LIST_V1, "customer").items[0]!.why, "Run your order");
});

test("a rule with no notice text or not personal is left out", () => {
  const base = KEEP_LIST_V1.rules[0]!;
  const list = { version: "keep_list@1.0.0", rules: [
    { ...base, notice: undefined },
    { ...base, personal: false },
    { ...base, keepDays: 1, notice: "A code." },
  ] };
  assert.deepEqual(noticeItems(list, "customer").items, [{ what: "A code.", why: "Run your order", howLong: "1 day", purpose: "P1" }]);
});

test("the notice version follows the list", () => {
  assert.equal(noticeItems(KEEP_LIST_V1, "customer").version, "notice@1.0.0");
  assert.equal(noticeItems({ ...KEEP_LIST_V1, version: "keep_list@1.1.0" }, "rider").version, "notice@1.1.0");
});

// RN-1: K17 (the rider's name, phone and latest place) was tagged P3, so its line repeated item 1's "live place" purpose.
test("RN-1: the rider notice's second item does not repeat the first item's purpose", () => {
  const items = noticeItems(KEEP_LIST_V1, "rider").items;
  assert.equal(items.length, 2);
  assert.notEqual(items[1].why, items[0].why);
  assert.equal(items[1].what, "Your name and phone, and your latest place.", "the notice words stay");
});
