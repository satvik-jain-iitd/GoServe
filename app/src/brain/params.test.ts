// F2-S02: the rule version name, "<rule>@<settings version>".
import { test } from "node:test";
import assert from "node:assert/strict";
import { paramsVersion, versionParts, PARAMS_VERSION } from "./params";

test("the name is the rule, an at sign and the settings version", () => {
  assert.deepEqual(paramsVersion("rider_fewest_trips", 3), { version: "rider_fewest_trips@3" });
  assert.match("rider_fewest_trips@3", PARAMS_VERSION);
});

test("a name reads back into its rule and its number", () => {
  assert.deepEqual(versionParts("promise_fixed@2"), { rule: "promise_fixed", n: 2 });
  assert.deepEqual(versionParts("ready_time_median@0"), { rule: "ready_time_median", n: 0 });
});

test("a missing or odd settings version is refused and never becomes 1", () => {
  for (const n of [0, -1, 1.5, undefined, null, "3"]) {
    assert.deepEqual(paramsVersion("rider_fewest_trips", n), { refused: "params_version_missing" }, String(n));
  }
});

test("an old line's version reads back as unknown", () => {
  assert.deepEqual(versionParts("rider_rules_v2@unknown"), { rule: "rider_rules_v2", n: "unknown" });
});

test("a bad rule name is refused", () => {
  assert.deepEqual(paramsVersion("rider rule", 3), { refused: "bad_rule_name" });
  assert.deepEqual(paramsVersion("a@b", 3), { refused: "bad_rule_name" });
  assert.equal(versionParts("v1"), null);
  assert.equal(versionParts(""), null);
  assert.equal(versionParts("a@b@1"), null);
});
