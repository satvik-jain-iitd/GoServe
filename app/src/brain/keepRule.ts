// One keep rule: one kind of kept data, why we keep it, and for how long (F6).
// Shape borrowed from fideslang: purpose = its data use, whose = its data subject.

export type KeepWhose = "customer" | "rider" | "any" | "none";
export type KeepOnDelete = "delete" | "name_off" | "keep";
export type KeepStatus = "today" | "proposed";
export type KeepLawyer = "open" | "yes" | "changed";
export type KeepSeenIn = "purge_list" | "new_in_plan" | "outside_purge";

export type KeepRule = {
  id: string;
  store: string;
  columns?: readonly string[];
  what: string;
  notice?: string;
  whose: KeepWhose;
  personal: boolean;
  purpose: string;
  keepDays?: number | "until_account_delete";
  onAccountDelete: KeepOnDelete;
  status: KeepStatus;
  lawyer: KeepLawyer;
  seenIn: KeepSeenIn;
  owner: string;
};

export type KeepList = { version: string; rules: readonly KeepRule[] };

const KEEP_ON_DELETE_WORDS: readonly string[] = ["delete", "name_off", "keep"];

export function keepRuleProblems(rule: KeepRule): string[] {
  const out: string[] = [];
  if (!rule.purpose || rule.purpose.trim() === "") out.push("purpose_missing");
  const k = rule.keepDays;
  const keepOk = k === "until_account_delete" || (typeof k === "number" && Number.isInteger(k) && k >= 1);
  if (rule.personal && !keepOk) out.push("keep_time_missing");
  if (!KEEP_ON_DELETE_WORDS.includes(rule.onAccountDelete)) out.push("on_delete_unknown");
  return out;
}

export function keepListProblems(list: KeepList): string[] {
  const out: string[] = [];
  const count = new Map<string, number>();
  for (const r of list.rules) {
    for (const p of keepRuleProblems(r)) out.push(`${r.id}:${p}`);
    count.set(r.id, (count.get(r.id) ?? 0) + 1);
  }
  for (const [id, n] of count) if (n > 1) out.push(`id_twice:${id}`);
  return out;
}
