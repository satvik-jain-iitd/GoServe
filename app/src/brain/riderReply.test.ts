import { test } from "node:test";
import assert from "node:assert/strict";
import { readRiderReply } from "./riderReply";
import { riderQuestion } from "./riderQuestion";
import { RIDER_RULE_PARAMS } from "./rider.params";
import { RIDER_ADVISER_PARAMS } from "./riderAdviser.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const r = (id: string, tripsToday: number): RiderEntry => ({ id, free: true, metres: 100, tripsToday, pingAgeS: 10, rank: null });
const picture: RiderPicture = {
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: 3, riders: [r("rider-1", 2), r("rider-2", 0), r("rider-3", 1)],
};
const q = riderQuestion(picture, RIDER_RULE_PARAMS, RIDER_ADVISER_PARAMS)!;
const reply = (choice: unknown, confidence?: unknown) => ({ answers: { rider: { type: "choice", choice, ...(confidence === undefined ? {} : { confidence }) } } });
const read = (x: unknown) => readRiderReply(x, q, RIDER_ADVISER_PARAMS);
const bad = { advice: null, status: "bad_reply" };

test("B at 0.81 gives the rider behind B", () => {
  assert.equal(q.labels.B, "rider-2");
  assert.deepEqual(read(reply("B", 0.81)), { advice: { riderId: "rider-2", confidence: 0.81 }, status: "ok" });
});

test("G is not an option", () => {
  assert.deepEqual(read(reply("G", 0.9)), bad);
  assert.deepEqual(read(reply("D", 0.9)), bad); // only 3 riders: A to C
});

test("confidence 1.4 or missing is bad_reply", () => {
  assert.deepEqual(read(reply("B", 1.4)), bad);
  assert.deepEqual(read(reply("B")), bad);
  assert.deepEqual(read(reply("B", "0.9")), bad);
});

test("B at 0.55 with a line of 0.70 is kept and marked low_confidence", () => {
  assert.deepEqual(read(reply("B", 0.55)), { advice: { riderId: "rider-2", confidence: 0.55 }, status: "low_confidence" });
});

test("plain text reply", () => {
  assert.deepEqual(read("B"), bad);
  assert.deepEqual(read(null), bad);
  assert.deepEqual(read({ answers: { rider: { type: "score", choice: "B", confidence: 0.9 } } }), bad);
  const trap = { get answers() { throw new Error("boom"); } };
  assert.deepEqual(read(trap), bad);
});

test("none is a real answer", () => {
  assert.deepEqual(read(reply("none", 0.9)), { advice: { riderId: "none", confidence: 0.9 }, status: "ok" });
});
