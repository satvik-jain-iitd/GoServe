import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser, type Adviser } from "./adviser";
import { packHandover, type PackHandoverSeen } from "./packHandover";
import { PACK_PHOTO_PARAMS, PACK_SEAL_PARAMS } from "./packPhoto.params";
import type { PackSealChose, PackSealSeen } from "./packSeal";
import { packSealSeat } from "./packSealSeat";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const seen: PackHandoverSeen & { photoPath: string | null } = { now: "2026-12-11T12:30:00+05:30", orderId: "o1", kitchenId: "k1", mode: "ask", check: "ok", skipped: false, photoPath: "pack/o1/1.jpg" };
const opts = { clock: () => Date.now(), sleep, personalKeys: [] as string[] };
const adv = (answer: unknown, waitMs = 0) =>
  fakeAdviser({ name: "fake-seal", version: "1", answer: answer as PackSealChose, waitMs, sleep }) as Adviser<PackSealSeen, PackSealChose>;

test("the model watches and the rule decides", async () => {
  const got = packSealSeat(seen, { mode: "shadow" }, adv({ bag: "open", confidence: 0.8 }), opts);
  assert.deepEqual(got.decision, packHandover(seen, PACK_PHOTO_PARAMS));
  const slot = await got.shadow;
  assert.equal(slot?.adviser, "fake-seal");
  assert.deepEqual(slot?.chose, { bag: "open", confidence: 0.8, status: "ok" });
});

test("a slow model never holds the bag: the answer is there at once, the shadow times out at 4000 ms", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const got = packSealSeat(seen, { mode: "shadow" }, adv({ bag: "open", confidence: 0.8 }, 5000), opts, { photo: PACK_PHOTO_PARAMS, seal: { ...PACK_SEAL_PARAMS, maxMs: 4000 } });
    assert.deepEqual(got.decision, packHandover(seen, PACK_PHOTO_PARAMS));
    await Promise.resolve();
    mock.timers.tick(4000);
    assert.deepEqual(await got.shadow, { adviser: "fake-seal", version: "1", chose: { status: "timeout" }, ms: 4000 });
  } finally {
    mock.timers.reset();
  }
});

test("mode off, or no photo, never calls the adviser and the shadow is null", async () => {
  let calls = 0;
  const counted: Adviser<PackSealSeen, PackSealChose> = { name: "c", version: "1", advise: async () => { calls++; return { bag: "open", confidence: 0.8 }; } };
  assert.equal(await packSealSeat(seen, { mode: "off" }, counted, opts).shadow, null);
  assert.equal(await packSealSeat({ ...seen, photoPath: null }, { mode: "shadow" }, counted, opts).shadow, null);
  assert.equal(calls, 0);
});

test("decide mode still uses the rule: no model acts on a handover", async () => {
  const got = packSealSeat({ ...seen, mode: "must", check: null }, { mode: "decide" }, adv({ bag: "open", confidence: 0.8 }), opts);
  assert.deepEqual(got.decision, packHandover({ ...seen, mode: "must", check: null }, PACK_PHOTO_PARAMS));
  await got.shadow;
});

test("a bag word off the list is a bad reply", async () => {
  assert.deepEqual((await packSealSeat(seen, { mode: "shadow" }, adv({ bag: "torn", confidence: 0.9 }), opts).shadow)?.chose, { status: "bad_reply" });
  assert.deepEqual((await packSealSeat(seen, { mode: "shadow" }, adv({ bag: "open", confidence: 1.5 }), opts).shadow)?.chose, { status: "bad_reply" });
});
