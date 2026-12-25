// F2-S04: every fault of a line, listed at once. An empty list means the line is good.
// Personal keys are diaryGuard's job (F2-S05). The save runs both.
import { DECISION_KINDS, DIARY_ISO } from "./diary";
import { versionParts } from "./params";

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isEmpty = (x: unknown) => !isObj(x) || Object.keys(x).length === 0;

export function diaryCheck(line: unknown): string[] {
  if (!isObj(line)) return ["not_a_line"];
  const out: string[] = [];
  if (typeof line.id !== "string" || !line.id) out.push("id_missing");
  if (!(DECISION_KINDS as readonly unknown[]).includes(line.kind)) out.push("unknown_kind");
  const at = typeof line.at === "string" && DIARY_ISO.test(line.at) ? line.at : null;
  if (!at) out.push("at_not_iso");
  if (!line.ruleVersion) out.push("rule_version_missing");
  else if (typeof line.ruleVersion !== "string" || !versionParts(line.ruleVersion)) out.push("rule_version_bad");
  if (isEmpty(line.seen)) out.push("seen_empty");
  if (isEmpty(line.chose)) out.push("chose_empty");
  if (line.outcomeAt !== undefined) {
    if (typeof line.outcomeAt !== "string" || !DIARY_ISO.test(line.outcomeAt)) out.push("outcome_at_not_iso");
    else if (at && Date.parse(line.outcomeAt) < Date.parse(at)) out.push("outcome_before_decision");
  }
  if (line.outcome !== undefined && line.outcomeAt === undefined) out.push("outcome_time_missing");
  return out;
}
