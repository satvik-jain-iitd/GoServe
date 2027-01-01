// L1: the lost_demand line on a kitchen decline (docs/ai-plan/sql/A1/005_lost_demand_on_decline.sql). A source read only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../../../docs/ai-plan/sql/A1/005_lost_demand_on_decline.sql", import.meta.url), "utf8");
const code = sql.split("\n").filter((l) => !l.startsWith("--")).join("\n");

test("not applied, test server only, with a rollback at the end", () => {
  assert.match(sql.split("\n").slice(0, 3).join("\n"), /Not applied[\s\S]*Test server only/);
  assert.match(sql, /-- undo \(rollback\):[\s\S]*drop trigger if exists lost_demand_on_decline_t on orders;[\s\S]*drop column if exists order_id;\s*$/);
});

test("the kitchen's cancel writes the line once; the reason only sets its kind", () => {
  assert.match(code, /after update of status on orders[\s\S]*new\.status = 'cancelled' and old\.status is distinct from 'cancelled' and new\.cancelled_by = 'kitchen'/);
  assert.match(code, /create unique index if not exists lost_demand_one_per_order on lost_demand \(order_id\) where order_id is not null/);
  assert.match(code, /on conflict \(order_id\) where order_id is not null do nothing/);
  assert.match(code, /after insert on stop_reasons[\s\S]*new\.by_role = 'kitchen'/);
  const reason = code.slice(code.indexOf("function lost_demand_on_kitchen_reason"));
  assert.doesNotMatch(reason.slice(0, reason.indexOf("end $$")), /insert into/i, "the reason trigger never adds a line");
});

test("the mapping, the stage and the never-block guard", () => {
  assert.match(code, /when 'dish_finished' then 'sold_out' when 'closing' then 'kitchen_closed' else 'too_busy'/);
  assert.match(code, /'place',/);
  assert.equal((code.match(/exception when others then null;/g) ?? []).length, 2);
  assert.equal((code.match(/security definer set search_path = public/g) ?? []).length, 2);
  assert.doesNotMatch(code, /\b(name|phone|address|lat|lng)\b/, "ids and numbers only");
});
