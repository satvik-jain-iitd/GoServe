import { test } from "node:test";
import assert from "node:assert/strict";
import { stageMinutes, type StageTimes } from "./stageMinutes";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;
const full: StageTimes = { placed: t("13:00"), accepted: t("13:02"), ready: t("13:20"), pickedUp: t("13:26"), arriving: t("13:38"), delivered: t("13:41") };

test("each stage of a delivered order, in minutes", () => {
  assert.deepEqual(stageMinutes(full), { accept: 2, cook: 18, shelf: 6, ride: 12, door: 3, total: 41 });
});

test("no ready time: cook and shelf are null, the total stays 41", () => {
  const m = stageMinutes({ ...full, ready: null });
  assert.equal(m.cook, null);
  assert.equal(m.shelf, null);
  assert.equal(m.total, 41);
});

test("no arriving time: the ride runs from pick-up to delivery and door is null", () => {
  const m = stageMinutes({ ...full, arriving: null });
  assert.equal(m.ride, 15);
  assert.equal(m.door, null);
});

test("a stage that would be below 0 is null, never a negative number", () => {
  assert.equal(stageMinutes({ ...full, ready: t("13:20"), accepted: t("13:22") }).cook, null);
});

test("a cancelled order with only a placed time has every stage null", () => {
  assert.deepEqual(stageMinutes({ placed: t("13:00") }), { accept: null, cook: null, shelf: null, ride: null, door: null, total: null });
});
