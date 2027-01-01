import { test } from "node:test";
import assert from "node:assert/strict";
import { nudge, type NudgeSeen } from "./nudge";
import { NUDGE_PARAMS } from "./nudge.params";

const S1 = { from: "2026-12-11T13:30:00+05:30", to: "2026-12-11T14:00:00+05:30", room: 0 };
const S2 = { from: "2026-12-11T14:00:00+05:30", to: "2026-12-11T14:30:00+05:30", room: 2 };
const seen = (x: Partial<NudgeSeen> = {}): NudgeSeen => ({ now: "2026-12-11T07:10:00.000Z", kitchenId: "k1", rush: "rush", cartForNow: true, shownToday: 0, slots: [S1, S2], ...x });
const chose = (x: Partial<NudgeSeen>) => nudge(seen(x), NUDGE_PARAMS).chose;

test("a rush offers the first slot with room", () => {
  assert.deepEqual(nudge(seen(), NUDGE_PARAMS), { chose: { show: true, slotFrom: "2026-12-11T14:00:00+05:30", reason: "kitchen_full_now" }, ruleVersion: "nudge@1" });
});

test("calm and unknown never nudge", () => {
  assert.deepEqual(chose({ rush: "calm" }), { show: false, slotFrom: null, reason: "calm" });
  assert.deepEqual(chose({ rush: "unknown" }), { show: false, slotFrom: null, reason: "unknown" });
});

test("once a day on this phone", () => {
  assert.deepEqual(chose({ shownToday: 1 }), { show: false, slotFrom: null, reason: "day_limit" });
});

test("a full kitchen still offers a later time", () => {
  assert.deepEqual(chose({ rush: "full" }), { show: true, slotFrom: "2026-12-11T14:00:00+05:30", reason: "kitchen_full_now" });
});

test("no room, no nudge", () => {
  assert.equal(chose({ slots: [S1, { ...S2, room: 0 }] }).reason, "no_room");
  assert.equal(chose({ slots: [] }).reason, "no_room");
  assert.deepEqual(chose({ cartForNow: false }), { show: false, slotFrom: null, reason: "not_for_now" });
});
