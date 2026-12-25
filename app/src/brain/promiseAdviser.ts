// 3-S10: the learned promise as a watching adviser, with its five numbers (F4-S07 card). It only watches;
// the fixed promise decides. Thin history gives null: no view, the rule stands alone.
import type { Adviser } from "./adviser";
import type { AdviserCard } from "./adviserCard";
import { PROMISE_PARAMS, type PromiseChose } from "./promise.params";
import { promiseP80 } from "./promiseP80";
import type { PromiseP80Seen } from "./promiseP80Seen";

export const PROMISE_P80_CARD: Readonly<AdviserCard & { quality_bar: string }> = Object.freeze({
  adviser: "promise_p80@1",
  expected_output_format: "a whole number of minutes from 25 to 60 in steps of 5, or null",
  max_latency_ms: 50,
  min_quality_score: 0.9,
  cost_cap_per_call: 0,
  deterministic_fallback: "promise_fixed@1",
  quality_bar: "on-time share 0.90 or more, not below the fixed rule's, and mean early minutes at least 5 lower than the fixed rule's, on 14 pilot days for that kitchen",
});

export const promiseP80Adviser: Adviser<PromiseP80Seen, PromiseChose> = Object.freeze({
  name: "promise_p80",
  version: "1",
  advise: async (seen: PromiseP80Seen) => (seen.pastMin.length < PROMISE_PARAMS.minOrders ? null : promiseP80(seen, PROMISE_PARAMS).chose),
});
