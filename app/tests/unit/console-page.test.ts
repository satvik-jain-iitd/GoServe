// #944: the demo console page is a test-build page. 24 Dec 2026 (owner: our colours, guidelines and tools are the company's own; nobody takes them out of the app):
// the style guide is too, and the health page is gone (CR-0153). A release build has neither their addresses nor their code, and nothing in it carries our notes.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const PAGES = ["console", "styleguide"], GONE = ["health"];   // health: CR-0153
const build = (flag: string | undefined) => {
  const out = mkdtempSync(join(tmpdir(), "gs-build-"));
  const env = { ...process.env, NODE_ENV: "production", VITE_STYLEGUIDE: flag };   // as the deploy builds it
  if (flag === undefined) delete env.VITE_STYLEGUIDE;
  execFileSync("npx", ["vite", "build", "--outDir", out, "--emptyOutDir"], { env, stdio: "ignore" });
  return out;
};
const texts = (dir: string): [string, string][] => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.(html|js|css|json|webmanifest)$/.test(f)).map((f) => [f, readFileSync(join(dir, f), "utf8")]);

describe("a release build", () => {
  let out = "", files: [string, string][] = [];
  beforeAll(() => { out = build(undefined); files = texts(out); }, 180_000);
  afterAll(() => rmSync(out, { recursive: true, force: true }));
  it("has no page of ours: console, health, style guide", () => {
    for (const p of [...PAGES, ...GONE]) expect(existsSync(join(out, p, "index.html")), p).toBe(false);
  });
  it("does not carry their code either: every part on one page is our design system, ready to copy", () => {
    for (const [f, s] of files) for (const word of ["Styleguide", "/styleguide/", "Jev is switched off"]) expect(s.includes(word), `${f}: ${word}`).toBe(false);
  });
  it("carries none of our notes: no story numbers, no comments in the pages or the alert worker", () => {
    for (const [f, s] of files) {
      expect(s, f).not.toMatch(/[Ss]tory #?\d{2,}/);
      if (f.endsWith(".html")) expect(s, f).not.toContain("<!--");
    }
    expect(readFileSync(join(out, "push-sw.js"), "utf8")).not.toMatch(/^\s*\/\//m);
  });
  it("names no code store: no link to GitHub, no source maps", () => {
    for (const [f, s] of files) { expect(s, f).not.toMatch(/api\.github\.com|github\.com\/[\w-]+\/goserve/i); expect(s, f).not.toContain("sourceMappingURL"); }
    expect(files.some(([f]) => f.endsWith(".map"))).toBe(false);
  });
  it("the alert worker still has its handlers", () => {
    const s = readFileSync(join(out, "push-sw.js"), "utf8");
    for (const w of ["push", "notificationclick", "showNotification", "getNotifications"]) expect(s).toContain(w);
  });
});

describe("the test build (VITE_STYLEGUIDE=1)", () => {
  it("has both, and the health page is in no build", () => {
    const out = build("1");
    try { for (const p of PAGES) expect(existsSync(join(out, p, "index.html")), p).toBe(true); for (const p of GONE) expect(existsSync(join(out, p)), p).toBe(false); } finally { rmSync(out, { recursive: true, force: true }); }
  }, 180_000);
});
