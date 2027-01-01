// 24 Dec 2026 (system design review): the page's rules are enforced, and made by the build from what it really has.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let out = "", rules: Record<string, string[]> = {}, all = "";
beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), "gs-headers-"));
  const env = { ...process.env, NODE_ENV: "production", VITE_SUPABASE_URL: "https://live.supabase.co", VITE_SUPABASE_ANON_KEY: "anon", VITE_MAP_TILES: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", VITE_SIM_URL: "https://hooks.test/webhook/a", VITE_ENGINE_URL: "" };
  execFileSync("npx", ["vite", "build", "--outDir", out, "--emptyOutDir"], { env, stdio: "ignore" });
  all = readFileSync(join(out, "_headers"), "utf8");
  rules = Object.fromEntries(all.match(/Content-Security-Policy: (.*)/)![1].split("; ").map((r) => { const [k, ...v] = r.split(" "); return [k, v]; }));
}, 60_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("the page's rules", () => {
  it("are enforced for every address, with the plain ones beside them", () => {
    expect(all).toMatch(/^\/\*\n/);
    expect(all).not.toContain("Report-Only");
    for (const h of ["X-Content-Type-Options: nosniff", "X-Frame-Options: DENY", "Referrer-Policy: strict-origin-when-cross-origin", "Strict-Transport-Security: max-age=31536000"]) expect(all).toContain(`  ${h}\n`);
  });
  it("let run only our own files and the scripts that stand in our own pages, each by its mark", () => {
    expect(rules["script-src"]).toContain("'self'");
    expect(rules["script-src"].filter((r) => r !== "https://checkout.razorpay.com").join(" ")).not.toMatch(/unsafe|https?:|\*/);   // CR-0076: one house from outside, the payment company, by its full name
    const pages = readdirSync(out, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(5);
    for (const f of pages) for (const m of readFileSync(join(out, f), "utf8").matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g))
      expect(rules["script-src"], f).toContain(`'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  });
  it("let the page speak only to this build's own server, its map, its staff webhook and the payment company", () => {
    expect(rules["connect-src"]).toEqual(["'self'", "https://live.supabase.co", "wss://live.supabase.co", "https://tile.openstreetmap.org", "https://nominatim.openstreetmap.org", "https://hooks.test", "https://api.razorpay.com", "https://lumberjack.razorpay.com"]);
    expect(rules["img-src"]).toEqual(["'self'", "data:", "blob:", "https:"]);
    expect([rules["frame-src"], rules["form-action"]]).toEqual([["https://checkout.razorpay.com", "https://api.razorpay.com"], ["'self'", "https://api.razorpay.com"]]);
    expect([rules["object-src"], rules["frame-ancestors"], rules["base-uri"]]).toEqual([["'none'"], ["'none'"], ["'self'"]]);
  });
});
