// The lawyer pack: the keep list as one markdown page, with the open questions on top (F6).
// Print it (F6-S18), from the repo root:
// npx tsx -e 'import { lawyerPack } from "./packages/brain/src/lawyerPack"; import { KEEP_LIST_V1 } from "./packages/brain/src/keepList"; process.stdout.write(lawyerPack(KEEP_LIST_V1))' > docs/ai-plan/F6_lawyer_pack.md
import type { KeepList } from "./keepRule";
import { noticeHowLong } from "./notice";
import { PURPOSES_V1, purposeOf, type Purposes } from "./purposes";

export const LAWYER_QUESTIONS_V1: readonly { id: "Q1" | "Q2" | "Q3" | "Q4" | "Q5"; text: string }[] = Object.freeze([
  { id: "Q1", text: "The one-year keep of Rule 8(3) against our hard delete." },
  { id: "Q2", text: "May an order stay with the name taken off?" },
  { id: "Q3", text: "May a ride summary with no position stay after 30 days?" },
  { id: "Q4", text: "Does learning from name-off orders (P4) need its own yes?" },
  { id: "Q5", text: "Is a rider's place history worker data, with other rules?" },
]);

export function lawyerPack(list: KeepList, purposes: Purposes = PURPOSES_V1): string {
  const open = list.rules.filter((r) => r.lawyer === "open").map((r) => r.id);
  const rows = list.rules.map((r) => {
    const status = r.lawyer === "yes" ? "checked" : r.lawyer === "changed" ? "changed" : `${r.status}, open`;
    const purpose = `${r.purpose} ${purposeOf(r.purpose, purposes)?.name ?? ""}`.trim();
    const keep = r.keepDays === undefined ? "" : noticeHowLong(r.keepDays);
    return `| ${r.id} | ${r.store}: ${r.what} | ${r.whose} | ${purpose} | ${keep} | ${r.onAccountDelete} | ${status} |`;
  });
  return [
    `This list (${list.version}) is not legal advice. Every rule marked open waits for the lawyer.`,
    "",
    "## Open questions",
    "",
    ...LAWYER_QUESTIONS_V1.map((q) => `- ${q.id}: ${q.text}`),
    "",
    `Rules still open: ${open.join(", ")}`,
    "",
    "## The keep list",
    "",
    "| Id | What | Whose | Purpose | Keep | On delete | Status |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
}
