import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_PARAMS } from "./nudge.params";
import { nudgeStart } from "./nudgeStart";

const SLOT = "2026-12-11T14:00:00+05:30";

test("cook and ride back from the slot start", () => {
  assert.deepEqual(nudgeStart(SLOT, "2026-12-11T07:10:00.000Z", 15, 12, NUDGE_PARAMS), { cookFrom: "2026-12-11T13:33:00+05:30", riderFrom: "2026-12-11T13:48:00+05:30", flags: [] });
});

test("a late start begins now", () => {
  assert.deepEqual(nudgeStart(SLOT, "2026-12-11T08:10:00.000Z", 15, 12, NUDGE_PARAMS), { cookFrom: "2026-12-11T13:40:00+05:30", riderFrom: "2026-12-11T13:55:00+05:30", flags: ["late_start"] });
});

test("no prep uses the default", () => {
  assert.deepEqual(nudgeStart(SLOT, "2026-12-11T07:10:00.000Z", null, 12, NUDGE_PARAMS), { cookFrom: "2026-12-11T13:33:00+05:30", riderFrom: "2026-12-11T13:48:00+05:30", flags: ["default_prep"] });
  assert.deepEqual(nudgeStart(SLOT, "2026-12-11T07:10:00.000Z", null, 12, { ...NUDGE_PARAMS, defaultPrepMinutes: 20 }).cookFrom, "2026-12-11T13:28:00+05:30");
});
