import { test } from "node:test";
import assert from "node:assert/strict";
import { LAWYER_QUESTIONS_V1, lawyerPack } from "./lawyerPack";
import { KEEP_LIST_V1 } from "./keepList";

const HEADER = "| Id | What | Whose | Purpose | Keep | On delete | Status |";

test("the pack is a table with one row per rule", () => {
  const lines = lawyerPack(KEEP_LIST_V1).split("\n");
  assert.ok(lines.includes(HEADER));
  assert.equal(lines.filter((l) => l.startsWith("| K")).length, KEEP_LIST_V1.rules.length);
  const k03 = lines.find((l) => l.startsWith("| K03 |"))!;
  assert.ok(k03.includes("rider") && k03.includes("30 days") && k03.includes("delete") && k03.includes("today"));
});

test("the five questions are on top", () => {
  const t = lawyerPack(KEEP_LIST_V1);
  assert.deepEqual(LAWYER_QUESTIONS_V1.map((q) => q.id), ["Q1", "Q2", "Q3", "Q4", "Q5"]);
  assert.ok(t.indexOf("Q1") < t.indexOf("Q5") && t.indexOf("Q5") < t.indexOf("| Id |"));
  assert.ok(LAWYER_QUESTIONS_V1[0]!.text.includes("Rule 8(3)"));
  for (const q of LAWYER_QUESTIONS_V1) assert.ok(t.includes(q.text), q.id);
});

test("a checked rule leaves the open line", () => {
  const list = { ...KEEP_LIST_V1, rules: KEEP_LIST_V1.rules.map((r) => (r.id === "K03" ? { ...r, lawyer: "yes" as const } : r)) };
  const lines = lawyerPack(list).split("\n");
  assert.ok(lines.find((l) => l.startsWith("| K03 |"))!.includes("checked"));
  const open = lines.find((l) => l.startsWith("Rules still open:"))!;
  assert.ok(!open.includes("K03"));
  assert.ok(open.includes("K01") && open.includes("K27"));
});

test("the first line warns", () => {
  assert.match(lawyerPack(KEEP_LIST_V1).split("\n")[0]!, /not legal advice/);
});

test("every row of list v1 says open, and the printed file is the pack", async () => {
  const t = lawyerPack(KEEP_LIST_V1);
  for (const l of t.split("\n").filter((x) => x.startsWith("| K"))) assert.ok(l.endsWith(", open |"), l);
  const { readFileSync } = await import("node:fs");
  const file = readFileSync(new URL("../../../docs/ai-plan/F6_lawyer_pack.md", import.meta.url), "utf8");
  assert.equal(file, t, "run the print command at the top of lawyerPack.ts again");
});
