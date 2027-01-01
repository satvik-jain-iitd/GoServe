// F4-S06: the final pick, the only way a model reaches an order. The rule is always the fallback.
// Web origin/main d7bd1305: ops/n8n/order/code/decide_result.js:23-24 (chosen_pick, chosen_by; options.includes is the allowed check).
import type { ShadowSlot, ShadowStatus } from "./adviser";
import type { SeatMode } from "./seat";

export type FinalPickWhy = "rule_mode" | "ok" | "no_shadow" | "not_allowed" | Exclude<ShadowStatus, "ok">;

/** Only mode decide, status ok and an allowed answer let the adviser win. Its answer keeps the rule's in ruleChose (architecture.md 5.6). */
export function finalPick<C extends Record<string, unknown>>(
  mode: SeatMode,
  rule: C,
  shadow: ShadowSlot<C> | undefined,
  allowed: (c: Partial<C>) => boolean,
): { chose: Record<string, unknown>; by: "rule" | "adviser"; why: FinalPickWhy } {
  const byRule = (why: FinalPickWhy) => ({ chose: { ...rule }, by: "rule" as const, why });
  if (mode !== "decide") return byRule("rule_mode");
  if (!shadow) return byRule("no_shadow");
  const { status, confidence: _c, costUsd: _u, ...answer } = shadow.chose;
  if (status !== "ok") return byRule(status);
  if (!allowed(answer as unknown as Partial<C>)) return byRule("not_allowed");
  return { chose: { ...answer, by: "adviser", ruleChose: { ...rule } }, by: "adviser", why: "ok" };
}
