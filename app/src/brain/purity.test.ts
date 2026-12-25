// F1-S01: brain is pure. No file in src reads the clock or the network, or imports an app library or a Node API.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = join(__dirname);
const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));
const sources = files.filter((f) => !f.endsWith(".test.ts"));
const read = (f: string) => readFileSync(join(dir, f), "utf8");
const root = join(dir, "..", "..", "..");

const imports = (f: string) => [...read(f).matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);

test("no brain file, tests too, imports react, react-native, expo or @supabase", () => {
  for (const f of files) for (const m of imports(f)) assert.doesNotMatch(m, /^(react|react-native|expo|@supabase)/, `${f} imports ${m}`);
});

test("no brain source imports another @goserve package or a node: API", () => {
  for (const f of sources) for (const m of imports(f)) assert.doesNotMatch(m, /^(@goserve\/|node:)/, `${f} imports ${m}`);
});

test("no brain source reads the clock, chance, the network or a timer", () => {
  for (const f of sources) {
    assert.doesNotMatch(read(f), /Date\.now\(|new Date\(\)|Math\.random\(|fetch\(|setInterval\(|setTimeout\(/, f);
  }
});

test("the root test script runs brain tests, and names them exactly once", () => {
  const script: string = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts.test;
  assert.equal(script.split("packages/brain/src/*.test.ts").length - 1, 1);
});

test("the package is @goserve/brain, checks its types with tsc --noEmit, and has no dependencies", () => {
  const pkg = JSON.parse(readFileSync(join(dir, "..", "package.json"), "utf8"));
  assert.equal(pkg.name, "@goserve/brain");
  assert.equal(pkg.scripts.typecheck, "tsc --noEmit");
  assert.equal(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies }).length, 0);
});
