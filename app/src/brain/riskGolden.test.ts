import { test } from "node:test";
import assert from "node:assert/strict";
import { RISK_GOLDEN } from "./golden/risk.golden";
import { riskSignalsCheck } from "./riskSignals";

const { cases } = RISK_GOLDEN;

test("20 rows: 6 bad and 14 good", () => {
  assert.equal(cases.length, 20);
  assert.equal(cases.filter((c) => c.want.label === "bad").length, 6);
  assert.equal(cases.filter((c) => c.want.label === "good").length, 14);
});

test("every row passes the A6-S01 check and the ids are unique", () => {
  for (const c of cases) assert.deepEqual(riskSignalsCheck(c.seen), [], c.id);
  assert.equal(new Set(cases.map((c) => c.id)).size, 20);
});

test("made up and versioned: kind risk, version risk_golden@0, every row made up with a note", () => {
  assert.equal(RISK_GOLDEN.kind, "risk");
  assert.equal(RISK_GOLDEN.version, "risk_golden@0");
  for (const c of cases) {
    assert.equal(c.madeUp, true, c.id);
    assert.ok(c.note && c.note.length > 0, c.id);
    assert.equal(c.seen.now, "2026-12-11T12:00:00+05:30", c.id);
  }
});
