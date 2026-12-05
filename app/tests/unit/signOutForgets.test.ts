// Story #1962 (S9 of epic #1953): signing out on this phone leaves no name, number, address or cart of that person for the next one who signs in.
// Before, the personal keys stayed until another account took the phone, and a guest who then signed in "live" kept them (the guest was taken for the same person).
import { describe, expect, it, vi } from "vitest";
import { forgetPerson, OWNER_KEY, GUEST_KEY } from "../../src/lib/deviceOwner";

const mem = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; }, keys: () => [...m.keys()].sort() };
};

describe("forgetPerson", () => {
  it("removes the address, the draft (cart, name, number), the kitchen and who held the phone; keeps the phone's own settings", () => {
    const s = mem({ "gs-place": "x", "gs-pin": "110016", "gs-kitchen": "k", "gs-draft": '{"cart":{"d1":1},"name":"Asha","phone":"9876543210"}', gs_alerts_asked: "1",
      "gs-joined-session": "j", [OWNER_KEY]: "u1", [GUEST_KEY]: "1", "gs-theme": "night", "gs-otp-last": "1", "gs-email-last": "0" });
    forgetPerson(s);
    expect(s.keys()).toEqual(["gs-email-last", "gs-otp-last", "gs-theme"]);
  });
  it("blocked storage does not throw", () => {
    expect(() => forgetPerson({ removeItem: () => { throw new Error("blocked"); } } as never)).not.toThrow();
  });
});

describe("signOutHere", () => {
  it("forgets the person on this phone and ends only this phone's login", async () => {
    const ls = mem({ "gs-draft": '{"name":"Asha"}', [OWNER_KEY]: "u1" });
    vi.stubGlobal("window", { localStorage: ls });
    const { signOutHere } = await import("../../src/lib/supabase");
    const signOut = vi.fn(async () => ({ error: null }));
    await signOutHere({ auth: { signOut } } as never);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(ls.getItem("gs-draft")).toBeNull();
    expect(ls.getItem(OWNER_KEY)).toBeNull();
    vi.unstubAllGlobals();
  });
});
