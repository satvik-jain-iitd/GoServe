import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimePrep } from "./readyTimePrep";
import { READY_TIME_PARAMS as P } from "./readyTime.params";

// India clock "HH:MM[:SS]" on 11 Dec 2026 as an ISO time.
const at = (hms: string) => new Date(Date.parse(`2026-12-11T${hms.length === 5 ? hms + ":00" : hms}.000+05:30`)).toISOString();

test("a normal cook time is usable", () => {
  assert.deepEqual(readyTimePrep(at("13:05"), at("13:19:30"), P), { minutes: 14.5, usable: true, why: null });
});

test("a tap-through under 1 minute is not usable", () => {
  const r = readyTimePrep(at("13:05"), at("13:05:20"), P);
  assert.equal(r.usable, false);
  assert.equal(r.why, "too_short");
});

test("over 90 minutes is a forgotten tap, 90 itself is fine", () => {
  assert.equal(readyTimePrep(at("13:05"), at("14:50"), P).why, "too_long");
  assert.equal(readyTimePrep(at("13:05"), at("14:50"), P).usable, false);
  assert.deepEqual(readyTimePrep(at("13:05"), at("14:35"), P), { minutes: 90, usable: true, why: null });
});

test("no Ready tap is not usable", () => {
  assert.deepEqual(readyTimePrep(at("13:05"), null, P), { minutes: null, usable: false, why: "no_ready" });
});

test("Ready before Accept is not usable", () => {
  const r = readyTimePrep(at("13:05"), at("13:00"), P);
  assert.equal(r.usable, false);
  assert.equal(r.why, "ready_before_accept");
});
