// A2-S01: one list of stop reasons for all four apps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STOP_REASONS, isStopCode, stopCodeFits, stopReasonsFor, stopSideOf, type StopActor } from "./stopReason";

const codes = (a: StopActor) => stopReasonsFor(a).map((r) => r.code);

test("the customer has four rows, Other last", () => {
  assert.deepEqual(stopReasonsFor("customer"), [
    { code: "ordered_by_mistake", label: "Ordered by mistake" },
    { code: "too_slow", label: "It is taking too long" },
    { code: "changed_mind", label: "Changed my mind" },
    { code: "other", label: "Other" },
  ]);
});

test("the kitchen and the admin have five rows each", () => {
  assert.deepEqual(stopReasonsFor("kitchen"), [
    { code: "dish_finished", label: "A dish is finished" },
    { code: "too_busy", label: "Too many orders now" },
    { code: "closing", label: "Closed or closing" },
    { code: "kitchen_problem", label: "Gas, power or staff problem" },
    { code: "other", label: "Other" },
  ]);
  assert.deepEqual(stopReasonsFor("admin"), [
    { code: "customer_asked", label: "The customer asked" },
    { code: "kitchen_cannot_cook", label: "The kitchen cannot make it" },
    { code: "no_rider", label: "No rider to take it" },
    { code: "not_a_real_order", label: "Test or fake order" },
    { code: "other", label: "Other" },
  ]);
});

test("the rider has four rows and no list holds the three hidden codes", () => {
  assert.deepEqual(stopReasonsFor("rider"), [
    { code: "refused_at_door", label: "Customer refused the order" },
    { code: "not_at_home", label: "Nobody came to the door" },
    { code: "address_not_found", label: "Could not find the address" },
    { code: "other", label: "Other" },
  ]);
  for (const a of ["customer", "kitchen", "admin", "rider", "system"] as const) {
    for (const hidden of ["kitchen_no_answer", "unknown", "not_given"]) assert.equal(codes(a).includes(hidden as never), false, `${a} ${hidden}`);
  }
  assert.deepEqual(stopReasonsFor("system"), []);
});

test("each code names its side", () => {
  assert.equal(stopSideOf("dish_finished"), "kitchen");
  assert.equal(stopSideOf("not_at_home"), "customer");
  assert.equal(stopSideOf("refused_at_door"), "customer");
  assert.equal(stopSideOf("no_rider"), "riders");
  assert.equal(stopSideOf("kitchen_no_answer"), "kitchen");
  for (const c of ["other", "unknown", "not_given", "too_slow", "not_a_real_order", "address_not_found"] as const) assert.equal(stopSideOf(c), "unclear", c);
});

test("a code fits only its own actor", () => {
  assert.equal(stopCodeFits("dish_finished", "customer"), false);
  assert.equal(stopCodeFits("dish_finished", "kitchen"), true);
  for (const a of ["customer", "kitchen", "admin", "rider"] as const) assert.equal(stopCodeFits("other", a), true, a);
  assert.equal(stopCodeFits("bad_mood", "kitchen"), false);
  assert.equal(stopCodeFits("other", "system"), false);
  assert.equal(stopCodeFits("dish_finished", "system"), false);
});

test("there are 14 codes a person can pick, not counting other", () => {
  const picked = new Set((["customer", "kitchen", "admin", "rider"] as const).flatMap(codes).filter((c) => c !== "other"));
  assert.equal(picked.size, 14);
  assert.equal(isStopCode("dish_finished"), true);
  assert.equal(isStopCode("unknown"), true);
  assert.equal(isStopCode("bad_mood"), false);
  assert.equal(isStopCode(7), false);
  assert.equal(STOP_REASONS.length, 18);
});
