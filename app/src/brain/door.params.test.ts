import { test } from "node:test";
import assert from "node:assert/strict";
import { DOOR_PARAMS } from "./door.params";

test("the shipped door numbers", () => {
  assert.deepEqual({ ...DOOR_PARAMS }, { version: "true_door@1", windowBeforeS: 45, windowAfterS: 5, wrongPinM: 50, samePlaceM: 20, minStops: 3, maxStops: 5, agreeM: 30 });
});

test("the version is in the agreed form and the numbers cannot be changed", () => {
  assert.match(DOOR_PARAMS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
  assert.equal(Object.isFrozen(DOOR_PARAMS), true);
});
