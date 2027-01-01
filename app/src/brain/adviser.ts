// F4-S01: the adviser seat (architecture.md 4.4). The status words are the web repo's, made general
// (platform_backend origin/main d7bd1305: ops/n8n/order/code/decide_result.js:7-24).

/** Any model, hosted or on our own box, sits in this one shape (the brief, word for word). */
export type Adviser<S, C> = { name: string; version: string; advise(seen: S): Promise<C | null> };

/** Why a shadow answer is, or is not, usable. */
export type ShadowStatus = "ok" | "low_confidence" | "timeout" | "error" | "bad_reply" | "no_answer" | "refused" | "cap";
/** What sits in line.shadow.chose: the adviser's answer plus these fields. A failed call has only `status`. */
export type ShadowChose<C> = Partial<C> & { status: ShadowStatus; confidence?: number; costUsd?: number };
/** What the shadow runner writes into a diary line's `shadow`. */
export type ShadowSlot<C> = { adviser: string; version: string; chose: ShadowChose<C>; ms: number };

/** A fake adviser for tests. Brain reads no timer, so a wait needs `sleep` passed in. */
export function fakeAdviser<C>(o: {
  name: string; version: string; answer: C | null; fail?: boolean; waitMs?: number; sleep?: (ms: number) => Promise<void>;
}): Adviser<unknown, C> {
  return {
    name: o.name,
    version: o.version,
    async advise() {
      if (o.waitMs && o.sleep) await o.sleep(o.waitMs);
      if (o.fail) throw new Error("fake_failure");
      return o.answer;
    },
  };
}
