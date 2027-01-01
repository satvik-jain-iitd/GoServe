// Story #895: a hung check must fail on its own, and the browsers come from the image that matches the lock file, not from apt on the runner.
// The text of ci.yml is the proof, as in deploy-env.test.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const text = readFileSync(new URL("../../../.github/workflows/ci.yml", import.meta.url), "utf8");
const jobsOf = (t: string) => Object.fromEntries([...t.split(/^jobs:\n/m)[1].matchAll(/^  ([a-z]+):\n((?:(?:    .*|)\n?)*)/gm)].map((m) => [m[1], m[2]]));
const jobs = jobsOf(text);
// Issue 1978: Boards and Regression run by hand, in reports.yml, not on every push.
const reports = readFileSync(new URL("../../../.github/workflows/reports.yml", import.meta.url), "utf8");
const reportJobs = jobsOf(reports);
const lockVersion = (dir: string): string => JSON.parse(readFileSync(new URL(`../../../${dir}/package-lock.json`, import.meta.url), "utf8")).packages["node_modules/@playwright/test"].version;

describe("ci.yml (story #895)", () => {
  it("has the look (24 Dec 2026) and the DB job (story 1863); Boards and Regression are in reports.yml (issue 1978)", () => {
    expect(Object.keys(jobs).sort()).toEqual(["app", "browser", "db", "gate", "guard", "site"]);
    expect(Object.keys(reportJobs).sort()).toEqual(["boards", "regression"]);
    expect(reports).toMatch(/^on:\n  workflow_dispatch:\n\n/m);   // owner, 24 Dec 2026: no suite starts by itself
  });
  it("jobs.app keeps the name the repo ruleset requires (App (typecheck, unit, e2e, build))", () => expect(jobs.app).toMatch(/^    name: App \(typecheck, unit, e2e, build\)$/m));
  it("every change is held against the locked design; the whole browser suite runs only when the owner presses the button (owner, 24 Dec 2026)", () => {
    expect(jobs.browser).toContain("bash ../scripts/screens.sh --check");   // story 2058: the same suite, through the one command
    expect(readFileSync(new URL("../../../scripts/screens.sh", import.meta.url), "utf8")).toContain("playwright test -c playwright.locked.config.ts");
    expect(text).not.toContain("test:e2e -- ");
    expect(jobs.app).not.toContain("test:e2e");
    const suite = readFileSync(new URL("../../../.github/workflows/release-suite.yml", import.meta.url), "utf8"), script = readFileSync(new URL("../../../scripts/suite.sh", import.meta.url), "utf8");
    expect(suite).toMatch(/^on:\n  workflow_dispatch:\n/m);
    expect(suite).not.toMatch(/^  (?:schedule|push|pull_request|workflow_run)\b/m);
    expect(suite).not.toMatch(/\bsecrets\./);
    const shards = (suite.match(/shard: \[([^\]]+)\]/)?.[1] ?? "").split(",").map((n) => Number(n.trim()));
    expect(shards, "the list is 1 to N in order").toEqual(shards.map((_, i) => i + 1));
    expect(suite).toContain(`SHARD: "\${{ matrix.shard }}/${shards.length}"`);
    for (const part of ["fast db city", "browser", "looks", "shell", "report"]) expect(suite).toContain(`scripts/suite.sh ${part}`);
    for (const part of ["fast", "db", "city", "browser", "looks", "shell", "report"]) expect(script).toMatch(new RegExp(`^${part}\\(\\) \\{`, "m"));
  });
  it("the gate waits for the look and reads its result", () => {
    expect(jobs.gate).toMatch(/needs: \[site, app, browser, guard, db\]/);   // story 1863: the DB job is in the gate
    expect(jobs.gate).toContain("needs.browser.result");
    expect(jobs.gate).toContain("needs.db.result");
    expect(jobs.gate).toContain("successsuccesssuccesssuccesssuccess");
  });
  it("the regression job is report only: failures are a warning, and the gate does not wait for it (story #1178)", () => {
    expect(reportJobs.regression).toMatch(/npm run test:regression \|\| echo "::warning::/);
    expect(jobs.gate).not.toMatch(/regression/);
  });
  it("the board-match job is report only: mismatches are a warning, the check stays green, and the gate does not wait for it (story #1168)", () => {
    expect(reportJobs.boards).toMatch(/npm run test:boards \|\| echo "::warning::/);
    expect(jobs.gate).not.toMatch(/boards/);
  });
  it("every job has a timeout-minutes, so a hung step is cancelled and the check fails", () => {
    for (const [name, body] of Object.entries(jobs)) expect(body, name).toMatch(/^ {4}timeout-minutes: \d+$/m);
  });
  it("uses the agreed limits: Site 15, App 30, the look 20, Guard 10", () => {
    expect(jobs.site).toMatch(/timeout-minutes: 15$/m);
    expect(jobs.app).toMatch(/timeout-minutes: 30$/m);   // story 1634: was 20; the App job was cancelled by the old limit (run 44450204797)
    expect(jobs.browser).toMatch(/timeout-minutes: 20$/m);
    expect(jobs.guard).toMatch(/timeout-minutes: 10$/m);
  });
  it("runs Site and App in the Playwright image of the version in their package-lock, and no job installs browsers with apt", () => {
    for (const [name, dir] of [["site", "site"], ["app", "app"], ["browser", "app"]] as const) expect(jobs[name], name).toContain(`image: mcr.microsoft.com/playwright:v${lockVersion(dir)}-noble`);
    expect(text).not.toContain("playwright install");
  });
  it("the DB job gives the empty database the rows dev has by hand, after the replay and before the tests (story 1877)", () => {
    const fixtures = jobs.db.indexOf("-f scripts/db_replay/fixtures.sql");
    expect(fixtures).toBeGreaterThan(jobs.db.indexOf("Apply every migration"));
    expect(fixtures).toBeLessThan(jobs.db.indexOf("Database tests"));
  });
  // Story 1891 (owner, 1 Dec 2026): a layer PR into a train/* branch runs the fast jobs only; the train's own PR into dev runs everything.
  const TRAIN_ONLY = "if: ${{ !startsWith(github.base_ref, 'train/') }}";
  it("a PR with base train/x skips the look and the App job's browser steps (story 1891)", () => {
    for (const name of ["browser"]) expect(jobs[name], name).toContain(`\n    ${TRAIN_ONLY}`);
    const step = (title: string) => jobs.app.split(/^      - /m).find((s) => s.includes(title)) ?? "";
    for (const title of ["The Bill with offers off"]) expect(step(title), title).toContain(TRAIN_ONLY);
    for (const title of ["Type check", "Unit tests"]) expect(step(title), title).not.toContain("'train/'");
    for (const name of ["site", "guard", "db"]) expect(jobs[name], name).not.toContain("'train/'");
  });
  it("a PR with base dev runs every job: the gate lets a skipped look pass only when the base is train/* (story 1891)", () => {
    expect(jobs.gate).toContain("startsWith(github.base_ref, 'train/')");
    expect(jobs.gate).toMatch(/needs\.browser\.result[\s\S]*skipped[\s\S]*\$TO_TRAIN/);
  });
});
