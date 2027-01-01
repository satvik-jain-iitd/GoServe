// F4-S02: ask the adviser beside the rule, with a time limit. Never throws; the status says why an answer is not usable.
// Web origin/main d7bd1305: ops/n8n/order/code/decide_result.js:7-24 (in time, in shape, confident enough); architecture.md 5.2.
import type { Adviser, ShadowChose, ShadowSlot, ShadowStatus } from "./adviser";
import { seatSeenCheck } from "./seatGuard";

const TIMEOUT: unique symbol = Symbol("timeout");

/**
 * Callers pass SHADOW_PARAMS.maxMs and minConfidence (F4-S23) and DIARY_GUARD_PARAMS.refusedWords.
 * Brain reads no timer, so the wait comes in as `sleep` (as in fakeAdviser).
 * ponytail: the losing sleep is not cleared; it ends by itself after maxMs. Pass a cancel if that ever matters.
 */
export async function shadowOf<S, C>(
  seen: S,
  adviser: Adviser<S, C>,
  opts: { maxMs: number; minConfidence: number; clock: () => number; sleep: (ms: number) => Promise<void>; valid: (c: C) => boolean; personalKeys: readonly string[] },
): Promise<ShadowSlot<C>> {
  const slot = (status: ShadowStatus, ms: number, got?: C): ShadowSlot<C> =>
    ({ adviser: adviser.name, version: adviser.version, chose: { ...got, status } as ShadowChose<C>, ms });
  if (!seatSeenCheck(seen, opts.personalKeys).ok) return slot("refused", 0);
  const start = opts.clock();
  let got: C | null | typeof TIMEOUT;
  try {
    got = await Promise.race<C | null | typeof TIMEOUT>([adviser.advise(seen), opts.sleep(opts.maxMs).then(() => TIMEOUT)]);
  } catch {
    return slot("error", opts.clock() - start);
  }
  const ms = opts.clock() - start;
  if (got === TIMEOUT) return slot("timeout", ms);
  if (got === null || got === undefined) return slot("no_answer", ms);
  let ok: boolean;
  try { ok = opts.valid(got); } catch { ok = false; }
  if (!ok) return slot("bad_reply", ms);
  const confidence = (got as { confidence?: unknown }).confidence;
  const low = typeof confidence === "number" && confidence < opts.minConfidence;
  return slot(low ? "low_confidence" : "ok", ms, got);
}
