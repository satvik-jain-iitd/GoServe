// 3-S16: the fixed promise decides; the learned p80 promise only watches beside it (F4-S02 shadowOf).
// This is what runs when the promise seat's mode is shadow (reading the mode is F4-S04's).
// The customer's number is always the fixed one, so it never changes until the owner says yes.
import type { Adviser, ShadowSlot } from "./adviser";
import type { PromiseChose, PromiseParams } from "./promise.params";
import { PROMISE_P80_CARD, promiseP80Adviser } from "./promiseAdviser";
import { promiseFixed } from "./promiseFixed";
import type { PromiseP80Seen } from "./promiseP80Seen";
import { shadowOf } from "./shadow";

/** Keys a promise seen must never carry. */
export const PROMISE_SHADOW_PERSONAL_KEYS: readonly string[] = Object.freeze(["name", "phone", "address", "lat", "lng"]);

/** Brain reads no timer, so `clock` and `sleep` come in. Never null: seen came from promiseP80Seen, which checked now. */
export async function promiseWithShadow(
  seen: PromiseP80Seen,
  params: PromiseParams,
  clock: () => number,
  sleep: (ms: number) => Promise<void>,
  adviser: Adviser<PromiseP80Seen, PromiseChose> = promiseP80Adviser,
): Promise<{ chose: PromiseChose; ruleVersion: string; shadow: ShadowSlot<PromiseChose> }> {
  const rule = promiseFixed({ now: seen.now }, params) as { chose: PromiseChose; ruleVersion: string };
  const shadow = await shadowOf(seen, adviser, {
    maxMs: PROMISE_P80_CARD.max_latency_ms, minConfidence: 0 /* the p80 gives no confidence */, clock, sleep,
    valid: (c) => c.promisedMin >= params.floorMin && c.promisedMin <= params.capMin,
    personalKeys: PROMISE_SHADOW_PERSONAL_KEYS,
  });
  return { ...rule, shadow };
}
