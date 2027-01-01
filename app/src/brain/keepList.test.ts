import { test } from "node:test";
import assert from "node:assert/strict";
import { KEEP_LIST_V1, keepRuleOf } from "./keepList";
import { keepListProblems } from "./keepRule";
import { purposeOf } from "./purposes";

test("rider_pings keeps 30 days and is today's rule", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "rider_pings");
  assert.equal(r?.id, "K03");
  assert.equal(r?.keepDays, 30);
  assert.equal(r?.status, "today");
});

test("otp_codes keeps 1 day", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "otp_codes");
  assert.equal(r?.keepDays, 1);
  assert.equal(r?.status, "today");
});

test("a column finds its table's rule", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "orders.customer_phone");
  assert.equal(r?.id, "K01");
  assert.equal(r?.onAccountDelete, "delete");
  assert.equal(r?.status, "today");
  assert.equal(keepRuleOf(KEEP_LIST_V1, "orders.total_paise"), null);
  assert.equal(keepRuleOf(KEEP_LIST_V1, "nope"), null);
  assert.equal(keepRuleOf(KEEP_LIST_V1, "auth.users")?.id, "K18");
  assert.equal(keepRuleOf(KEEP_LIST_V1, "riders.phone")?.id, "K17");
});

test("the list is clean", () => {
  assert.deepEqual(keepListProblems(KEEP_LIST_V1), []);
  for (const r of KEEP_LIST_V1.rules) assert.notEqual(purposeOf(r.purpose), null, r.id);
  assert.equal(KEEP_LIST_V1.version, "keep_list@1.0.0");
  assert.ok(Object.isFrozen(KEEP_LIST_V1) && Object.isFrozen(KEEP_LIST_V1.rules));
});

test("nothing is checked yet", () => {
  for (const r of KEEP_LIST_V1.rules) assert.equal(r.lawyer, "open", r.id);
});

test("decision_lines is like decision_log", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "decision_lines");
  assert.equal(r?.purpose, "P4");
  assert.equal(r?.status, "proposed");
  assert.equal(r?.onAccountDelete, keepRuleOf(KEEP_LIST_V1, "decision_log")?.onAccountDelete);
  assert.equal(r?.onAccountDelete, "delete");
  assert.equal(r?.owner, "F2");
  assert.equal(r?.seenIn, "new_in_plan");
});

test("the F1 stores are proposed for learning", () => {
  for (const s of ["state_changes", "shown_times"]) {
    const r = keepRuleOf(KEEP_LIST_V1, s);
    assert.equal(r?.purpose, "P4", s);
    assert.equal(r?.status, "proposed", s);
  }
});

test("a ride summary is not personal and waits for the lawyer", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "ride_summaries");
  assert.equal(r?.personal, false);
  assert.equal(r?.status, "proposed");
  assert.equal(r?.lawyer, "open");
});

test("health findings keep 90 days", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "data_health_findings");
  assert.equal(r?.keepDays, 90);
  assert.equal(r?.status, "proposed");
});

test("consent lines are on the list", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "consent_lines");
  assert.equal(r?.whose, "any");
  assert.equal(r?.purpose, "P1");
  assert.equal(r?.keepDays, "until_account_delete");
  assert.equal(r?.onAccountDelete, "delete");
  assert.equal(r?.status, "proposed");
  assert.equal(r?.lawyer, "open");
});

test("the list is still clean, with K01 to K29", () => {
  assert.deepEqual(keepListProblems(KEEP_LIST_V1), []);
  assert.equal(KEEP_LIST_V1.rules.length, 29);
  assert.equal(KEEP_LIST_V1.rules.at(-1)?.id, "K29");
});

test("packed-bag photos are kept 30 days (owner, 11 Dec 2026)", () => {
  const r = keepRuleOf(KEEP_LIST_V1, "order_photos");
  assert.equal(r?.keepDays, 30);
  assert.equal(r?.onAccountDelete, "delete");
  assert.equal(r?.status, "proposed");
});

test("rating tags are kept like stars (owner, 11 Dec 2026)", () => {
  const tags = keepRuleOf(KEEP_LIST_V1, "order_rating_tags");
  const stars = keepRuleOf(KEEP_LIST_V1, "order_ratings");
  assert.equal(tags?.keepDays, stars?.keepDays);
  assert.equal(tags?.onAccountDelete, "delete");
});
