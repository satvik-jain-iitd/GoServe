import { test } from "node:test";
import assert from "node:assert/strict";
import { rideSummary, type RidePing } from "./rideSummary";

const t = (hms: string) => `2026-12-11T${hms}+05:30`;
const STEP = 500 / 111_195;   // 500 metres of latitude, in degrees (earth radius 6371 km)
const ping = (hms: string, i = 0): RidePing => ({ at: t(hms), lat: 25.6 + i * STEP, lng: 85.12 });
const PICK = t("13:26:00"), DROP = t("13:41:00");

/** The words of a key (snake_case or camelCase), so "late" is not read as "lat". */
const placeWord = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase().split("_").some((w) => ["lat", "lng", "lon", "latitude", "longitude"].includes(w));

test("4 pings 500 m apart: a path of about 1500 m, 900 seconds, 4 pings", () => {
  const s = rideSummary([ping("13:26:00", 0), ping("13:31:00", 1), ping("13:36:00", 2), ping("13:41:00", 3)], PICK, DROP);
  assert.ok(s.pathM !== null && Math.abs(s.pathM - 1500) <= 30, String(s.pathM));
  assert.equal(s.rideSec, 900);
  assert.equal(s.pings, 4);
});

test("the longest gap between pings, in seconds", () => {
  assert.equal(rideSummary([ping("13:26:00"), ping("13:26:10"), ping("13:30:10"), ping("13:41:00")], PICK, DROP).longestGapSec, 650);
});

test("a ping before the pick-up is not counted", () => {
  assert.equal(rideSummary([ping("13:20:00"), ping("13:26:00"), ping("13:41:00", 1)], PICK, DROP).pings, 2);
});

test("0 or 1 ping in the ride gives no path", () => {
  assert.equal(rideSummary([], PICK, DROP).pathM, null);
  assert.equal(rideSummary([ping("13:30:00")], PICK, DROP).pathM, null);
});

test("no summary holds a latitude or a longitude, by key or by value", () => {
  const pings = [ping("13:26:00", 0), ping("13:31:00", 1)];
  const s = rideSummary(pings, PICK, DROP);
  for (const [k, v] of Object.entries(s)) {
    assert.ok(!placeWord(k), k);
    for (const p of pings) assert.ok(v !== p.lat && v !== p.lng, k);
  }
});
