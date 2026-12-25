import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_GOLDEN_DAY as G } from "./golden/nudge.golden";
import { NUDGE_PARAMS, type NudgeParams } from "./nudge.params";
import { nudgeReplay } from "./nudgeReplay";

const run = (p: NudgeParams) => nudgeReplay(G, p);
const t = (hm: string) => new Date(`2026-12-11T${hm}:00+05:30`).toISOString();

test("the golden day has 40 checkouts and 151 zone rows", () => {
  assert.equal(G.checkouts.length, 40);
  assert.equal(G.zones.length, 151);
  assert.equal(G.madeUp, true);
  assert.equal(new Set(G.checkouts.map((c) => c.who)).size, 40);
  const keys = JSON.stringify(G).match(/"[^"]+":/g) ?? [];
  assert.ok(keys.every((k) => !/name|phone|address|lat|lng/i.test(k)));
});

test("the rule nudges 6 times and never over-fills a slot", () => {
  const r = run(NUDGE_PARAMS);
  assert.equal(r.nudges, 6);
  assert.deepEqual(r.picks.map((p) => [p.at, p.slotFrom]), [
    [t("12:30"), "2026-12-11T13:30:00+05:30"], [t("12:33"), "2026-12-11T13:30:00+05:30"],
    [t("12:36"), "2026-12-11T14:00:00+05:30"], [t("12:39"), "2026-12-11T14:00:00+05:30"],
    [t("13:00"), "2026-12-11T14:30:00+05:30"], [t("13:03"), "2026-12-11T14:30:00+05:30"],
  ]);
  assert.equal(r.maxExpected, 8);
});

test("the same day twice is the same", () => {
  assert.deepEqual(run(NUDGE_PARAMS), run(NUDGE_PARAMS));
});

test("a smaller cap is seen before it ships", () => {
  assert.deepEqual({ before: run(NUDGE_PARAMS).nudges, after: run({ ...NUDGE_PARAMS, slotCap: 4, version: "nudge@0" }).nudges }, { before: 6, after: 0 });
});
