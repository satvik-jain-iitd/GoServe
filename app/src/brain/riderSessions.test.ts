import { test } from "node:test";
import assert from "node:assert/strict";
import { riderSessionsOf } from "./riderSessions";
import type { ChangeLine, ChangeValue } from "./changeLine";

const at = (hhmmIst: string, day = "2026-12-12") => { const [h, m] = hhmmIst.split(":").map(Number); const d = new Date(`${day}T00:00:00Z`); d.setUTCMinutes(h * 60 + m - 330); return d.toISOString(); };
const line = (rider: string, old: ChangeValue, now: ChangeValue, hm: string): ChangeLine => ({ thing: "rider", id: rider, field: "online", old, new: now, at: at(hm), role: "rider" });
const day = { from: at("00:00"), until: at("23:59") };

test("one on and one off make a 90-minute session", () => {
  const out = riderSessionsOf([line("r1", false, true, "12:40"), line("r1", true, false, "14:10")], day);
  assert.deepEqual(out, { sessions: [{ riderId: "r1", from: at("12:40"), to: at("14:10"), minutes: 90, open: false }], skipped: 0, open: 0 });
});

test("a second on line does not start a new session", () => {
  const out = riderSessionsOf([line("r1", false, true, "12:40"), line("r1", true, true, "12:45"), line("r1", true, false, "14:10")], day);
  assert.equal(out.sessions.length, 1);
  assert.equal(out.sessions[0].from, at("12:40"));
});

test("no off line runs to until and is open", () => {
  const out = riderSessionsOf([line("r1", false, true, "19:00")], { from: at("00:00"), until: at("21:00") });
  assert.deepEqual(out.sessions, [{ riderId: "r1", from: at("19:00"), to: at("21:00"), minutes: 120, open: true }]);
  assert.equal(out.open, 1);
});

test("an off line with nothing on before it is skipped", () => {
  assert.deepEqual(riderSessionsOf([line("r1", null, false, "11:00")], day), { sessions: [], skipped: 1, open: 0 });
});

test("each rider keeps their own sessions", () => {
  const dish: ChangeLine = { thing: "dish", id: "A", field: "available", old: true, new: false, at: at("12:10"), role: "kitchen" };
  const out = riderSessionsOf([line("A", false, true, "12:00"), dish, line("B", false, true, "12:30"), line("A", true, false, "13:00"), line("B", true, false, "14:00")], day);
  assert.deepEqual(out.sessions.map((s) => [s.riderId, s.minutes]), [["A", 60], ["B", 90]]);
  assert.equal(out.skipped, 0);
});
