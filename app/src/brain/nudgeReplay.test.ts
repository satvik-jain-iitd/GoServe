import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgeReplay, type NudgeReplayDay } from "./nudgeReplay";
import type { NudgeZone } from "./nudgeRush";

const P = { ...NUDGE_PARAMS, version: "nudge@0", slotCap: 2, reachMinutes: 60 };
const at = (hm: string) => new Date(`2026-12-11T${hm}:00+05:30`).toISOString();
const slow = (hm: string): NudgeZone => ({ kitchenId: "k1", state: "slow", waiting: 9, riders: 2, updatedAt: at(hm) });
const day = (checkouts: [string, string][], zones: NudgeZone[] = checkouts.map(([hm]) => slow(hm))): NudgeReplayDay => ({
  kitchenId: "k1", day: "2026-12-11", hours: { open: true, active: true, opensAt: "11:00", closesAt: "22:30" }, forecastByHour: {},
  zones, checkouts: checkouts.map(([hm, who]) => ({ at: at(hm), who })), madeUp: true,
});

test("each nudge is counted as taken", () => {
  const r = nudgeReplay(day([["12:32", "c3"], ["12:30", "c1"], ["12:31", "c2"]]), P);
  assert.equal(r.nudges, 2);
  assert.deepEqual(r.picks, [
    { at: at("12:30"), who: "c1", slotFrom: "2026-12-11T13:30:00+05:30" },
    { at: at("12:31"), who: "c2", slotFrom: "2026-12-11T13:30:00+05:30" },
  ]);
  assert.deepEqual(r.reasons, { kitchen_full_now: 2, no_room: 1 });
});

test("a stale zone gives unknown", () => {
  const r = nudgeReplay(day([["12:30", "c1"]], [slow("12:24")]), P);
  assert.deepEqual([r.reasons, r.picks], [{ unknown: 1 }, []]);
  assert.deepEqual(nudgeReplay(day([["12:30", "c1"]], []), P).reasons, { unknown: 1 });
});

test("one nudge a day per customer code", () => {
  assert.equal(nudgeReplay(day([["12:30", "c1"], ["12:31", "c1"]]), P).reasons.day_limit, 1);
});

test("maxExpected is the fullest picked slot", () => {
  assert.equal(nudgeReplay(day([["12:30", "c1"], ["12:31", "c2"], ["12:32", "c3"]]), P).maxExpected, 2);
  const withForecast = { ...day([["12:30", "c1"]]), forecastByHour: { 13: 2 } };
  assert.equal(nudgeReplay(withForecast, { ...P, slotCap: 8 }).maxExpected, 2);
});
