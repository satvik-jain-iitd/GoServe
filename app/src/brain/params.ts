// F2-S02: every params object names its rule and its settings version, as "<rule>@<n>".
// Web origin/main d7bd1305: the params table keeps key, value, version; a change is a new row with version + 1
// (app/supabase/migrations/0001_schema.sql, 0033_nearest_first.sql).

/** Every params object has a version, and is frozen. More fields are the idea's own numbers. */
export type Params = Readonly<{ version: string }>;

/** "<rule name>@<number>", for example "ready_time_median@1". */
export const PARAMS_VERSION = /^[a-z][a-z0-9_]*@[0-9]+$/;

const RULE_NAME = /^[a-z][a-z0-9_]*$/;

/** Makes "<rule>@<n>". A missing or odd n is refused; it never falls back to 1. */
export function paramsVersion(
  rule: string,
  n: unknown,
): { version: string } | { refused: "params_version_missing" | "bad_rule_name" } {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return { refused: "params_version_missing" };
  if (!RULE_NAME.test(rule)) return { refused: "bad_rule_name" };
  return { version: `${rule}@${n}` };
}

/** Reads "<rule>@<n>" back. "@unknown" is only for lines read from the old log. */
export function versionParts(version: string): { rule: string; n: number | "unknown" } | null {
  const m = /^([a-z][a-z0-9_]*)@([0-9]+|unknown)$/.exec(version);
  if (!m) return null;
  return { rule: m[1], n: m[2] === "unknown" ? "unknown" : Number(m[2]) };
}
