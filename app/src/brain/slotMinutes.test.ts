import { test } from "node:test";
import assert from "node:assert/strict";
import { minutesBySlot } from "./slotMinutes";

const at = (hhmmIst: string, day = "2026-12-12") => { const [h, m] = hhmmIst.split(":").map(Number); const d = new Date(`${day}T00:00:00Z`); d.setUTCMinutes(h * 60 + m - 330); return d.toISOString(); };

test("a span is cut at the hour marks", () => {
  assert.deepEqual(minutesBySlot([{ who: "A", from: at("12:40"), to: at("14:10") }]), { "2026-12-12T12": 20, "2026-12-12T13": 60, "2026-12-12T14": 10 });
});

test("two riders add up", () => {
  assert.deepEqual(minutesBySlot([{ who: "A", from: at("13:00"), to: at("14:00") }, { who: "B", from: at("13:00"), to: at("14:00") }]), { "2026-12-12T13": 120 });
});

test("overlapping spans of one rider count once", () => {
  assert.deepEqual(minutesBySlot([{ who: "A", from: at("13:05"), to: at("13:35") }, { who: "A", from: at("13:10"), to: at("13:40") }]), { "2026-12-12T13": 35 });
});

test("a span over midnight lands in two days", () => {
  assert.deepEqual(minutesBySlot([{ who: "A", from: "2026-12-12T18:00:00.000Z", to: "2026-12-12T18:50:00.000Z" }]), { "2026-12-12T23": 30, "2026-12-13T00": 20 });
});

test("UTC times land on the India clock", () => {
  assert.deepEqual(minutesBySlot([{ who: "A", from: "2026-12-12T07:10:00Z", to: "2026-12-12T07:40:00Z" }]), { "2026-12-12T12": 20, "2026-12-12T13": 10 });
  assert.deepEqual(minutesBySlot([{ who: "A", from: at("13:40"), to: at("13:10") }]), {});
});
