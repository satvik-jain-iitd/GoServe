import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeResult } from "./readyTimeResult";
import { READY_TIME_PARAMS as P } from "./readyTime.params";

const at = (hms: string) => new Date(Date.parse(`2026-12-11T${hms}.000+05:30`)).toISOString();

test("a close guess has a small miss", () => {
  assert.deepEqual(readyTimeResult(15, at("13:05:00"), at("13:19:30"), P), { prepMinutes: 14.5, missMinutes: -0.5, usable: true, why: null });
});

test("late food is a plus miss", () => {
  assert.equal(readyTimeResult(15, at("13:05:00"), at("13:27:00"), P).missMinutes, 7);
});

test("a tap-through has no miss", () => {
  const r = readyTimeResult(15, at("13:05:00"), at("13:05:20"), P);
  assert.equal(r.usable, false);
  assert.equal(r.why, "too_short");
  assert.equal(r.missMinutes, null);
});

test("a cancelled order has no miss", () => {
  const r = readyTimeResult(15, at("13:05:00"), null, P);
  assert.equal(r.usable, false);
  assert.equal(r.why, "no_ready");
  assert.equal(r.missMinutes, null);
});
