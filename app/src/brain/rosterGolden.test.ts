import { test } from "node:test";
import assert from "node:assert/strict";
import { ROSTER_GOLDEN_DAY as G } from "./golden/roster.golden";
import { riderLedgerOf } from "./riderLedger";
import { riderLedgerDayNumber } from "./riderLedgerDay";
import { riderSessionsOf } from "./riderSessions";
import { ROSTER_PARAMS } from "./roster.params";
import { rosterDayOf } from "./rosterDay";
import { scoreRosterDay, scoreRosterSlot } from "./rosterScore";

const HOURS = ["11", "12", "13", "14"].map((h) => `${G.day}T${h}`);
const ledger = () => riderLedgerOf(G.day, riderSessionsOf(G.lines, { from: "2026-12-11T18:30:00.000Z", until: "2026-12-12T18:30:00.000Z" }).sessions, G.trips);

test("the golden day is made up", () => {
  assert.equal(G.madeUp, true);
});

test("the golden day needs 1, 2, 4 and 2 riders", () => {
  const rows = rosterDayOf({ now: "2026-12-11T14:30:00.000Z", day: G.day, kitchens: G.kitchens, ordersBySlot: G.ordersBySlot, tripMin: ROSTER_PARAMS.tripMin }, ROSTER_PARAMS);
  assert.deepEqual(rows.map((r) => r.seen.slot), HOURS);
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.seen.slot, r.decision.chose.riders])), G.expected.ridersNeeded);
});

test("the golden ledger matches row by row", () => {
  const rows = ledger().rows;
  for (const slot of HOURS) {
    const got = rows.find((r) => r.slot === slot);
    for (const [k, v] of Object.entries(G.expected.ledger[slot])) assert.equal(got?.[k as keyof typeof got], v, `${slot} ${k}`);
  }
});

test("the golden day number is 1.6", () => {
  assert.equal(riderLedgerDayNumber(ledger()).value, G.expected.dayNumber);
});

test("the golden score is 3 of 4 right", () => {
  const rows = ledger().rows.filter((r) => HOURS.includes(r.slot));
  const verdicts = rows.map((r) => scoreRosterSlot(r, ROSTER_PARAMS));
  assert.deepEqual(Object.fromEntries(verdicts.map((v) => [v.slot, v.verdict])), G.expected.verdicts);
  assert.equal(scoreRosterDay(verdicts), G.expected.dayScore);
});
