import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceSameCommand, voiceScore, type VoiceScoreRow } from "./voiceScore";
import { VOICE_PARAMS } from "./voice.params";

const rows = (nRight: number, nWrong: number): VoiceScoreRow[] => [
  ...Array.from({ length: nRight }, () => ({ want: { cmd: "repeat" as const }, got: { cmd: "repeat" as const } })),
  ...Array.from({ length: nWrong }, () => ({ want: { cmd: "repeat" as const }, got: { cmd: "unknown" as const } })),
];
const dal = (left: number) => ({ cmd: "count" as const, dishId: "d-dal", dishName: "Dal Tadka", left });

test("the same command means the same cmd, dish and number", () => {
  assert.equal(voiceSameCommand(dal(5), dal(5)), true);
  assert.equal(voiceSameCommand(dal(5), dal(6)), false);
  assert.equal(voiceSameCommand(dal(5), { ...dal(5), dishId: "d-roti" }), false);
  assert.equal(voiceSameCommand({ cmd: "repeat" }, { cmd: "next_batch" }), false);
  assert.equal(voiceSameCommand({ cmd: "left_to_cook", dishId: "d-dal", dishName: "Dal Tadka" }, { cmd: "left_to_cook", dishId: "d-dal", dishName: "Dal" }), true);
});

test("55 of 60 passes", () => {
  const s = voiceScore(rows(55, 5), VOICE_PARAMS);
  assert.equal(s.n, 60);
  assert.equal(s.right, 55);
  assert.equal(s.share, 0.917);
  assert.equal(s.pass, true);
  assert.deepEqual(s.why, []);
});

test("a wrong count number fails the gate", () => {
  const s = voiceScore([...rows(59, 0), { want: dal(5), got: dal(6) }], VOICE_PARAMS);
  assert.equal(s.wrongCounts, 1);
  assert.equal(s.pass, false);
  assert.ok(s.why.includes("a count number was wrong"));
  assert.ok((s.share ?? 0) > 0.9);
});

test("a count heard where none was said is a wrong count too", () => {
  assert.equal(voiceScore([...rows(59, 0), { want: { cmd: "unknown" }, got: dal(5) }], VOICE_PARAMS).wrongCounts, 1);
  assert.equal(voiceScore([...rows(59, 0), { want: dal(5), got: { cmd: "unknown" } }], VOICE_PARAMS).wrongCounts, 0);
});

test("50 of 60 fails and lists each command", () => {
  const s = voiceScore([...rows(49, 10), { want: dal(5), got: dal(5) }], VOICE_PARAMS);
  assert.equal(s.pass, false);
  assert.ok(s.why.includes("share right 0.833 is under 0.9"));
  assert.equal(s.byCommand.repeat.share, 0.831);
  assert.deepEqual(s.byCommand.count, { n: 1, right: 1, share: 1 });
  assert.deepEqual(s.byCommand.next_batch, { n: 0, right: 0, share: null });
});

test("no cases", () => {
  const s = voiceScore([], VOICE_PARAMS);
  assert.equal(s.share, null);
  assert.equal(s.pass, false);
  assert.deepEqual(s.why, ["no cases"]);
});
