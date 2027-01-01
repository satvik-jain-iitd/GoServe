// Story #1067: one web push to one subscription (RFC 8030 push, RFC 8291 encrypted payload, RFC 8292 VAPID). The library builds the request; this file does the fetch,
// so a test can hand in its own fetch and never reach a push service. Urgency high (the alert is for now), TTL 600 s (an alert older than ten minutes is not worth showing).
// 24 Dec: old news never covers new. The topic is the order: for a phone without internet the push service keeps only the newest push of that order (RFC 8030, 5.4).
// The end of an order (delivered, cancelled) waits 8 hours, so the last thing the phone shows is the truth.
import type { Vapid } from "./vapid.ts";

export type WebSub = { endpoint: string; p256dh: string; auth: string };
export type WebSend = (sub: WebSub, payload: string, about?: { order_id?: string | null; status?: string | null; topic?: string; ttl?: number; quiet?: boolean }) => Promise<{ status: number }>;
export const TTL_S = 600;
export const TTL_END_S = 28800;
const END = new Set(["delivered", "cancelled"]);
// 32 characters at most, letters and digits: an order's id without its dashes fits exactly. Anything else has no topic. A kitchen alert has its own, so it never takes the place of the customer's.
export const topicOf = (order?: string | null, status?: string | null): string | undefined => {
  const id = (order ?? "").replace(/-/g, "");
  return /^[0-9a-f]{32}$/i.test(id) ? (status?.startsWith("kitchen_") ? `k${id.slice(1)}` : id) : undefined;
};

// A line of the notices for a browser. The topic is its place on the phone (the tag), cut down to the 32 letters a topic may have.
export const noticeTopic = (tag: string): string => {
  const [what, id = ""] = tag.split(/:(.*)/s);
  return `${what.replace(/[^a-z]/gi, "").slice(0, 3)}${id.replace(/[^0-9a-z]/gi, "")}`.slice(0, 32) || "goserve";
};

export const webSender = (vapid: Vapid, fetchFn: typeof fetch = fetch): WebSend => async (sub, payload, about) => {
  const topic = about?.topic ?? topicOf(about?.order_id, about?.status);
  const { default: webpush } = await import("npm:web-push@3.6.7");   // loaded when a push is sent, so the handler tests never need it
  const d = await webpush.generateRequestDetails({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload,
    { vapidDetails: { subject: vapid.subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey }, TTL: about?.ttl ?? (END.has(about?.status ?? "") ? TTL_END_S : TTL_S), urgency: about?.quiet ? "normal" : "high", ...(topic ? { topic } : {}) });
  const res = await fetchFn(d.endpoint, { method: d.method, headers: d.headers, body: d.body, signal: AbortSignal.timeout(3000) });   // one that hangs never holds the others
  await res.body?.cancel();
  return { status: res.status };
};
