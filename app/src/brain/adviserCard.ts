// F4-S07: every model writes its five numbers before it may sit beside a rule (architecture-brief.md section 4).

export type AdviserCard = {
  adviser: string;                 // "<name>@<version>"
  expected_output_format: string;
  max_latency_ms: number;
  min_quality_score: number;       // 0 to 1, on the golden set
  cost_cap_per_call: number;       // US dollars
  deterministic_fallback: string;
};

const ADVISER_CARD_FIELDS: readonly (keyof AdviserCard)[] = [
  "adviser", "expected_output_format", "max_latency_ms", "min_quality_score", "cost_cap_per_call", "deterministic_fallback",
];

/** Checks the fields in the order of the type. The first problem wins. */
export function adviserCardCheck(card: Partial<AdviserCard>): { ok: true } | { ok: false; why: string } {
  for (const f of ADVISER_CARD_FIELDS) {
    const v = card[f];
    const there = typeof v === "string" ? v.trim() !== "" : typeof v === "number" && Number.isFinite(v);
    if (!there) return { ok: false, why: `missing: ${f}` };
    if (f === "max_latency_ms" && !((v as number) > 0)) return { ok: false, why: "max_latency_ms must be above 0" };
    if (f === "min_quality_score" && ((v as number) < 0 || (v as number) > 1)) return { ok: false, why: "min_quality_score must be 0 to 1" };
    if (f === "cost_cap_per_call" && (v as number) < 0) return { ok: false, why: "cost_cap_per_call must be 0 or more" };
  }
  return { ok: true };
}
