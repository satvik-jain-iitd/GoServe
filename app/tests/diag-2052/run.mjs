// Story 2052, temporary. generate <appDir>: hook the locked specs of a throwaway copy. run <appDir> <outDir>: run each experiment. classify <report> <count>.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SPECS = ["you", "place", "bill", "menu", "admin", "addresses", "other-moments"];
const EIGHT = "(ai-c-you-d|ai-c-you-n|ai-c-you-s|mm-029a-d|mm-029a-n|zp-030-d|v3-007-d|v3-007-360)";
const CAPTURE = "(zp-022a-d|ai-a-menu-d|ai-a-menu-n|nt-032-dish-d|nt-032-dish-n|nt-032-told-d|nt-032-told-n|v3b-009-360|mm-009b-d|mm-009b-n|mm-009c-d|mm-009c-n)";
const only = (names) => `(^| )${names}(:|$)`;
export const PLAN = [
  { name: "n-a", mode: "n-a", grep: only(EIGHT.replace("(", "(diag-control|")), count: 9 },
  { name: "n-b", mode: "n-b", grep: only(EIGHT.replace("(", "(diag-control|")), count: 9 },
  { name: "capture", mode: "capture", grep: only(CAPTURE), count: 12 },
  { name: "r1-r1", mode: "r1", grep: only("v3-r1"), count: 3, repeat: 3 },
  { name: "r1-r2", mode: "r1", grep: only("v3-r2"), count: 1 },
];

export function classify(report, expected) {
  const results = [];
  const walk = (s) => { for (const c of s.suites ?? []) walk(c); for (const spec of s.specs ?? []) for (const t of spec.tests) results.push({ title: spec.title, ...(t.results.at(-1) ?? { status: "not run" }) }); };
  for (const s of report.suites ?? []) walk(s);
  const infra = (report.errors ?? []).map((e) => `run: ${e.message}`);
  if (results.length !== expected) infra.push(`selected ${results.length}, expected ${expected}`);
  for (const r of results) {
    const messages = (r.errors ?? []).map((e) => e.message ?? "");
    if (r.status === "passed") continue;
    if (r.status !== "failed" || !messages.length || !messages.every((m) => m.includes("expect("))) infra.push(`${r.title}: ${r.status} ${messages.join(" ").slice(0, 200)}`);
  }
  return { results: results.map((r) => ({ title: r.title, status: r.status })), infra };
}

export function generate(app) {
  if (!process.env.CI && !process.env.DIAG_COPY) throw new Error("rewrites specs: only in CI or in a copy (DIAG_COPY=1)");
  for (const name of SPECS) {
    const file = join(app, "tests/e2e/locked", `${name}.spec.ts`);
    let text = readFileSync(file, "utf8");
    if (text.includes("diag-2052/hooks")) throw new Error(`${name}: already hooked`);
    if (name === "other-moments") {
      const anchor = "return await strength(); }";
      if (text.split(anchor).length !== 2) throw new Error("reel anchor not found exactly once");
      text = text.replace(anchor, "return await diagSample(page, line, await strength()); }");
    }
    const helpers = name === "you" ? ", { open, you }" : "";
    text += `\nimport { diag, diagSample } from "../../diag-2052/hooks";\ndiag(test${helpers});\n${name === "other-moments" ? "" : "void diagSample;\n"}`;
    writeFileSync(file, text);
  }
}

function run(app, out) {
  mkdirSync(out, { recursive: true });
  const summary = [];
  for (const p of PLAN) {
    const dir = resolve(out, p.name), json = join(dir, "report.json");
    mkdirSync(dir, { recursive: true });
    const args = ["playwright", "test", "-c", "playwright.locked.config.ts", "--project=chromium", "--reporter=line,json", "--output", join(dir, "test-results"), "-g", p.grep, ...(p.repeat ? [`--repeat-each=${p.repeat}`] : [])];
    const r = spawnSync("npx", args, { cwd: app, stdio: "inherit", env: { ...process.env, CI: "1", DIAG_MODE: p.mode, DIAG_OUT: dir, LOCKED_DIR: join(dir, "locked"), PLAYWRIGHT_JSON_OUTPUT_NAME: json } });
    const got = existsSync(json) ? classify(JSON.parse(readFileSync(json, "utf8")), p.count) : { results: [], infra: ["no report"] };
    if (r.status !== 0 && r.status !== 1) got.infra.push(`playwright exit ${r.status} ${r.signal ?? ""}`);
    summary.push({ experiment: p.name, exit: r.status, ...got });
    writeFileSync(join(out, "summary.json"), JSON.stringify(summary, null, 1));
  }
  for (const s of summary) console.log(s.experiment, "exit", s.exit, "passed", s.results.filter((t) => t.status === "passed").length, "failed", s.results.filter((t) => t.status === "failed").length, "infra", s.infra.length);
  return summary.some((s) => s.infra.length) ? 2 : 0;
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === "generate") generate(a);
else if (cmd === "run") process.exitCode = run(resolve(a), resolve(b));
else if (cmd === "classify") process.exitCode = classify(JSON.parse(readFileSync(a, "utf8")), Number(b)).infra.length ? 1 : 0;
else throw new Error("generate <app> | run <app> <out> | classify <report> <count>");
