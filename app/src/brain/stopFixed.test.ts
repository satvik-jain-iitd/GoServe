// A2-S06: the server's fixed lines become codes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STOP_FIXED_LINES, fixedStopCode } from "./stopFixed";
import { isStopCode } from "./stopReason";

test("the rider code is itself (web 0024_pilot_numbers.sql:82)", () => {
  assert.equal(fixedStopCode("refused_at_door"), "refused_at_door");
});

test("the auto-cancel line is kitchen_no_answer (web order_watch.sql:80)", () => {
  assert.equal(fixedStopCode("The kitchen did not answer in 30 minutes."), "kitchen_no_answer");
  assert.equal(fixedStopCode("  The kitchen did not answer in 30 minutes. "), "kitchen_no_answer");
});

test("the old customer words are not_given (web cancel_customer_first.sql:23)", () => {
  assert.equal(fixedStopCode("cancelled by customer"), "not_given");
});

test("typed words are not a fixed line", () => {
  assert.equal(fixedStopCode("Paneer khatam ho gaya"), null);
  assert.equal(fixedStopCode(null), null);
  assert.equal(fixedStopCode(""), null);
  assert.equal(fixedStopCode("REFUSED_AT_DOOR"), null);
});

test("the simulator lines (web 0036_sim_orders.sql:79)", () => {
  assert.equal(fixedStopCode("Item sold out"), "dish_finished");
  assert.equal(fixedStopCode("Kitchen busy"), "too_busy");
  for (const c of Object.values(STOP_FIXED_LINES)) assert.equal(isStopCode(c), true, c);
});
