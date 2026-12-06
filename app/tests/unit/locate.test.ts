// Story #668 (boards A1 to A3): the customer's own address from the phone's location, through OpenStreetMap's reverse lookup (no key). Any failure means "type it by hand".
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { addressFrom, boxWhy, currentPlace, findPhone, inPlayApp, shellBack, locLine, locWhy, locWords, readNearestPin, reverseAddress } from "../../src/lib/locate";

const NOMINATIM = { display_name: "B-12, Lajpat Nagar II, Lajpat Nagar, South Delhi, New Delhi, Delhi, 110024, India", address: { house_number: "B-12", road: "Lajpat Nagar II", suburb: "Lajpat Nagar", city: "New Delhi", state: "Delhi", postcode: "110024", country: "India" } };

describe("addressFrom", () => {
  it("makes a short street address with the city and the state, and a pin code, never the country", () => {
    expect(addressFrom(NOMINATIM)).toEqual({ address: "B-12, Lajpat Nagar II, Lajpat Nagar, New Delhi, Delhi", pin: "110024" });
  });
  // Story 827: OpenStreetMap holds a Gurgaon object tagged postcode 110058 (a Delhi pin). The same reply says Haryana, so the pin and the state disagree.
  const GURGAON = { address: { road: "Sector 13 Road", city: "Gurugram", state: "Haryana", postcode: "110058", country: "India" } };
  it("drops a pin that contradicts its own state (Gurugram, Haryana, but a Delhi 110 pin)", () => {
    expect(addressFrom(GURGAON)).toEqual({ address: "Sector 13 Road, Gurugram, Haryana", pin: "" });
  });
  it("keeps a pin that agrees with its state (Gurugram, Haryana, 122004)", () => {
    expect(addressFrom({ address: { ...GURGAON.address, postcode: "122004" } })?.pin).toBe("122004");
  });
  it("keeps the pin when the state is one we have no table for, or no state came back", () => {
    expect(addressFrom({ address: { ...GURGAON.address, state: "Kerala" } })?.pin).toBe("110058");
    expect(addressFrom({ address: { road: "Sector 13 Road", city: "Gurugram", postcode: "110058" } })?.pin).toBe("110058");
  });
  it("accepts each state's own series and the border ones (Delhi 110, Noida in Uttar Pradesh 201, Faridabad in Haryana 121)", () => {
    const pin = (state: string, postcode: string) => addressFrom({ address: { road: "R", state, postcode } })?.pin;
    expect([pin("Delhi", "110024"), pin("Uttar Pradesh", "201301"), pin("Haryana", "121001"), pin("Rajasthan", "302001"), pin("Punjab", "160055")]).toEqual(["110024", "201301", "121001", "302001", "160055"]);
    expect([pin("Delhi", "201301"), pin("Uttar Pradesh", "110024"), pin("Rajasthan", "122004")]).toEqual(["", "", ""]);
  });
  it("does not repeat the state when the city already is the state", () => {
    expect(addressFrom({ address: { road: "R", city: "Delhi", state: "Delhi", postcode: "110001" } })?.address).toBe("R, Delhi");
  });
  it("keeps what it has when parts are missing, and drops a pin that is not six digits", () => {
    expect(addressFrom({ address: { road: "Ring Road", postcode: "1100" } })).toEqual({ address: "Ring Road", pin: "" });
  });
  it("is null when there is nothing to show", () => {
    expect(addressFrom({})).toBeNull();
    expect(addressFrom({ address: { country: "India" } })).toBeNull();
  });
});

describe("reverseAddress", () => {
  it("asks once with the coordinates and reads the answer", async () => {
    const urls: string[] = [];
    const r = await reverseAddress(28.57, 77.24, async (u) => { urls.push(String(u)); return new Response(JSON.stringify(NOMINATIM)); });
    expect(r).toEqual({ address: "B-12, Lajpat Nagar II, Lajpat Nagar, New Delhi, Delhi", pin: "110024" });
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain("lat=28.57");
    expect(urls[0]).toContain("lon=77.24");
  });
  it("is null when the network or the service fails", async () => {
    expect(await reverseAddress(1, 2, async () => { throw new Error("offline"); })).toBeNull();
    expect(await reverseAddress(1, 2, async () => new Response("no", { status: 429 }))).toBeNull();
  });
});

