// Story #1342: the Play app is signed by Google (Play App Signing), so assetlinks.json must list both the upload key and the Play App Signing key for the customer app,
// or the installed app shows a browser bar. The other apps are untouched.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const links = JSON.parse(readFileSync("public/.well-known/assetlinks.json", "utf8")) as { target: { package_name: string; sha256_cert_fingerprints: string[] } }[];
const of = (pkg: string) => links.find((l) => l.target.package_name === pkg)!.target.sha256_cert_fingerprints;

describe("assetlinks.json", () => {
  it("S1 the customer app lists exactly the upload key and the Play App Signing key", () => {
    expect(of("in.goserve.customer")).toEqual([
      "A7:4F:E2:AC:28:84:A3:62:85:D4:54:28:53:83:99:FD:B0:D7:0F:94:54:BE:14:D7:B7:47:9F:64:F2:BE:91:34",
      "7B:0C:09:94:04:07:59:D6:C6:17:A2:2B:CC:C8:5E:AD:0C:FC:C6:64:10:D6:5E:B9:C5:94:22:9A:0B:39:80:4A",
    ]);
  });
  it("S2 every fingerprint is 32 hex bytes with colons", () => {
    for (const f of of("in.goserve.customer")) expect(f).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });
  it("S3 the other role apps are unchanged (no fingerprint yet)", () => {
    for (const pkg of ["in.goserve.kitchen", "in.goserve.rider", "in.goserve.admin"]) expect(of(pkg)).toEqual([]);
  });
});

// Story #1997: the dev site (goserve-app-dev.vercel.app) also trusts the debug key of the shell, so the emulator app is a true TWA there and a shell fix can be
// proved on the Mac. The prod file above does not change; the dev deploy puts assetlinks.dev.json in its place (deploy-dev.yml).
describe("assetlinks.dev.json (dev site only)", () => {
  const DEBUG = "5A:4F:9D:3B:93:0F:DA:0A:14:71:66:93:20:1C:BD:84:BD:34:CD:E7:02:DC:04:87:50:04:83:AD:10:A5:E4:E8";
  const dev = JSON.parse(readFileSync("assetlinks.dev.json", "utf8")) as typeof links;
  it("S4 is the prod file plus the debug key on the customer app, nothing else", () => {
    const want = structuredClone(links);
    want.find((l) => l.target.package_name === "in.goserve.customer")!.target.sha256_cert_fingerprints.push(DEBUG);
    expect(dev).toEqual(want);
  });
  it("S5 only the dev deploy copies it over the prod file", () => {
    const dir = "../.github/workflows/";
    const copy = "cp app/assetlinks.dev.json .vercel/output/static/.well-known/assetlinks.json";
    expect(readFileSync(dir + "deploy-dev.yml", "utf8")).toContain(copy);
    for (const wf of readdirSync(dir).filter((f) => f !== "deploy-dev.yml")) expect(readFileSync(dir + wf, "utf8")).not.toContain("assetlinks.dev");
  });
});
