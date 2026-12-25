import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgePeakShare, type NudgeOrderTime } from "./nudgePeakShare";

const at = (hm: string, n: number, kitchenId = "k1", day = "2026-12-11"): NudgeOrderTime[] =>
  Array.from({ length: n }, () => ({ kitchenId, placedAt: `${day}T${hm}:00+05:30`, deliverFrom: null }));

test("12 of 40 in one half hour", () => {
  const orders = [...at("13:05", 12), ...at("12:05", 10), ...at("13:35", 10), ...at("19:05", 8)];
  assert.deepEqual(nudgePeakShare(orders, "k1", "2026-12-11", NUDGE_PARAMS), { share: 0.3, from: "2026-12-11T13:00:00+05:30", to: "2026-12-11T13:30:00+05:30", peak: 12, total: 40 });
});

test("a later order counts in its slot", () => {
  const later: NudgeOrderTime = { kitchenId: "k1", placedAt: "2026-12-11T12:40:00+05:30", deliverFrom: "2026-12-11T14:00:00+05:30" };
  assert.equal(nudgePeakShare([later], "k1", "2026-12-11", NUDGE_PARAMS)?.from, "2026-12-11T14:00:00+05:30");
});

test("no orders is null", () => {
  assert.equal(nudgePeakShare([], "k1", "2026-12-11", NUDGE_PARAMS), null);
  assert.equal(nudgePeakShare(at("13:05", 3, "k2"), "k1", "2026-12-11", NUDGE_PARAMS), null);
  assert.equal(nudgePeakShare(at("13:05", 3, "k1", "2026-12-12"), "k1", "2026-12-11", NUDGE_PARAMS), null);
});

test("a tie names the earlier window", () => {
  assert.equal(nudgePeakShare([...at("13:05", 2), ...at("12:05", 2)], "k1", "2026-12-11", NUDGE_PARAMS)?.from, "2026-12-11T12:00:00+05:30");
});