// Story #987 (was #969): Nominatim has no postcode in most of small-town India. The fallback asks our own table (rpc nearest_pin, GeoNames), never a third party.
// The reply has the shape of one measured on 7 Nov 2026 (no postcode at any zoom); the words are samples.
describe("the nearest pin when the reverse lookup has none (story 987)", () => {
  const SAMPLETOWN = { address: { road: "Link Road", village: "Sample Village", state_district: "Sampletown", state: "Sample State", country: "India" } };
  const deps = (fetchFn: typeof fetch) => ({ fetchFn, url: "https://x.supabase.co", anon: "anon-key", token: async () => "tok" });
  const route = (calls: { url: string; init?: RequestInit }[], pin: () => Promise<Response>, nominatim: unknown = SAMPLETOWN) => (async (u: string | URL | Request, init?: RequestInit) => {
    const url = String(u); calls.push({ url, init });
    return url.includes("nominatim") ? new Response(JSON.stringify(nominatim)) : pin();
  }) as typeof fetch;
  const ask = (f: typeof fetch, lat = 28.57, lng = 77.24) => reverseAddress(lat, lng, f, deps(f));

  it("fills the pin from our own table with exactly two calls, the second to the Supabase rpc and nowhere else", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const r = await ask(route(calls, async () => new Response(JSON.stringify("900001"))));
    expect(r).toEqual({ address: "Link Road, Sample Village, Sample State", pin: "900001" });
    expect(calls).toHaveLength(2);
    expect(calls[1].url).toBe("https://x.supabase.co/rest/v1/rpc/nearest_pin");
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ p_lat: 28.57, p_lng: 77.24 });
    expect(calls.some((c) => c.url.includes("overpass"))).toBe(false);
  });

  it("makes no second call when the first reply has a fitting pin", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const r = await ask(route(calls, async () => { throw new Error("must not be called"); }, NOMINATIM), 28.57, 77.24);
    expect(r?.pin).toBe("110024");
    expect(calls).toHaveLength(1);
  });

  it("drops a pin from the table that disagrees with the state of the reply", async () => {
    const delhi = { address: { road: "Ring Road", city: "New Delhi", state: "Delhi" } };
    const r = await ask(route([], async () => new Response(JSON.stringify("201301")), delhi), 28.5, 77.2);
    expect(r?.pin).toBe("");
  });

  it("leaves the pin empty (never a guess) when the table has nothing, fails, or answers with an error", async () => {
    for (const pin of [async () => new Response("null"), async () => { throw new Error("offline"); }, async () => new Response("busy", { status: 429 }), async () => new Response("not json")]) {
      const r = await ask(route([], pin));
      expect(r).toEqual({ address: "Link Road, Sample Village, Sample State", pin: "" });
    }
  });

  it("gives up after 4 seconds and leaves the pin empty", async () => {
    vi.useFakeTimers();
    try {
      const f = (async (u: string | URL | Request, init?: RequestInit) => String(u).includes("nominatim") ? new Response(JSON.stringify(SAMPLETOWN))
        : new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))))) as typeof fetch;
      const p = ask(f);
      await vi.advanceTimersByTimeAsync(4100);
      expect(await p).toEqual({ address: "Link Road, Sample Village, Sample State", pin: "" });
    } finally { vi.useRealTimers(); }
  });
});

// Bug 1526: every failure was called "blocked". The browser's error code says which of the three it is; the line is true for that cause.
describe("locWhy and its words (bug 1526)", () => {
  it("reads the error code: 1 blocked, 2 the phone's location is off, 3 too slow; no code is a line true for any cause", () => {
    expect(locWhy({ code: 1 })).toBe("denied");
    expect(locWhy({ code: 2 })).toBe("off");
    expect(locWhy({ code: 3 })).toBe("slow");
    expect(locWhy(new Error("no_geolocation"))).toBe("none");   // story 1530: an error with no code is not called "off"
    expect(locWhy(null)).toBe("none");
    expect(locLine("none" as never, "search above")).toBe("We could not find where you are. Try again, or search above.");
    expect(locLine("none" as never, "search above")).not.toMatch(/off|blocked/i);
  });
  it("blocked again after a tap says so, so the second tap shows something new", () => {
    expect(locWhy({ code: 1 }, "denied")).toBe("still");
    expect(locWhy({ code: 1 }, "still")).toBe("still");
    expect(locWhy({ code: 1 }, "off")).toBe("denied");
    expect(locWhy({ code: 2 }, "denied")).toBe("off");
  });
  it("only the blocked lines say blocked", () => {
    for (const why of ["ask", "off", "slow"] as const) expect(locLine(why, "search above")).not.toMatch(/blocked/i);
    expect(locWords("ask", "search above")).toEqual({ title: "We can't see where you are right now", sub: "Tap Use current location, or search above." });
  });
});

