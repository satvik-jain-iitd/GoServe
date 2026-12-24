import { askShell, inAppAgent } from "./shellBridge";

// Story #668 (boards A1 to A3): the customer's own address from the phone's location. The browser gives the place; OpenStreetMap's reverse lookup (Nominatim, no key) gives the address.
// One call per customer, only after they allow location. Any failure is "type it by hand". Public server rules (1 call a second, our page as the referrer) are met by one call.
// Later, for many customers: a small proxy with a cache (the policy asks for it).
export type Place = { lat: number; lng: number };
export type Found = { address: string; pin: string };

type Reply = { address?: Record<string, string> };

// The first two or three digits of an Indian pin name its state. Only the states we serve and their neighbours; a state not in the table keeps its pin.
// Story 827: OpenStreetMap postcodes are typed by volunteers and some are wrong (a Gurgaon object tagged 110058, a Delhi pin). A pin that disagrees with the
// state in the same reply is not better than no pin: the customer types it.
const PIN_PREFIXES: Record<string, string[]> = {
  delhi: ["110"], haryana: ["12", "13"], punjab: ["14", "15", "16"], rajasthan: ["30", "31", "32", "33", "34"],
  "uttar pradesh": ["20", "21", "22", "23", "24", "25", "26", "27", "28"],
};
const pinFits = (pin: string, state: string | undefined) => {
  const prefixes = PIN_PREFIXES[(state ?? "").trim().toLowerCase()];
  return !prefixes || prefixes.some((p) => pin.startsWith(p));
};

// "B-12, Lajpat Nagar II, Lajpat Nagar, New Delhi, Delhi": the street parts, the city and the state, so the customer can see what the app thinks. Never the country.
export function addressFrom(r: Reply): Found | null {
  const a = r.address;
  if (!a) return null;
  const street = [a.house_number, a.road, a.neighbourhood ?? a.suburb, a.city ?? a.town ?? a.village ?? a.state_district].filter(Boolean);
  if (street.length === 0) return null;
  if (a.state && street[street.length - 1] !== a.state) street.push(a.state);
  const pin = /^\d{6}$/.test(a.postcode ?? "") && pinFits(a.postcode, a.state) ? a.postcode : "";
  return { address: street.join(", "), pin };
}

