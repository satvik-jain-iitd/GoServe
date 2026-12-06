// Story 1583: a Sign out button ends this phone's login only. The default scope is global and ends the same person's logins everywhere.
import { describe, expect, it, vi } from "vitest";
import { isLeaving, signOutHere } from "../../src/lib/supabase";

describe("signOutHere", () => {
  it("asks the auth client to sign out with scope local", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    await signOutHere({ auth: { signOut } } as never);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });
  it("marks this tab as leaving, so the customer app's SIGNED_OUT listener makes no guest (story 1586)", async () => {
    await signOutHere({ auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } } as never);
    expect(isLeaving()).toBe(true);
  });
  it("Given a customer's draft, area and alerts ask on this phone, when they sign out, then those go and the phone's own settings stay (story 1996)", async () => {
    const m: Record<string, string> = { "gs-draft": '{"name":"Demo Rehearsal","phone":"9000000001"}', "gs-place": "{}", "gs-pin": "110016", "gs-kitchen": "{}", gs_alerts_asked: "1", "gs-device-user": "A", "gs-theme": "night", goserve_fcm_token: "t1" };
    const store = { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; }, removeItem: (k: string) => { delete m[k]; }, key: (i: number) => Object.keys(m)[i] ?? null, get length() { return Object.keys(m).length; } };
    await signOutHere({ auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } } as never, store);
    expect(m).toEqual({ "gs-device-user": "A", "gs-theme": "night", goserve_fcm_token: "t1" });   // the alert token is the phone's, not the person's: the next person's alerts still reach this phone
  });
  it("Given a customer's bag in one tab, when the admin, kitchen or rider app signs out in another tab, then the customer's bag stays (the login is shared, the bag is not theirs)", async () => {
    for (const path of ["/admin/", "/kitchen/", "/rider/"]) {
      const m: Record<string, string> = { "gs-draft": '{"cart":{"d1":1}}', "gs-place": "{}" };
      const store = { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; }, removeItem: (k: string) => { delete m[k]; }, key: (i: number) => Object.keys(m)[i] ?? null, get length() { return Object.keys(m).length; } };
      await signOutHere({ auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } } as never, store, path);
      expect(m, path).toEqual({ "gs-draft": '{"cart":{"d1":1}}', "gs-place": "{}" });
    }
  });
});