// Story 1548: the fix says how rough it is and how fast the phone moves; a phone that says neither gives null, never a guess.
describe("the phone's fix carries its accuracy and its speed (story 1548)", () => {
  const withFix = async (coords: object) => {
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords }) } });
    try { return await currentPlace(); } finally { vi.unstubAllGlobals(); }
  };
  it("keeps the accuracy and the speed the phone gave", async () => {
    expect(await withFix({ latitude: 28.5, longitude: 77.2, accuracy: 35, speed: 12 })).toEqual({ lat: 28.5, lng: 77.2, accuracy: 35, speed: 12 });
  });
  it("gives null for a speed or an accuracy the phone did not give", async () => {
    expect(await withFix({ latitude: 28.5, longitude: 77.2, accuracy: undefined, speed: null })).toEqual({ lat: 28.5, lng: 77.2, accuracy: null, speed: null });
    expect(await withFix({ latitude: 28.5, longitude: 77.2, speed: NaN })).toEqual({ lat: 28.5, lng: 77.2, accuracy: null, speed: null });
  });
});

// Story 1548 (the reviewer's call): "no postal code here" and "the read failed" are two answers. Only the first may grey "Use current location".
describe("the read of the nearest pin says when it failed (story 1548)", () => {
  const deps = (res: () => Promise<Response>) => ({ fetchFn: (() => res()) as unknown as typeof fetch, url: "https://x.test", anon: "anon", token: async () => "t" });
  const at = { lat: 28.57, lng: 77.24 };
  it("gives the pin, or an empty string when our table has none near", async () => {
    expect(await readNearestPin(at, undefined, deps(async () => new Response(JSON.stringify("900001"))))).toBe("900001");
    expect(await readNearestPin(at, undefined, deps(async () => new Response("null")))).toBe("");
  });
  it("gives null when the read failed: a server fault, or no network", async () => {
    expect(await readNearestPin(at, undefined, deps(async () => new Response("{}", { status: 500 })))).toBeNull();
    expect(await readNearestPin(at, undefined, deps(async () => { throw new Error("offline"); }))).toBeNull();
  });
});

// Item 14 (1 Dec): with no tap the phone is read only when permissions.query says "granted" now. The old mark gs-loc-ok is ignored.
describe("findPhone with no tap (item 14)", () => {
  const phone = (perm: string | null, answer: { coords: object } | { code: number }) => {
    const kept = new Map<string, string>();
    const read = vi.fn((ok: (p: unknown) => void, bad: (e: unknown) => void) => ("coords" in answer ? ok(answer) : bad(answer)));
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: read }, permissions: perm === null ? undefined : { query: async () => ({ state: perm }) } });
    return { kept, read };
  };
  const HERE = { coords: { latitude: 28.5, longitude: 77.2, accuracy: 20, speed: null } };

  it("prompt or no permissions.query: the phone is not read, even with the old mark set", async () => {
    for (const perm of ["prompt", null]) for (const mark of [false, true]) {
      const { kept, read } = phone(perm, HERE);
      if (mark) kept.set("gs-loc-ok", "1");
      expect(await findPhone(false)).toBe("ask");
      expect(read).not.toHaveBeenCalled();
    }
  });
  it("granted: the phone is read and found", async () => {
    const { read } = phone("granted", HERE);
    expect(await findPhone(false)).toMatchObject({ lat: 28.5, lng: 77.2 });
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("denied never reads, even with the old mark set", async () => {
    const { kept, read } = phone("denied", HERE);
    kept.set("gs-loc-ok", "1");
    expect(await findPhone(false)).toBe("denied");
    expect(read).not.toHaveBeenCalled();
  });
  it("a find sets no mark any more", async () => {
    for (const tap of [true, false]) {
      const { kept } = phone(tap ? "prompt" : "granted", HERE);
      await findPhone(tap);
      expect(kept.get("gs-loc-ok")).toBeUndefined();
    }
  });
  it("the box on Deliver to: never for ask; slow and none only after a tap; blocked and off always", () => {
    expect(boxWhy("ask", false)).toBeNull();
    expect(boxWhy("ask", true)).toBeNull();
    expect([boxWhy("slow", false), boxWhy("none", false)]).toEqual([null, null]);
    expect([boxWhy("slow", true), boxWhy("none", true)]).toEqual(["slow", "none"]);
    expect([boxWhy("denied", false), boxWhy("still", false), boxWhy("off", false)]).toEqual(["denied", "still", "off"]);
    expect(boxWhy(null, true)).toBeNull();
  });
});

