// Story #609: the Order alerts switch always works. Off unsubscribes this phone and remembers it; on subscribes again without a browser prompt.
import { describe, expect, it, vi } from "vitest";
import { alertsLine, alertsState, needsHomeScreen, readOff, turnAlertsOff, writeOff } from "../../src/lib/alerts";

describe("alertsState", () => {
  it("is ask before the phone has answered, none when the phone said no, on or off once it said yes", () => {
    expect(alertsState("default", false)).toBe("ask");
    expect(alertsState("denied", false)).toBe("none");
    expect(alertsState("granted", false)).toBe("on");
    expect(alertsState("granted", true)).toBe("off");
    expect(alertsState(undefined, false)).toBe("none");   // no Notification API
  });
  it("a denied phone stays blocked even if the customer had turned alerts off before", () => {
    expect(alertsState("denied", true)).toBe("none");
    expect(alertsState("default", true)).toBe("ask");
  });
});

describe("readOff and writeOff", () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it("remember off and on", () => {
    const s = store();
    expect(readOff(s)).toBe(false);
    writeOff(s, true);
    expect(readOff(s)).toBe(true);
    writeOff(s, false);
    expect(readOff(s)).toBe(false);
  });
  it("a storage that throws means not off, and never throws out", () => {
    const bad = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
    expect(readOff(bad)).toBe(false);
    expect(() => writeOff(bad, true)).not.toThrow();
  });
});

describe("turnAlertsOff", () => {
  const deps = (over: object = {}) => {
    const calls: string[] = [];
    const d = {
      subscription: vi.fn(async () => ({ endpoint: "https://push.example/abc", unsubscribe: async () => { calls.push("unsubscribe"); return true; } })),
      remove: vi.fn(async () => { calls.push("remove"); return null as string | null; }),
      setOff: vi.fn((v: boolean) => void calls.push("off:" + v)),
      ...over,
    };
    return { d, calls };
  };
  it("removes the server row first, then unsubscribes the phone, then remembers off", async () => {
    const { d, calls } = deps();
    expect(await turnAlertsOff(d)).toBe("off");
    expect(d.remove).toHaveBeenCalledWith("https://push.example/abc");
    expect(calls).toEqual(["remove", "unsubscribe", "off:true"]);
  });
  it("when the server cannot remove the row, nothing else changes and the answer is failed", async () => {
    const { d, calls } = deps({ remove: vi.fn(async () => "boom") });
    expect(await turnAlertsOff(d)).toBe("failed");
    expect(calls).toEqual([]);
  });
  it("a phone with no subscription is simply off", async () => {
    const { d, calls } = deps({ subscription: vi.fn(async () => null) });
    expect(await turnAlertsOff(d)).toBe("off");
    expect(calls).toEqual(["off:true"]);
  });
  it("never throws: an error anywhere is failed", async () => {
    const { d } = deps({ subscription: vi.fn(async () => { throw new Error("no worker"); }) });
    expect(await turnAlertsOff(d)).toBe("failed");
  });
});

// Story 1995: the browser says "denied" both when the phone blocks alerts for the app and when Chrome blocks them for the site (Android says Allowed).
// The page cannot tell which, so the line names no one place: it says blocked for GoServe and to allow it in settings.
describe("the blocked line is true (story 1995)", () => {
  it("Given Android allows alerts but Chrome blocks them, when I open You, then the line does not say the phone settings blocked them", () => {
    expect(alertsLine("none")).toBe("Blocked for GoServe. Allow notifications for GoServe in settings, then come back.");
    expect(alertsLine("none")).not.toMatch(/phone settings/i);
  });
  it("the other states keep their lines", () => {
    expect([alertsLine("on"), alertsLine("off"), alertsLine("ask")]).toEqual(["On for this phone", "Off for this phone", ""]);
  });
});

describe("an iPhone gets alerts only from the Home Screen (CR-0152)", () => {
  const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
  it("Safari on an iPhone, not on the Home Screen: the three taps come first", () => {
    expect(needsHomeScreen({ navigator: { userAgent: SAFARI } })).toBe(true);
    expect(needsHomeScreen({ navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.5 Safari/605.1.15", maxTouchPoints: 5 } })).toBe(true);   // an iPad says it is a Mac
  });
  it("from the Home Screen, or where the phone can ask, nothing comes first", () => {
    expect(needsHomeScreen({ navigator: { userAgent: SAFARI, standalone: true } })).toBe(false);
    expect(needsHomeScreen({ navigator: { userAgent: SAFARI }, Notification: {} })).toBe(false);
    expect(needsHomeScreen({ navigator: { userAgent: SAFARI }, matchMedia: () => ({ matches: true }) })).toBe(false);
  });
  it("an Android phone and a laptop are never sent there", () => {
    expect(needsHomeScreen({ navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126.0 Mobile Safari/537.36" } })).toBe(false);
    expect(needsHomeScreen({ navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", maxTouchPoints: 0 } })).toBe(false);
  });
});
