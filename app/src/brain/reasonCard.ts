// A2-S12: the five numbers of the reason sorter node, written before any model sits in its seat.
// When F4-S07 lands, also run its card check on this object.
export type ReasonSorterCard = Readonly<{
  version: string;
  expected_output_format: string;
  max_latency_ms: number;
  min_quality_score: Readonly<{ allRight: number; perScriptRight: number; wrongMax: number; beatRuleBy: number }>;
  cost_cap_per_call: Readonly<{ rupees: number; perDay: number }>;
  deterministic_fallback: string;
}>;

export const REASON_SORTER_CARD: ReasonSorterCard = Object.freeze({
  version: "reason_card@1",
  expected_output_format: "one code from the actor's list or 'unknown', plus a confidence from 0 to 1",
  max_latency_ms: 2000,
  min_quality_score: Object.freeze({ allRight: 0.8, perScriptRight: 0.7, wrongMax: 0.05, beatRuleBy: 0.05 }),
  cost_cap_per_call: Object.freeze({ rupees: 0.005, perDay: 200 }),
  deterministic_fallback: "the keyword rule sortReasonWords with REASON_WORDS_PARAMS (A2-S07)",
});