// Story 1988: in the Play app Android 14 blocks the location popup that Chrome's bridge opens from the background. A tap opens the shell's own ask
// (goserve://location), the shell asks in the foreground and closes, and the page reads the place when it is shown again.
describe("the Play app's own ask on a tap (story 1988)", () => {
  const HERE = { coords: { latitude: 28.5, longitude: 77.2, accuracy: 20, speed: null } };
  const setup = (perm: string) => {
    const read = vi.fn((ok: (p: unknown) => void) => ok(HERE));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: read }, permissions: { query: async () => ({ state: perm }) } });
    const open = vi.fn(() => { perm = "granted"; });   // the customer allows in the shell's popup
    return { read, shell: (inShell: boolean) => ({ inShell, open, back: async () => {} }), open };
  };

  it("Given a fresh install in the Play app, when I tap, then the shell's ask opens and the place is read after it", async () => {
    const { read, shell, open } = setup("prompt");
    expect(await findPhone(true, null, 5000, shell(true))).toMatchObject({ lat: 28.5, lng: 77.2 });
    expect(open).toHaveBeenCalledWith("intent://location#Intent;scheme=goserve;package=in.goserve.customer;end");
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("Given I said no before, a second tap opens the shell's ask again (the shell picks the popup or the settings page)", async () => {
    const { shell, open } = setup("denied");
    await findPhone(true, "denied", 5000, shell(true));
    expect(open).toHaveBeenCalledWith("intent://location#Intent;scheme=goserve;package=in.goserve.customer;end");
  });
  it("Given location is allowed, a tap reads the place with no ask", async () => {
    const { shell, open } = setup("granted");
    await findPhone(true, null, 5000, shell(true));
    expect(open).not.toHaveBeenCalled();
  });
  it("Given a browser, not the Play app, nothing opens", async () => {
    const { shell, open } = setup("prompt");
    await findPhone(true, null, 5000, shell(false));
    expect(open).not.toHaveBeenCalled();
  });
  it("the Play app is known by the referrer of the first page, kept for the tab", () => {
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(inPlayApp("android-app://in.goserve.customer/", store)).toBe(true);
    expect(inPlayApp("", store)).toBe(true);   // a reload in the same tab
    expect(inPlayApp("https://www.google.com/", { getItem: () => null, setItem: () => {} })).toBe(false);
  });
});

// Story 1988, found on the emulator: the first-open step (AreaScreen) and the pin map read the phone with currentPlace(), not findPhone, so the shell's ask must sit there.
describe("every tap path asks the shell first (story 1988)", () => {
  it("currentPlace in the Play app with no grant opens the shell's ask before the read", async () => {
    const order: string[] = [];
    let state = "prompt";
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => { order.push("read"); ok({ coords: { latitude: 1, longitude: 2 } }); } }, permissions: { query: async () => ({ state }) } });
    await currentPlace({ inShell: true, open: () => { order.push("open"); state = "granted"; }, back: async () => { order.push("back"); } });
    expect(order).toEqual(["open", "back", "read"]);
  });
});

// Story 1988, found on the emulator: the Play app's first page is left (a sign-in redirect, a reload), and the next page's referrer is the site itself. So the mark
// is set at boot, on the first page, not at the first tap.
describe("the Play app is marked at boot (story 1988)", () => {
  it("main.tsx marks it before anything else runs", () => {
    const main = readFileSync("src/main.tsx", "utf8");
    expect(main).toMatch(/inPlayApp\(document\.referrer, sessionStorage\)/);
    expect(main.indexOf("inPlayApp(")).toBeLessThan(main.indexOf("createRoot("));
  });
});

