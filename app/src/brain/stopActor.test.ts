// A2-S05: who stopped the order, a person or the system.
import { test } from "node:test";
import assert from "node:assert/strict";
import { whoStopped } from "./stopActor";

test("the 30-minute auto-cancel is the system (web order_watch.sql:80)", () => {
  assert.equal(whoStopped("admin", "system"), "system");
});

test("a person admin stays admin", () => {
  assert.equal(whoStopped("admin", "admin"), "admin");
});

test("rider, kitchen and customer are kept", () => {
  assert.equal(whoStopped("rider", "rider"), "rider");
  assert.equal(whoStopped("kitchen", "kitchen"), "kitchen");
  assert.equal(whoStopped("customer", null), "customer");
});

test("nothing known is null; an old row with no cancelled_by takes the event's actor", () => {
  assert.equal(whoStopped(null, null), null);
  assert.equal(whoStopped("", null), null);
  assert.equal(whoStopped(null, "rider"), "rider");
  assert.equal(whoStopped("robot", null), null);
});
