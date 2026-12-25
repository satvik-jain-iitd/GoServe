import { test } from "node:test";
import assert from "node:assert/strict";
import { ROSTER_PARAMS } from "./roster.params";
import { rosterDayOf, type RosterDaySeen, type RosterKitchen } from "./rosterDay";

const k = (opensAt: string | null, closesAt: string | null, active = true, id = "k1"): RosterKitchen => ({ id, active, opensAt, closesAt });
const DAY = "2026-12-12";
const every = (n: number) => Object.fromEntries(Array.from({ length: 24 }, (_, h) => [`${DAY}T${String(h).padStart(2, "0")}`, n]));
const seen = (kitchens: RosterKitchen[], ordersBySlot: RosterDaySeen["ordersBySlot"] = every(2)): RosterDaySeen => ({ now: "2026-12-11T14:30:00.000Z", day: DAY, kitchens, ordersBySlot, tripMin: 20 });
const row = (rows: ReturnType<typeof rosterDayOf>, hh: string) => rows.find((r) => r.seen.slot === `${DAY}T${hh}`);

test("a kitchen open 11 to 22 gives 11 rows", () => {
  const rows = rosterDayOf(seen([k("11:00", "22:00")]), ROSTER_PARAMS);
  assert.equal(rows.length, 11);
  assert.equal(rows[0].seen.slot, "2026-12-12T11");
  assert.equal(rows[10].seen.slot, "2026-12-12T21");
});

test("the hours between two kitchens are closed", () => {
  const rows = rosterDayOf(seen([k("11:00", "15:00"), k("18:00:00", "22:00:00", true, "k2")]), ROSTER_PARAMS);
  for (const hh of ["15", "16", "17"]) assert.deepEqual([row(rows, hh)?.decision.chose.riders, row(rows, hh)?.decision.chose.basis], [0, "closed"]);
  assert.equal(row(rows, "14")?.decision.chose.basis, "forecast");
});

test("an hour that is open for part of it counts as open", () => {
  assert.equal(row(rosterDayOf(seen([k("11:00", "14:30")]), ROSTER_PARAMS), "14")?.seen.open, true);
  const late = rosterDayOf(seen([k("18:00", "01:00")]), ROSTER_PARAMS);
  for (const hh of ["18", "19", "20", "21", "22", "23", "00"]) assert.equal(row(late, hh)?.seen.open, true, hh);
  assert.equal(row(late, "01")?.seen.open, false);
});

test("a kitchen that is not active is left out", () => {
  assert.deepEqual(rosterDayOf(seen([k("11:00", "22:00", false)]), ROSTER_PARAMS), []);
});

test("the rule runs for each hour", () => {
  const r13 = row(rosterDayOf(seen([k("11:00", "22:00")], { "2026-12-12T13": 6 }), ROSTER_PARAMS), "13");
  assert.equal(r13?.decision.chose.riders, 4);
  assert.equal(r13?.seen.tripMin, 20);
  assert.equal(r13?.seen.now, "2026-12-11T14:30:00.000Z");
  assert.equal(r13?.decision.ruleVersion, "roster@1");
});