// Story 1988, measured on the Android 13 emulator: the shell's ask is see-through, so Chrome is paused, not hidden. The page gets blur then focus, never
// visibilitychange, and the wait ran its full 60 s after Allow. The wait now also ends on focus.
describe("the page knows the shell's ask is over (story 1988)", () => {
  it("focus ends the wait at once", async () => {
    const t = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    let done = false;
    const p = shellBack(t, doc, 60_000).then(() => { done = true; });
    t.dispatchEvent(new Event("focus"));
    await p;
    expect(done).toBe(true);
  });
});

// Story 1988, measured on the Android 14 emulator: after the shell's popup was closed with no grant, the page's read went to Chrome's own bridge, which opened
// Android's popup a second time (BAL_ALLOW_GRACE_PERIOD). One tap asks once: with no grant after the shell's ask, the page does not read, and says so.
describe("one tap asks once (story 1988)", () => {
  it("no grant after the shell's ask: no read, a 'no' comes back", async () => {
    const read = vi.fn();
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: read }, permissions: { query: async () => ({ state: "prompt" }) } });
    await expect(currentPlace({ inShell: true, open: () => {}, back: async () => {} }, 0)).rejects.toMatchObject({ code: 1 });
    expect(read).not.toHaveBeenCalled();
  });
  it("a grant that Chrome learns a moment after focus is still read", async () => {
    let state = "prompt";
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 1, longitude: 2 } }) }, permissions: { query: async () => ({ state }) } });
    const p = currentPlace({ inShell: true, open: () => {}, back: async () => { setTimeout(() => { state = "granted"; }, 50); } }, 1000);
    await expect(p).resolves.toMatchObject({ lat: 1, lng: 2 });
  });
});

// Story 1989: each failure says its own true cause and its own way out, not "Your phone's location is off" for all of them.
describe("each failure says its own true cause (story 1989)", () => {
  it("Given location is blocked for GoServe, when I tap, then I read that it is blocked and how to allow it", () => {
    expect(locLine(locWhy({ code: 1 }), "search above")).toBe("Location is blocked for GoServe. Allow location for GoServe in settings, or search above.");
    expect(locLine(locWhy({ code: 1 }), "search above")).not.toMatch(/turn (it )?on/i);   // blocked is not the phone's switch
  });
  it("Given it is still blocked, when I tap again, then I read that it is still blocked", () => {
    expect(locWords(locWhy({ code: 1 }, "denied"), "search above")).toEqual({ title: "Still blocked for GoServe", sub: "Allow location for GoServe in settings, or search above." });
  });
  it("Given the phone's location switch is off, when I tap, then I read that it may be off and to turn it on", () => {
    expect(locLine(locWhy({ code: 2 }), "search for your address")).toBe("Your phone's location may be off. Turn it on, or search for your address.");
  });
  it("Given GPS is on but has no fix yet, when the first read runs out of time, then it reads once more and finds me", async () => {
    const read = vi.fn().mockImplementationOnce((_ok: unknown, no: (e: unknown) => void) => no({ code: 3 })).mockImplementationOnce((ok: (p: unknown) => void) => ok({ coords: { latitude: 1, longitude: 2 } }));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: read } });
    await expect(currentPlace({ inShell: false, open: () => {}, back: async () => {} })).resolves.toMatchObject({ lat: 1, lng: 2 });
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[1][2]).toMatchObject({ timeout: 5000 });   // review: the second read is short, so a tap waits 15 s at most, not 20 s
  });
  it("Given GPS is on but still has no fix after the second read, when I tap, then I read that the phone has not found me yet and to try again", async () => {
    const read = vi.fn((_ok: unknown, no: (e: unknown) => void) => no({ code: 3 }));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: read } });
    const e = await currentPlace({ inShell: false, open: () => {}, back: async () => {} }).catch((x) => x);
    expect(read).toHaveBeenCalledTimes(2);
    expect(locLine(locWhy(e), "search above")).toBe("Your phone has not found you yet. Try again, or search above.");
  });
  it("Given the phone's location is off, when the read fails, then it does not read again (only no fix yet tries twice)", async () => {
    const read = vi.fn((_ok: unknown, no: (e: unknown) => void) => no({ code: 2 }));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: read } });
    await currentPlace({ inShell: false, open: () => {}, back: async () => {} }).catch(() => {});
    expect(read).toHaveBeenCalledTimes(1);
  });
});