// Story #987 (was #969): most of small-town India has no postcode on the reverse lookup (volunteers did not tag one). The fallback is our own table of GeoNames
// centroids, one call to the Supabase rpc `nearest_pin` (closest within 15 km, indexed). No third party, no key beyond the public one. Any failure or a 4 second wait
// is "no pin": the field stays empty and says so. The state check (story 827) still applies to the answer.
const NEAR_WAIT_MS = 4_000;
type PinDeps = { fetchFn: typeof fetch; url: string; anon: string; token: () => Promise<string> };
// Story 1548: null means the read failed (a server fault, no network, the 4 second wait); an empty string means our table has no pin near this point.
export async function readNearestPin(at: Place, state: string | undefined, deps?: PinDeps): Promise<string | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), NEAR_WAIT_MS);
  try {
    const d = deps ?? (await import("./ordersV2")).v2Deps();
    const res = await d.fetchFn(`${d.url}/rest/v1/rpc/nearest_pin`, {
      method: "POST", signal: stop.signal,
      headers: { apikey: d.anon, authorization: `Bearer ${await d.token()}`, "content-type": "application/json" },
      body: JSON.stringify({ p_lat: at.lat, p_lng: at.lng }),
    });
    if (!res.ok) return null;
    const pin = await res.json();
    return typeof pin === "string" && /^\d{6}$/.test(pin) && pinFits(pin, state) ? pin : "";
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const nearestPin = async (at: Place, state: string | undefined, deps?: PinDeps): Promise<string> => (await readNearestPin(at, state, deps)) ?? "";

export async function reverseAddress(lat: number, lng: number, fetchFn: typeof fetch = fetch, pinDeps?: PinDeps): Promise<Found | null> {
  try {
    const res = await fetchFn(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`);
    if (!res.ok) return null;
    const reply: Reply = await res.json();
    const found = addressFrom(reply);
    if (found && !found.pin) found.pin = await nearestPin({ lat, lng }, reply.address?.state, pinDeps);   // only when the first reply has no fitting pin: one call to our own table
    return found;
  } catch {
    return null;
  }
}

// Epic 1986, W2 and W3 (ADR-029): the Play app is a WebView of its own (the user agent mark "GoServeApp/"), with no navigator.permissions. The page asks Android
// through the bridge: locationState with no tap, askLocation on a tap. The app's activity is in front, so Android's popup always shows (the Chrome shell's
// background popup on Android 14 was story 1988). The story 1988 rules live in the app (LocationAsk.java).
type Shell = { inShell: boolean; state: () => Promise<string | null>; ask: () => Promise<string | null>; on?: () => Promise<string | null> };
const shellNow = (): Shell => ({
  inShell: typeof navigator !== "undefined" && inAppAgent(navigator.userAgent),
  state: () => askShell("locationState"),
  ask: () => askShell("askLocation", 10 * 60_000),
  on: () => askShell("locationOn"),   // review of 1995: the phone's own switch; an older app answers "unknown"   // the customer may sit on the popup, or in the app's settings, for a while
});

// The phone's place, once. Rejects when location is not allowed or not found.
// Story 1548: the fix also says how rough it is (accuracy, metres) and how fast the phone moves (speed, metres a second); null when the phone does not say.
export type Phone = Place & { accuracy: number | null; speed: number | null };
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const geoState = async (): Promise<string | undefined> => {
  try { return (await navigator.permissions?.query({ name: "geolocation" as PermissionName }))?.state; } catch { return undefined; }   // never asked
};
/** Is GoServe blocked right now? Asks nothing of the customer. An answer that cannot be read is "not blocked": the tap then finds out. */
export const blockedNow = async (shell: Shell = shellNow()): Promise<boolean> => (shell.inShell ? await shell.state() : await geoState()) === "denied";
/** Follows the phone while a screen shows it. Asks nothing: only with a yes given before, which the Play app knows from Android and a browser from its own list. Answers the way to stop. */
export function followPhone(onFix: (at: Phone) => void, shell: Shell = shellNow()): () => void {
  let gone = false, watch: number | null = null;
  void (async () => {
    if ((shell.inShell ? await shell.state() : await geoState()) !== "granted" || gone || !("geolocation" in navigator)) return;
    watch = navigator.geolocation.watchPosition((p) => { if (!gone) onFix({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: num(p.coords.accuracy), speed: num(p.coords.speed) }); }, () => undefined, { enableHighAccuracy: true });
  })().catch(() => undefined);
  return () => { gone = true; if (watch !== null) navigator.geolocation.clearWatch(watch); };
}
/** A tap's read of the phone: every screen's "Use my current location" comes here. In the Play app Android asks first; with no yes, nothing is read. */
export const currentPlace = async (shell: Shell = shellNow()): Promise<Phone> => {
  // Story 1995: the "no" carries the state, so the words say "blocked" only when the app's settings are the one way left (state "denied").
  if (shell.inShell && (await shell.state()) !== "granted" && (await shell.ask()) !== "granted") throw { code: 1, state: (await shell.state()) ?? "unknown", app: true };
  if (shell.inShell && (await shell.on?.()) === "off") throw { code: 2, switchOff: true };   // allowed, but the switch is off: say it for sure, and skip a read that can only fail
  // Story 1989: no fix in time (code 3) with the phone's location on is often only a slow first fix, so it reads once more before it gives up.
  // Review: the second read is short (5 s), so a tap waits at most 15 s, not 20 s.
  // Story 1995: code 1 is also what a browser gives when the phone's own switch is off. The site's permission, read now, tells them apart (locWhy).
  const state = async () => (shell.inShell ? await shell.state() : await geoState()) ?? "unknown";
  return readPlace().catch((e) => (e?.code === 3 ? readPlace(5_000) : Promise.reject(e))).catch(async (e) => Promise.reject(e?.code === 1 ? { code: 1, state: await state() } : e));
};
const readPlace = (timeout = 10_000): Promise<Phone> =>
  new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("no_geolocation"));
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: num(p.coords.accuracy), speed: num(p.coords.speed) }), reject, { enableHighAccuracy: false, timeout, maximumAge: 60_000 });
  });

// Bug 1526: every failure was called "blocked". The browser's error code says which it is: 1 blocked for this app, 2 the phone's location is off or gives no fix, 3 too slow.
// Story 1989: each cause has its own words and way out. 1 is blocked for GoServe (in the Play app also the shell's ask with no grant): allow it in settings, which
// covers both the app's settings and a browser's site settings. 2 is the phone's switch off, or no location provider: the browser's code cannot tell these apart,
// so the words say "may be off". 3 is no fix in time with location on, after a second read (currentPlace): try again.
// "ask": the phone was never asked (no permission yet), so nothing failed. "still": blocked, tapped again and blocked again, so the second tap says something new.
// Story 1995: code 1 says "blocked" only when the site's permission is denied. Granted means the site is allowed, so it is the phone's switch ("off"). With no
// answer (the Play app's WebView, an older iPhone) or "prompt" (the ask was closed; Safari also says it after a grant) the page cannot tell: "either", then
// "again" on the next tap, words true for both. Review of 1995: in the Play app "prompt" after Android's popup is a known fact (the person said no and Android can
// still ask), so it says that: "refused", and the way out is the next tap, not settings.
export type LocWhy = "ask" | "denied" | "still" | "off" | "slow" | "none" | "either" | "again" | "refused" | "switchOff";   // switchOff: the Play app read the switch   // none (story 1530): an error with no code; the line claims no cause
const WORDS: Record<LocWhy, [string, string]> = {
  ask: ["We can't see where you are right now", "Tap Use current location"],
  denied: ["Location is blocked for GoServe", "Allow location for GoServe in settings"],
  still: ["Still blocked for GoServe", "Allow location for GoServe in settings"],
  off: ["Your phone's location may be off", "Turn it on"],
  slow: ["Your phone has not found you yet", "Try again"],
  none: ["We could not find where you are", "Try again"],
  either: ["Location is off or not allowed", "Turn on location and allow GoServe in settings"],
  again: ["Still no location for GoServe", "Turn on location and allow GoServe in settings"],
  refused: ["You did not allow location", "Allow it when your phone asks"],
  switchOff: ["Your phone's location is off", "Turn it on"],
};
export const locWhy = (e: unknown, before?: LocWhy | null): LocWhy => {
  const { code, state, app, switchOff } = (e ?? {}) as { code?: unknown; state?: unknown; app?: unknown; switchOff?: unknown };
  if (switchOff === true) return "switchOff";
  if (code === 1 && state === "denied") return before === "denied" || before === "still" ? "still" : "denied";
  if (code === 1 && app === true && state === "prompt") return "refused";
  if (code === 1 && state !== "granted") return before === "either" || before === "again" ? "again" : "either";
  return code === 1 || code === 2 ? "off" : code === 3 ? "slow" : "none";
};
/** The true words for a cause: the fact, and the way out. `out` is the other way this screen offers ("search above"). */
export const locWords = (why: LocWhy, out: string): { title: string; sub: string } => ({ title: WORDS[why][0], sub: `${WORDS[why][1]}, or ${out}.` });   // the way out is the screen's own: "pick a place" only where there is a list
export const locLine = (why: LocWhy, out: string): string => { const w = locWords(why, out); return `${w.title}. ${w.sub}`; };

// Stories 1529 and 1526: the phone's place, or why not. By itself (no tap) the app never makes the browser ask for the first time. A tap always asks.
// Item 14 (owner, 1 Dec 2026): by itself the app reads the phone's place only when permissions.query says "granted" right now. The old mark gs-loc-ok (story 1610, for
// Safari on iPhone, which says "prompt" after a grant) came from Chrome, not from the Android app's own permission, and let Android's popup show with no tap. It is gone.
// iPhone is untested after this change: Safari may now show "ask" on every open until a tap.
export async function findPhone(tap: boolean, before: LocWhy | null = null, waitMs = 5000, shell: Shell = shellNow()): Promise<Phone | LocWhy> {
  if (!tap) {
    const state = shell.inShell ? await shell.state() : await geoState();
    if (state === "denied") return "denied";
    if (state !== "granted") return "ask";
  }
  try {
    const at = await (tap ? currentPlace(shell) : Promise.race([currentPlace(shell), new Promise<never>((_, no) => setTimeout(() => no({ code: 3 }), waitMs))]));
    return at;
  } catch (e) {
    const why = locWhy(e, before);
    return why;
  }
}
/** Story 1610: the cause Deliver to shows a box for. Never asked: no box. Too slow, or no cause: a box only after a tap. Blocked and off keep their true box. */
export const boxWhy = (why: LocWhy | null, tap: boolean): LocWhy | null => (why === "ask" || (!tap && (why === "slow" || why === "none")) ? null : why);

// Story #905: the admin stands at the kitchen, so this asks for the best fix and keeps its accuracy in metres.
export type Fix = Place & { accuracy: number | null };
export const currentFix = (): Promise<Fix> =>
  new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("no_geolocation"));
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null }), reject, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
  });

// Story #998: the address words and the pin from Ola Maps, asked through our own function (the browser never holds a key); when it says no for any reason, OpenStreetMap answers as before.
// Ola's answer is shown to the customer and kept only on their own address. It is never stored by place or in a table of ours (Ola's terms).
export type Looked = Found & { from: "ola" | "osm" };
type LookupDeps = { fetchFn: typeof fetch; url: string; anon: string; token: () => Promise<string> };
export async function findAddress(lat: number, lng: number, deps?: LookupDeps): Promise<Looked | null> {
  try {
    const d = deps ?? (await import("./ordersV2")).v2Deps();
    const res = await d.fetchFn(`${d.url}/functions/v1/geocode?lat=${lat}&lng=${lng}`, { headers: { apikey: d.anon, authorization: `Bearer ${await d.token()}` } });
    if (res.ok) {
      const a = await res.json();
      if (a?.ok && typeof a.address === "string" && a.address.trim()) return { address: a.address, pin: /^\d{6}$/.test(a.pin ?? "") ? a.pin : "", from: "ola" };
    }
  } catch { /* off, over the cap, no connection: OpenStreetMap answers */ }
  const osm = await reverseAddress(lat, lng, deps?.fetchFn, deps);
  return osm ? { ...osm, from: "osm" } : null;
}
