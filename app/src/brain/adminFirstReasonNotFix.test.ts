// L3: an admin save is a fix only when it corrects someone else's reason (docs/ai-plan/sql/A2/004). A source read only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(`../../../docs/ai-plan/sql/A2/${f}`, import.meta.url), "utf8");
const body = (s: string) => s.slice(s.indexOf("create or replace function"), s.indexOf("-- undo"));
const v3 = body(read("003_admin_codes_widen.sql")), v4 = body(read("004_admin_first_reason_not_fix.sql"));
const adminCodes = (s: string) => s.slice(s.indexOf("when 'admin' then array["), s.indexOf("]", s.indexOf("when 'admin' then array[")) + 1);

test("not applied, test server only, undo puts back 003", () => {
  const all = read("004_admin_first_reason_not_fix.sql");
  assert.match(all.split("\n").slice(0, 3).join("\n"), /Not applied[\s\S]*Test server only/);
  assert.match(all, /-- undo[^\n]*\n-- psql -f docs\/ai-plan\/sql\/A2\/003_admin_codes_widen\.sql\s*$/);
});

test("the new is_fix: not a fix on the admin's own cancel, unless an admin reason is already there", () => {
  assert.match(v4, /v_role = 'admin' and \(v\.cancelled_by is distinct from 'admin'\s+or exists \(select 1 from stop_reasons s where s\.order_id = v\.id and s\.by_role = 'admin'\)\)/);
  assert.match(v4, /select \* into v from orders/, "v holds cancelled_by");
});

test("the 14 admin codes, the checks and the grants are as in 003; only the insert changed", () => {
  assert.equal(adminCodes(v4), adminCodes(v3));
  assert.equal((adminCodes(v4).split("[")[1].match(/'[a-z_]+'/g) ?? []).length, 14);
  const cut = (s: string) => s.replace(/  insert into stop_reasons[\s\S]*?\);\n/, "");
  assert.equal(cut(v4), cut(v3));
});
