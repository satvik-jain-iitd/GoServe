import { test } from "node:test";
import assert from "node:assert/strict";
import { SERVER_PERSONAL_V1, keepCoverage } from "./keepCoverage";
import { KEEP_LIST_V1 } from "./keepList";
import type { KeepRule } from "./keepRule";

test("every server personal name is on our list", () => {
  assert.deepEqual(keepCoverage(KEEP_LIST_V1, SERVER_PERSONAL_V1).missing, []);
});

test("a made-up column is named", () => {
  assert.deepEqual(keepCoverage(KEEP_LIST_V1, [...SERVER_PERSONAL_V1, "orders.gate_code"]).missing, ["orders.gate_code"]);
});

test("a rule that claims the purge list is really there", () => {
  assert.deepEqual(keepCoverage(KEEP_LIST_V1, SERVER_PERSONAL_V1).notOnServer, []);
  const ghost: KeepRule = { ...KEEP_LIST_V1.rules[0]!, id: "K98", store: "ghost", columns: undefined, seenIn: "purge_list", personal: true };
  const list = { ...KEEP_LIST_V1, rules: [...KEEP_LIST_V1.rules, ghost] };
  assert.deepEqual(keepCoverage(list, SERVER_PERSONAL_V1).notOnServer, ["ghost"]);
  // a personal rule outside the purge list is not asked about
  assert.deepEqual(keepCoverage({ ...list, rules: [...KEEP_LIST_V1.rules, { ...ghost, seenIn: "outside_purge" }] }, SERVER_PERSONAL_V1).notOnServer, []);
});

test("every other personal rule says where it was seen", () => {
  for (const r of KEEP_LIST_V1.rules) {
    if (r.personal && r.seenIn !== "purge_list") assert.ok(["new_in_plan", "outside_purge"].includes(r.seenIn), r.id);
  }
});

test("the fixed list says where it came from", () => {
  assert.equal(SERVER_PERSONAL_V1.length, 19);
  assert.equal(SERVER_PERSONAL_V1.filter((n) => n.startsWith("orders.")).length, 8);
  assert.ok(SERVER_PERSONAL_V1.includes("orders.money_due_note"));
  assert.ok(SERVER_PERSONAL_V1.includes("auth.users"));
});
