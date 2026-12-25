import { test } from "node:test";
import assert from "node:assert/strict";
import { keepExpired } from "./keepExpired";

const NOW = "2026-12-11T10:00:00Z";

test("31 days is past a 30-day keep", () => {
  assert.equal(keepExpired({ keepDays: 30 }, "2026-11-10T10:00:00Z", NOW), true);
});

test("29 days is not", () => {
  assert.equal(keepExpired({ keepDays: 30 }, "2026-11-12T10:00:00Z", NOW), false);
});

test("exactly 30 days is not yet", () => {
  assert.equal(keepExpired({ keepDays: 30 }, "2026-11-11T10:00:00Z", NOW), false);
  assert.equal(keepExpired({ keepDays: 30 }, "2026-11-11T09:59:59Z", NOW), true);
});

test("until account delete never runs out", () => {
  assert.equal(keepExpired({ keepDays: "until_account_delete" }, "2025-11-06T10:00:00Z", NOW), false);
});

test("a bad time is no answer", () => {
  assert.equal(keepExpired({ keepDays: 30 }, "yesterday", NOW), null);
  assert.equal(keepExpired({ keepDays: 30 }, "", NOW), null);
  assert.equal(keepExpired({ keepDays: 30 }, "2026-11-10T10:00:00Z", "x"), null);
  assert.equal(keepExpired({ keepDays: 30 }, "2026-13-45T99:00:00Z", NOW), null);
  assert.equal(keepExpired({}, "2026-11-10T10:00:00Z", NOW), null);
});
