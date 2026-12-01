// Story 1864 layer (a), AC 5: the nightly four-role run signs in synthetic users on the DEV project only. "Prod refuses it" means the runner refuses before any call.
// Two checks: the URL's project ref and the key's own `ref` claim (decoded here, no network) must both be the dev project. Everything runs with a fake fetch.
import { describe, expect, it, vi } from "vitest";
import { DEV_REF, assertDev, cleanupNightlyUsers, nightlyEmail, refOfKey, refOfUrl, signInAs } from "../live/nightlyDev";

const PROD_REF = "vpuumnslnionplrxmqlf";
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const key = (ref: string, role = "service_role") => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ iss: "supabase", ref, role })}.sig`;
const url = (ref: string) => `https://${ref}.supabase.co`;

describe("the two refs", () => {
  it("reads the project ref from a Supabase URL and from the key's payload", () => {
    expect(refOfUrl(url(DEV_REF))).toBe(DEV_REF);
    expect(refOfKey(key(DEV_REF))).toBe(DEV_REF);
  });
  it("gives null for anything else", () => {
    for (const u of ["", "http://localhost:54321", "https://example.com", "https://x.supabase.co.evil.test"]) expect(refOfUrl(u), u).toBeNull();
    for (const k of ["", "abc", "a.b.c", `a.${b64({ no: "ref" })}.c`]) expect(refOfKey(k), k).toBeNull();
  });
});

describe("assertDev (story 1864 AC 5)", () => {
  it("accepts the dev URL with the dev service key", () => expect(() => assertDev(url(DEV_REF), key(DEV_REF))).not.toThrow());
  it("refuses the prod URL, the prod key, and a dev URL with a prod key", () => {
    expect(() => assertDev(url(PROD_REF), key(PROD_REF))).toThrow(/dev/i);
    expect(() => assertDev(url(PROD_REF), key(DEV_REF))).toThrow(/dev/i);
    expect(() => assertDev(url(DEV_REF), key(PROD_REF))).toThrow(/dev/i);
  });
  it("refuses a key that is not a service role key, a missing key and a missing URL", () => {
    expect(() => assertDev(url(DEV_REF), key(DEV_REF, "anon"))).toThrow(/service/i);
    expect(() => assertDev(url(DEV_REF), "")).toThrow();
    expect(() => assertDev("", key(DEV_REF))).toThrow();
  });
});

describe("signInAs and cleanup", () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  it("refuses prod before any network call", async () => {
    const f = vi.fn();
    await expect(signInAs("customer", { url: url(PROD_REF), key: key(PROD_REF), fetch: f as unknown as typeof fetch })).rejects.toThrow(/dev/i);
    await expect(cleanupNightlyUsers({ url: url(DEV_REF), key: key(PROD_REF), fetch: f as unknown as typeof fetch })).rejects.toThrow(/dev/i);
    expect(f).not.toHaveBeenCalled();
  });
  it("uses an address that cannot receive mail, one per role", () => {
    for (const r of ["customer", "kitchen", "rider", "rider2", "admin"] as const) expect(nightlyEmail(r)).toMatch(/^nightly-[a-z0-9]+@example\.com$/);
    expect(new Set(["customer", "kitchen", "rider", "rider2", "admin"].map((r) => nightlyEmail(r as "customer"))).size).toBe(5);
  });
  it("makes the user through the admin API marked as nightly, gives it a fresh password, and returns the session", async () => {
    const calls: { u: string; m: string; b: any }[] = [];
    const f = (async (u: string, init: RequestInit) => {
      calls.push({ u, m: init.method ?? "GET", b: init.body ? JSON.parse(String(init.body)) : null });
      if (u.endsWith("/auth/v1/admin/users") && init.method === "POST") return ok({ id: "u1" });
      if (u.includes("/auth/v1/token")) return ok({ access_token: "at", refresh_token: "rt", user: { id: "u1" } });
      return ok({});
    }) as unknown as typeof fetch;
    const s = await signInAs("kitchen", { url: url(DEV_REF), key: key(DEV_REF), fetch: f });
    expect(s).toEqual({ userId: "u1", accessToken: "at", refreshToken: "rt", email: nightlyEmail("kitchen") });
    const create = calls.find((c) => c.m === "POST" && c.u.endsWith("/admin/users"))!;
    expect(create.b.email).toBe(nightlyEmail("kitchen"));
    expect(create.b.user_metadata.nightly).toBe(true);
    expect(create.b.email_confirm).toBe(true);
    expect(create.b.password).toMatch(/.{20,}/);
    expect(JSON.stringify(calls)).not.toContain(PROD_REF);
  });
  it("cleanup deletes a user only when it is marked nightly AND its address is one of the four nightly addresses", async () => {
    const deleted: string[] = [];
    const f = (async (u: string, init: RequestInit) => {
      if (init.method === "DELETE") { deleted.push(u); return ok({}); }
      return ok({ users: [
        { id: "a", email: nightlyEmail("customer"), user_metadata: { nightly: true } },
        { id: "b", email: nightlyEmail("rider"), user_metadata: {} },   // right address, no mark: kept
        { id: "c", email: "real.person@gmail.com", user_metadata: { nightly: true } },   // a user can set their own metadata: kept
        { id: "d", email: nightlyEmail("admin"), user_metadata: { nightly: true } },
        { id: "e", user_metadata: { nightly: true } },   // no address: kept
      ] });
    }) as unknown as typeof fetch;
    await cleanupNightlyUsers({ url: url(DEV_REF), key: key(DEV_REF), fetch: f });
    expect(deleted.map((u) => u.split("/").pop())).toEqual(["a", "d"]);
  });
});
