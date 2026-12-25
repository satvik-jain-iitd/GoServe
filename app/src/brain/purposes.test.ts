import { test } from "node:test";
import assert from "node:assert/strict";
import { PURPOSES_V1, purposeOf } from "./purposes";

test("the list has six purposes in order", () => {
  assert.deepEqual(PURPOSES_V1.list.map((p) => p.id), ["P1", "P2", "P3", "P4", "P5", "P6"]);
});

test("the names are the plain words", () => {
  assert.deepEqual(PURPOSES_V1.list.map((p) => p.name), [
    "Run your order",
    "Deliver your order",
    "The rider's live place while online",
    "Learn from past orders, with no name in them",
    "Alerts on your phone",
    "Feedback and stars",
  ]);
});

test("P1, P2 and P3 are needed; P4, P5 and P6 are not", () => {
  assert.equal(purposeOf("P1")?.needed, true);
  assert.equal(purposeOf("P5")?.needed, false);
  assert.deepEqual(PURPOSES_V1.list.map((p) => p.needed), [true, true, true, false, false, false]);
});

test("an unknown id gives null", () => {
  assert.equal(purposeOf("P9"), null);
  assert.equal(purposeOf(""), null);
});

test("the version is purposes@1.0.0", () => {
  assert.equal(PURPOSES_V1.version, "purposes@1.0.0");
  assert.ok(Object.isFrozen(PURPOSES_V1) && Object.isFrozen(PURPOSES_V1.list));
});
