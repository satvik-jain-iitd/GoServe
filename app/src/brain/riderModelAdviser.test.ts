import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { riderModelAdviser } from "./riderModelAdviser";
import { shadowOf } from "./shadow";
import { RIDER_RULE_PARAMS } from "./rider.params";
import { RIDER_ADVISER_PARAMS } from "./riderAdviser.params";
import { SHADOW_PARAMS } from "./seat.params";
import { DIARY_GUARD_PARAMS } from "./diaryGuard.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

const sleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
const r = (id: string, free: boolean, tripsToday: number): RiderEntry => ({ id, free, metres: 100, tripsToday, pingAgeS: 10, rank: null });
const pic = (riders: RiderEntry[]): RiderPicture => ({
  now: "2026-12-11T13:05:02+05:30", orderId: "o1", kitchenId: "k1", readyAt: null, waitedS: null, why: "ready",
  mode: "fewest_trips", bandM: 500, freshPingS: 90, ridersOnline: riders.length, riders,
});
const three = pic([r("rider-1", true, 2), r("rider-2", true, 0), r("rider-3", true, 1)]);
const webReply = (choice: string, confidence: number) => ({ answers: { rider: { type: "choice", choice, confidence } } });

/** A fake send that counts its calls and keeps the bodies. */
function fakeSend(o: { answer?: unknown; waitMs?: number; fail?: boolean }) {
  const bodies: object[] = [];
  return {
    bodies,
    send: async (body: object) => {
      bodies.push(body);
      if (o.waitMs) await sleep(o.waitMs);
      if (o.fail) throw new Error("down");
      return o.answer;
    },
  };
}
const adviser = (send: (b: object) => Promise<unknown>, mayAsk = () => true) =>
  riderModelAdviser({ send, mayAsk, params: RIDER_ADVISER_PARAMS, ruleParams: RIDER_RULE_PARAMS });

test("B at 0.81 gives the rider behind B", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const f = fakeSend({ answer: webReply("B", 0.81), waitMs: 40 });
    const a = adviser(f.send);
    assert.equal(a.name, "rider_model");
    assert.equal(a.version, "rider_adviser@1");
    const p = a.advise(three);
    await Promise.resolve();
    mock.timers.tick(40);
    assert.deepEqual(await p, { riderId: "rider-2", confidence: 0.81, status: "ok" });
  } finally {
    mock.timers.reset();
  }
});

test("a slow send times out in the runner", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const f = fakeSend({ answer: webReply("B", 0.81), waitMs: 2000 });
    const p = shadowOf(three, adviser(f.send), {
      maxMs: SHADOW_PARAMS.maxMs, minConfidence: SHADOW_PARAMS.minConfidence, clock: () => Date.now(), sleep,
      valid: (c) => typeof c.riderId === "string", personalKeys: DIARY_GUARD_PARAMS.refusedWords,
    });
    await Promise.resolve();
    mock.timers.tick(1500);
    assert.deepEqual(await p, { adviser: "rider_model", version: "rider_adviser@1", chose: { status: "timeout" }, ms: 1500 });
  } finally {
    mock.timers.reset();
  }
});

test("a throwing send gives null", async () => {
  assert.equal(await adviser(fakeSend({ fail: true }).send).advise(three), null);
  assert.equal(await adviser(fakeSend({ answer: webReply("Z", 0.9) }).send).advise(three), null); // a bad reply is null too
});

test("1 free rider: send never called", async () => {
  const f = fakeSend({ answer: webReply("A", 0.9) });
  assert.equal(await adviser(f.send).advise(pic([r("rider-1", true, 0), r("rider-2", false, 0)])), null);
  assert.equal(f.bodies.length, 0);
});

test("mayAsk false: send never called", async () => {
  const f = fakeSend({ answer: webReply("A", 0.9) });
  assert.equal(await adviser(f.send, () => false).advise(three), null);
  assert.equal(f.bodies.length, 0);
});

test("the body sent has the model name from params and no real rider id", async () => {
  const f = fakeSend({ answer: webReply("A", 0.9) });
  await adviser(f.send).advise(three);
  assert.equal(f.bodies.length, 1);
  assert.equal((f.bodies[0] as { model?: string }).model, "typesafe/jev-1.13");
  assert.doesNotMatch(JSON.stringify(f.bodies[0]), /rider-[0-9]/);
});
