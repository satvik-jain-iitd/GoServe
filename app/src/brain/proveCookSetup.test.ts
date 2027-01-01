// 5-S21: the read-only proof queries for the cook set-up on the test server.
import { test } from "node:test";
import assert from "node:assert/strict";

async function proofFile(): Promise<string> {
  const { readFileSync } = await import("node:fs");
  return readFileSync(new URL("../../../docs/ai-plan/sql/5/004_prove_cook_setup.sql", import.meta.url), "utf8");
}
const checks = async () => (await proofFile()).split(/^-- check \d:/m).slice(1);

test("the head comment names 5-S21, read-only, test server only, after 001 to 003", async () => {
  const head = (await proofFile()).split("\n").slice(0, 4).join("\n");
  for (const want of [/5-S21/, /read-only/i, /test server only/i, /001_dish_cook_cards\.sql/, /003_dish_recipe_lines\.sql/]) assert.match(head, want);
});

test("as kitchen staff: a select of dish_cook_cards expects Dal Tadka with 20 a batch", async () => {
  const [staff] = await checks();
  assert.match(staff, /kitchen staff/i);
  assert.match(staff, /select[\s\S]*from dish_cook_cards/i);
  assert.match(staff, /'Dal Tadka'/);
  assert.match(staff, /-- expect: 1 row, portions_per_batch 20/);
});

test("as a customer: the same select expects 0 rows", async () => {
  const [staff, customer] = await checks();
  assert.match(customer, /customer/i);
  const sel = (s: string) => s.split("\n").slice(1).filter((l) => !l.startsWith("--")).join("\n").trim();
  assert.equal(sel(customer), sel(staff));
  assert.match(customer, /-- expect: 0 rows/);
});

test("the file writes nothing", async () => {
  const code = (await proofFile()).split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  assert.doesNotMatch(code, /\b(insert|update|delete|drop|truncate|alter|create|grant|revoke)\b/i);
});
