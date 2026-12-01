// Web push (story A7). The customer allows notifications once; the phone subscribes with our public key and the subscription is saved in the database.
// The server sends a push with no text; the service worker (pwa-push.ts) asks the database what to say.
export type PushResult = "on" | "denied" | "unsupported" | "not_set_up" | "failed";

// The public key comes as url-safe base64 without padding.
export function urlBase64ToUint8Array(b64: string): Uint8Array {
  const raw = atob(b64.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function subscriptionPayload(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }) {
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys.auth) throw new Error("The subscription has no keys.");
  return { p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth };
}

type Deps = {
  vapidKey: string;
  supported: () => boolean;
  permission: () => Promise<NotificationPermission | string>;
  subscribe: (key: Uint8Array) => Promise<{ toJSON: () => { endpoint?: string; keys?: { p256dh?: string; auth?: string } } }>;
  save: (payload: { p_endpoint: string; p_p256dh: string; p_auth: string }) => Promise<string | null>;   // null on success
};

// Ask once, subscribe, save. Never throws: the caller shows a reminder either way.
export async function enablePush(d: Deps): Promise<PushResult> {
  if (!d.supported()) return "unsupported";
  if (!d.vapidKey) return "not_set_up";
  try {
    if ((await d.permission()) !== "granted") return "denied";
    const sub = await d.subscribe(urlBase64ToUint8Array(d.vapidKey));
    return (await d.save(subscriptionPayload(sub.toJSON()))) === null ? "on" : "failed";
  } catch {
    return "failed";
  }
}

// Story #613: a sign out and a sign in give the phone a new session id, but the subscription stays on the old one and no push is queued for the new session's orders.
// Call `resync` (save the subscription again, it moves to the current session) when the first session appears and whenever the session id changes. A sign out (no session) does nothing.
export function watchSession(subscribe: (cb: (id: string | null) => void) => () => void, resync: () => void): () => void {
  let last: string | null = null;
  return subscribe((id) => { if (id && id !== last) { last = id; resync(); } });
}

// The kitchen's new-order alert (owner, 1 Dec 2026): a phone notification on every new order (the push is queued by the database, migration kitchen_alert) and, while the app is open,
// a loud ring that repeats until no order is waiting for Accept. The ring is a tone made in the browser (no sound file); a phone lets sound start only after a tap, so any tap on the
// kitchen screen unlocks it. A closed app uses the phone's own notification sound; a native kitchen app can ring louder later.
export const RING_EVERY_MS = 4000;

/** Plays once now, then again every `every` ms until the returned stop is called. */
export function startRing(play: () => void, every = RING_EVERY_MS): () => void {
  play();
  const t = setInterval(play, every);
  return () => clearInterval(t);
}

let ctx: AudioContext | null = null;
/** Called on any tap: makes the audio context and resumes it, so a later ring can sound. */
export function unlockSound(): void {
  try {
    const A = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return;
    ctx ??= new A();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { /* no audio: the notification still comes */ }
}
/** One ring: two short high tones and a buzz. Silent when the phone has not been tapped yet. */
export function ringOnce(): void {
  try {
    if (ctx && ctx.state === "running") {
      for (const [at, hz] of [[0, 988], [0.28, 1319]] as const) {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = "square"; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.25);
        o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.3);
      }
    }
    navigator.vibrate?.([300, 150, 300]);
  } catch { /* never breaks the screen */ }
}

export type AlertsState = "on" | "ask" | "blocked" | "none";
/** What the strip says: on (nothing shown), ask (one tap turns it on), blocked (the phone's settings), none (this browser cannot). */
export function alertsState(perm: string | undefined, supported: boolean, off: boolean): AlertsState {
  if (!supported || perm === undefined) return "none";
  if (perm === "denied") return "blocked";
  if (perm === "granted" && !off) return "on";
  return "ask";
}

type KitchenDeps = Parameters<typeof enablePush>[0];
/** Saves this phone's subscription for the signed-in staff member. Asks the phone only when `ask` is true (the tap); otherwise it only re-saves an allowed one. */
export function kitchenPush(d: Omit<KitchenDeps, "permission">, ask: boolean, request: () => Promise<string>, current: () => string): Promise<PushResult> {
  return enablePush({ ...d, permission: async () => (ask && current() === "default" ? request() : current()) });
}
