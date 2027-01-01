// A5-S09: the comment sorter seat card and its five numbers (F4-S07 shape). No text model is picked yet.
// Same role as A2-S12 REASON_SORTER_CARD. The card keeps one quality number, so the cap on wrong tags rides beside it as wrongMax.
import type { AdviserCard } from "./adviserCard";

export const COMMENT_SORTER_CARD: Readonly<AdviserCard & { version: string; wrongMax: number }> = Object.freeze({
  version: "comment_card@1",
  adviser: "comment-model@0",
  expected_output_format: "{ foodTags: string[], riderTags: string[], confidence?: number }",
  max_latency_ms: 800,
  min_quality_score: 0.8, // share right on the golden set
  wrongMax: 0.05,         // share wrong on the golden set, at most
  cost_cap_per_call: 0,
  deterministic_fallback: "sortComment with comment_words (A5-S06)",
});
