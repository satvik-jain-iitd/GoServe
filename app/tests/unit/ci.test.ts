// Story #895: a hung check must fail on its own, and the browsers come from the image that matches the lock file, not from apt on the runner.
// The text of ci.yml is the proof, as in deploy-env.test.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const text = readFileSync(new URL("../../../.github/workflows/ci.yml", import.meta.url), "utf8");
const jobs = Object.fromEntries([...text.split(/^jobs:\n/m)[1].matchAll(/^  ([a-z]+):\n((?:(?:    .*|)\n?)*)/gm)].map((m) => [m[1], m[2]]));
const lockVersion = (dir: string): string => JSON.parse(readFileSync(new URL(`../../../${dir}/package-lock.json`, import.meta.url), "utf8")).packages["node_modules/@playwright/test"].version;

describe("ci.yml (story #895)", () => {
  it("has the board-match job (story 1168), the regression job (story 1178), the browser shards (story 1641) and the DB job (story 1863)", () => expect(Object.keys(jobs).sort()).toEqual(["app", "boards", "browser", "db", "gate", "guard", "regression", "site"]));
  it("jobs.app keeps the name the repo ruleset requires (App (typecheck, unit, e2e, build))", () => expect(jobs.app).toMatch(/^    name: App \(typecheck, unit, e2e, build\)$/m));
  it("the browser e2e tests run in parallel shards, and the App job keeps only the unit and screen checks (story 1641)", () => {
    expect(jobs.browser).toMatch(/^ {6}fail-fast: false$/m);
    const shards = (jobs.browser.match(/^ {8}shard: \[([^\]]+)\]$/m)?.[1] ?? "").split(",").map((n) => Number(n.trim()));
    expect(shards.length, "a shard list of 2 or more").toBeGreaterThanOrEqual(2);
    expect(shards, "the list is 1 to N in order").toEqual(shards.map((_, i) => i + 1));
    expect(jobs.browser).toContain("--shard=${{ matrix.shard }}/${{ strategy.job-total }}");
    expect(jobs.app).not.toContain("test:e2e");
    expect(jobs.app).toContain("screens.sh --check");
  });
  it("the gate waits for the browser shards and reads their result (story 1641)", () => {
    expect(jobs.gate).toMatch(/needs: \[site, app, browser, guard, db\]/);   // story 1863: the DB job is in the gate
    expect(jobs.gate).toContain("needs.browser.result");
    expect(jobs.gate).toContain("needs.db.result");
    expect(jobs.gate).toContain("successsuccesssuccesssuccesssuccess");
  });
  it("the regression job is report only: failures are a warning, and the gate does not wait for it (story #1178)", () => {
    expect(jobs.regression).toMatch(/npm run test:regression \|\| echo "::warning::/);
    expect(jobs.gate).not.toMatch(/regression/);
  });
  it("the board-match job is report only: mismatches are a warning, the check stays green, and the gate does not wait for it (story #1168)", () => {
    expect(jobs.boards).toMatch(/npm run test:boards \|\| echo "::warning::/);
    expect(jobs.gate).not.toMatch(/boards/);
  });
  it("every job has a timeout-minutes, so a hung step is cancelled and the check fails", () => {
    for (const [name, body] of Object.entries(jobs)) expect(body, name).toMatch(/^ {4}timeout-minutes: \d+$/m);
  });
  it("uses the agreed limits: Site 15, App 30, Browser 20 (per shard, story 1641), Guard 10", () => {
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
  it("a PR with base train/x skips the browser shards, Regression, Boards and the App job's browser steps (story 1891)", () => {
    for (const name of ["browser", "regression", "boards"]) expect(jobs[name], name).toContain(`\n    ${TRAIN_ONLY}`);
    const step = (title: string) => jobs.app.split(/^      - /m).find((s) => s.includes(title)) ?? "";
    for (const title of ["The Bill with offers off", "Screens (the render gate, once)"]) expect(step(title), title).toContain(TRAIN_ONLY);
    for (const title of ["Type check", "Unit tests"]) expect(step(title), title).not.toContain("'train/'");
    for (const name of ["site", "guard", "db"]) expect(jobs[name], name).not.toContain("'train/'");
  });
  it("a PR with base dev runs every job: the gate lets a skipped browser shard pass only when the base is train/* (story 1891)", () => {
    expect(jobs.gate).toContain("startsWith(github.base_ref, 'train/')");
    expect(jobs.gate).toMatch(/needs\.browser\.result[\s\S]*skipped[\s\S]*\$TO_TRAIN/);
  });
});
