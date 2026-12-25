// F5-S06: what is missing, from the night check (F3-S12 summary, F3-S14 run). The words are drafts for the owner.
import type { BriefLine, BriefMark } from "./brief";
import type { BriefParams } from "./brief.params";
import type { HealthCheckName } from "./health";
import type { HealthRun, HealthSummary } from "./healthSummary";

export type BriefHealth = { source: "night"; run: HealthRun } | { source: "live"; summary: HealthSummary };

export const BRIEF_CHECK_WORDS: Readonly<Record<HealthCheckName, string>> = Object.freeze({
  missing_step: "A step time is missing", out_of_order: "Step times out of order", ready_at_pickup: "Ready tapped at pick-up",
  arriving_at_door: "Arriving tapped at the door", cook_too_short: "Cooking time too short", closed_without_code: "Closed without the code",
  no_pings: "No rider pings", ping_gap: "Long gap in rider pings", weak_accuracy: "Weak rider location",
  accuracy_missing: "Rider location accuracy missing", ping_jump: "Rider location jumped", no_outcome: "Decision with no outcome",
});

export function briefHealthLines(h: BriefHealth | null, p: BriefParams): BriefLine[] {
  if (h === null) return [{ text: "The night check did not run.", mark: "bad" }];
  const s = h.source === "live" ? h.summary : h.run.status === "ok" ? h.run.summary : null;
  if (s === null) return [{ text: "The night check failed.", mark: "bad" }];
  if (s.ordersChecked === 0) return [{ text: "No finished order to check.", mark: "none" }];
  const share = s.ordersClean / s.ordersChecked;
  const mark: BriefMark = share < p.cleanBad ? "bad" : share < p.cleanWatch ? "watch" : "ok";
  const out: BriefLine[] = [{ text: `${s.ordersClean} of ${s.ordersChecked} orders are clean (${Math.round(share * 100)}%).`, mark }];
  if (mark === "ok") return out;
  const top = (Object.entries(s.perCheck) as [HealthCheckName, number][])
    .filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))[0];
  if (top) out.push({ text: `Most marked: ${BRIEF_CHECK_WORDS[top[0]]} (${top[1]}).`, mark: "none" });
  return out;
}
