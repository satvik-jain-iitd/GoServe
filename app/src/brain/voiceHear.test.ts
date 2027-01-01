import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser, type Adviser } from "./adviser";
import { VOICE_PARAMS } from "./voice.params";
import { voiceHear, type VoiceClip, type VoiceHeard } from "./voiceHear";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clip: VoiceClip = { clipId: "c1", lang: "hi-IN", ms: 1800 };
const MENU = [{ dishId: "d-dal", name: "Dal Tadka" }];
const TAP = "Samajh nahi aaya, tap karo";
const adv = (answer: VoiceHeard | null, more: { waitMs?: number; fail?: boolean } = {}) =>
  fakeAdviser<VoiceHeard>({ name: "fake-speech", version: "1", answer, sleep, ...more }) as Adviser<VoiceClip, VoiceHeard>;

/** Runs the seat on fake time, moving the clock by tickMs. */
async function hear(a: Adviser<VoiceClip, VoiceHeard>, tickMs = 0) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const p = voiceHear(clip, a, MENU, VOICE_PARAMS, () => Date.now(), sleep);
    await Promise.resolve();
    mock.timers.tick(tickMs);
    return await p;
  } finally {
    mock.timers.reset();
  }
}

test("a clear answer becomes a command", async () => {
  const got = await hear(adv({ text: "phir se bolo", lang: "hi-IN" }));
  assert.deepEqual({ ...got, ms: 0 }, { command: { cmd: "repeat" }, text: "phir se bolo", status: "ok", ms: 0, tell: null, heardBy: "fake-speech@1" });
});

test("a slow answer falls back to the tap at the card's 2000 ms", async () => {
  const got = await hear(adv({ text: "phir se bolo", lang: "hi-IN" }, { waitMs: 2500 }), 2000);
  assert.deepEqual(got, { command: null, text: null, status: "timeout", ms: 2000, tell: TAP, heardBy: "fake-speech@1" });
});

test("a failure, a null and a low confidence all fall back to the tap", async () => {
  for (const [a, status] of [
    [adv({ text: "phir se bolo", lang: "hi-IN" }, { fail: true }), "error"],
    [adv(null), "no_answer"],
    [adv({ text: "phir se bolo", lang: "hi-IN", confidence: 0.5 }), "low_confidence"],
  ] as const) {
    const got = await hear(a);
    assert.equal(got.status, status);
    assert.equal(got.command, null);
    assert.equal(got.tell, TAP);
  }
});

test("an unknown command also says tap", async () => {
  const got = await hear(adv({ text: "kal milte hain", lang: "hi-IN" }));
  assert.deepEqual(got.command, { cmd: "unknown" });
  assert.equal(got.status, "ok");
  assert.equal(got.tell, TAP);
});
