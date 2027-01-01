// F1-S16: the read-only proof queries for state_changes and shown_times, and the rider span they must give.
import { test } from "node:test";
import assert from "node:assert/strict";
import { changeSpans } from "./changeSpans";
import type { ChangeLine } from "./changeLine";

async function proofFile(): Promise<string> {
  const { readFileSync } = await import("node:fs");
  return readFileSync(new URL("../../../docs/ai-plan/sql/F1/003_prove_the_record.sql", import.meta.url), "utf8");
}

test("the head comment names F1-S16, says read-only, test server only, after 001 and 002", async () => {
  const head = (await proofFile()).split("\n").filter((l) => l.startsWith("--")).slice(0, 6).join("\n");
  assert.match(head, /F1-S16/);
  assert.match(head, /read-only/i);
  assert.match(head, /test server only/i);
  assert.match(head, /001_state_changes\.sql/);
  assert.match(head, /002_shown_times\.sql/);
});

test("one select per acceptance line, each with its expected count", async () => {
  const sql = await proofFile();
  const checks = sql.split(/^-- check \d:/m).slice(1);
  assert.equal(checks.length, 5);
  for (const c of checks) {
    assert.match(c, /^\s*select\b/im);
    assert.match(c, /-- expect: \d+/);
  }
  assert.match(checks[0], /'kitchen'/);
  assert.match(checks[1], /'price_paise'/);
  assert.match(checks[1], /'available'/);
  assert.match(checks[2], /'rider'/);
  assert.match(checks[3], /shown_times/);
  assert.match(checks[4], /not is_admin\(\)/);
});

test("the file writes nothing", async () => {
  const code = (await proofFile()).split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  assert.doesNotMatch(code, /\b(insert|update|delete|drop|truncate|alter|create|grant|revoke)\b/i);
});

test("rider on at 12:00 and off at 14:30 gives 1 span of 150 minutes", () => {
  const line = (at: string, on: boolean): ChangeLine =>
    ({ thing: "rider", id: "r1", field: "online", old: !on, new: on, at, role: "rider" });
  const lines = [line("2026-12-11T12:00:00+05:30", true), line("2026-12-11T14:30:00+05:30", false)];
  const spans = changeSpans(lines, { thing: "rider", id: "r1", field: "online", on: true, until: "2026-12-11T23:59:00+05:30" });
  assert.deepEqual(spans.map((s) => [s.minutes, s.open]), [[150, false]]);
});
