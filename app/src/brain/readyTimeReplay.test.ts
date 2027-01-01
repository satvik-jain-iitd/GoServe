import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeReplay } from "./readyTimeReplay";
import { READY_TIME_PARAMS as P, type ReadyTimeOrder } from "./readyTime.params";

const iso = (ms: number) => new Date(ms).toISOString();
/** Order i: three a day at 13:00, 13:15 and 13:30 India time from 28 Nov 2026. */
const o = (i: number, cookMin = 12): ReadyTimeOrder => {
  const acc = Date.parse("2026-11-28T07:30:00Z") + Math.floor((i - 1) / 3) * 86_400_000 + ((i - 1) % 3) * 15 * 60_000;
  return { orderId: `o${String(i).padStart(2, "0")}`, acceptedAt: iso(acc), readyAt: iso(acc + cookMin * 60_000), cancelledAt: null, itemCount: 1, lineCount: 1 };
};
const list = Array.from({ length: 31 }, (_, k) => o(k + 1));

test("order 31 gets the hour median of the 30 before it", () => {
  const rows = readyTimeReplay(list, "ka", 15, P);
  assert.equal(rows.length, 31);
  assert.deepEqual(rows[30].median, { readyMin: 12, readyAt: iso(Date.parse(list[30].acceptedAt) + 12 * 60_000) });
  assert.deepEqual(rows[30].seen.median, { minutes: 12, from: "hour", n: 30 });
  assert.equal(rows[30].medianResult?.missMinutes, 0);
});

test("order 30 gets no median guess", () => {
  const rows = readyTimeReplay(list, "ka", 15, P);
  assert.equal(rows[29].median, null);
  assert.equal(rows[29].medianResult, null);
});

test("the rule guesses 15 every time and misses by -3", () => {
  const rows = readyTimeReplay(list, "ka", 15, P);
  assert.ok(rows.every((r) => r.rule.readyMin === 15 && r.ruleResult.missMinutes === -3));
});

test("a mixed-up list gives the same rows", () => {
  const mixed = [...list].reverse();
  [mixed[3], mixed[17]] = [mixed[17], mixed[3]];
  assert.deepEqual(readyTimeReplay(mixed, "ka", 15, P), readyTimeReplay(list, "ka", 15, P));
});

test("the replay is the same every time, and bad fixed minutes give nothing", () => {
  assert.deepEqual(readyTimeReplay(list, "ka", 15, P), readyTimeReplay(list, "ka", 15, P));
  assert.deepEqual(readyTimeReplay(list, "ka", 200, P), []);
});
