// Story #1961 (S8 of epic #1953): the email sign-in switch reads like the phone code switch, from its own settings row.
import { describe, expect, it, vi } from "vitest";
import { emailLoginOn, EMAIL_LAST_KEY } from "../../src/lib/otpGate";
import { readEmailSwitch, readEmailSwitchAdmin, saveEmailSwitch, watchEmailSwitch } from "../../src/lib/otpSwitch";

const asked: string[] = [];
const client = (answer: { data: unknown; error: unknown }) => ({
  from: () => ({ select: () => ({ eq: (_k: string, name: string) => { asked.push(name); return { maybeSingle: async () => answer }; } }) }),
}) as never;

describe("readEmailSwitch", () => {
  it("reads the email_login_on row, true or false", async () => {
    expect(await readEmailSwitch(client({ data: { value: true }, error: null }))).toBe(true);
    expect(await readEmailSwitch(client({ data: { value: false }, error: null }))).toBe(false);
    expect(asked.at(-1)).toBe("email_login_on");
  });
  it("is null when the row is missing, not a boolean, or the read fails", async () => {
    expect(await readEmailSwitch(client({ data: null, error: null }))).toBeNull();
    expect(await readEmailSwitch(client({ data: { value: "yes" }, error: null }))).toBeNull();
    expect(await readEmailSwitch(client({ data: null, error: { message: "offline" } }))).toBeNull();
  });
});

describe("watchEmailSwitch", () => {
  it("listens on the email row only, and stops cleanly", async () => {
    let filter = "";
    const ch = { on: (_e: string, f: { filter: string }) => { filter = f.filter; return ch; }, subscribe: () => ch };
    const removeChannel = vi.fn();
    const c = { from: (client({ data: { value: true }, error: null }) as { from: unknown }).from, channel: () => ch, removeChannel } as never;
    const seen: (boolean | null)[] = [];
    const stop = watchEmailSwitch(c, (v) => seen.push(v), { pollMs: 0 });
    await new Promise((r) => setTimeout(r, 0));
    expect(filter).toBe("name=eq.email_login_on");
    expect(seen).toEqual([true]);
    stop();
    expect(removeChannel).toHaveBeenCalled();
  });
});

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
