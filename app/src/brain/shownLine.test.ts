import { test } from "node:test";
import assert from "node:assert/strict";
import { shownLine, type ShownRow } from "./shownLine";

const AT = "2026-12-11T13:10:00+05:30";
const row = (o: Partial<ShownRow> = {}): ShownRow => ({ order_id: "o1", updated_at: AT, status: "preparing", eta_lo_min: 25, eta_hi_min: 35, eta_floor_min: 12, eta_late: false, ...o });

/** The words of a key (snake_case or camelCase), so "late" is not read as "lat". */
const placeWord = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase().split("_").some((w) => ["lat", "lng", "lon", "latitude", "longitude"].includes(w));

test("a shown-time line holds the 7 values of the tracking row and surface live", () => {
  assert.deepEqual(shownLine(row()), { orderId: "o1", at: AT, status: "preparing", low: 25, high: 35, floor: 12, late: false, surface: "live" });
});

test("a low end above the high end is not a line", () => {
  assert.equal(shownLine(row({ eta_lo_min: 40, eta_hi_min: 30 })), null);
});

test("the rider's place on the tracking row never reaches the line", () => {
  const line = shownLine({ ...row(), rider_lat: 25.612, rider_lng: 85.1215 } as ShownRow);
  assert.ok(line);
  for (const k of Object.keys(line)) assert.ok(!placeWord(k), k);
});

test("low null is kept: the screen showed no number at that time", () => {
  assert.equal(shownLine(row({ eta_lo_min: null }))?.low, null);
});
