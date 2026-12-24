// Story #1961 (S8 of epic #1953): the email sign-in switch has its own row; the app hears it with the others (appStatus.test.ts).
import { describe, expect, it } from "vitest";
import { emailLoginOn, EMAIL_LAST_KEY } from "../../src/lib/otpGate";
import { readEmailSwitchAdmin, saveEmailSwitch } from "../../src/lib/otpSwitch";

describe("emailLoginOn", () => {
  const store = (v: Record<string, string>) => ({ getItem: (k: string) => v[k] ?? null });
  it("follows the setting", () => {
    expect(emailLoginOn(true, store({}))).toBe(true);
    expect(emailLoginOn(false, store({ [EMAIL_LAST_KEY]: "1" }))).toBe(false);
  });
  it("offline: the last value this phone read stands in; a phone that never read one is off", () => {
    expect(emailLoginOn(null, store({ [EMAIL_LAST_KEY]: "1" }))).toBe(true);
    expect(emailLoginOn(null, store({}))).toBe(false);
    expect(emailLoginOn(null, { getItem: () => { throw new Error("blocked"); } })).toBe(false);
  });
  it("the phone code test override does not turn email on", () => {
    expect(emailLoginOn(null, store({ "gs-otp-gate": "1" }))).toBe(false);
  });
});

describe("the admin side", () => {
  it("reads and saves through email_login_get_v2 and email_login_set_v2", async () => {
    const calls: [string, unknown][] = [];
    const c = { rpc: async (n: string, a?: unknown) => { calls.push([n, a]); return n === "email_login_get_v2" ? { data: { on: false, updated_by: null, updated_at: "x" }, error: null } : { data: { ok: true }, error: null }; } } as never;
    expect((await readEmailSwitchAdmin(c)).on).toBe(false);
    expect(await saveEmailSwitch(c, true)).toBeNull();
    expect(calls).toEqual([["email_login_get_v2", undefined], ["email_login_set_v2", { p_on: true }]]);
  });
});
