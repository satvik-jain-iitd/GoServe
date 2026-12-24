// Real FCM HTTP v1 adapter using Web Crypto RS256 JWT signing from FCM_SERVICE_ACCOUNT.
import type { Message, Platform, Push, Row } from "./push.ts";

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;   // stands in Google's own file; a test points it at its own server
};

const b64url = (bytes: Uint8Array): string => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const pemToDer = (pem: string): ArrayBuffer => {
  const b64 = pem
    .replace(/-----[^-]+-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
};

// Story 1896: the data map the Android card reads. Strings only (FCM data); a field that is empty is left out.
export const fcmData = (m: Message): Record<string, string> => ({
  title: m.title,
  body: m.body,
  ...(m.status ? { status: m.status } : {}),
  ...(m.order_id ? { order_id: m.order_id } : {}),
  ...(m.eta_min != null && m.eta_min > 0 ? { eta_min: String(m.eta_min) } : {}),
  ...(m.kitchen ? { kitchen: m.kitchen } : {}),
  ...(m.line ? { line: m.line } : {}),
  ...(m.kitchen_phone ? { kitchen_phone: m.kitchen_phone } : {}),
  ...(m.rider_phone ? { rider_phone: m.rider_phone } : {}),
  ...(m.call ? { call: m.call } : {}),
  ...(m.kind ? { kind: m.kind } : {}),
  ...(m.url ? { url: m.url } : {}),
});

// 24 Dec: old news never covers new. One key per order: for a phone without internet FCM keeps only the newest message of that order, so Delivered never waits behind On the way.
// How long it waits: a running step an hour; the end of an order as long as the card lives on the phone (8 hours), so an old card still gets its end; a kitchen's ring 10 minutes, like its web push.
// A kitchen's ring has no key: FCM keeps at most four keys for one phone, and a cook who comes back must hear about the fifth order too.
const END = new Set(["delivered", "cancelled"]);
export const fcmAndroid = (m: Message): { priority: "HIGH"; ttl: string; collapse_key?: string } => ({
  priority: "HIGH",
  ttl: `${m.kind ? 600 : END.has(m.status ?? "") ? 28800 : 3600}s`,
  ...(m.order_id && !m.kind ? { collapse_key: m.order_id } : {}),
});

// 24 Dec: one line of the notices. The whole message travels as `m`; the fields beside it are what the customer app from before reads (it draws its card from them).
// Old news never covers new: one key for each place on the phone, so Google keeps only the newest while the phone is offline. A ring has none (Google keeps at most four keys for a phone) and is sent again anyway.
// Silent words need no hurry; a sound, a ring and "take it away" do.
const FLAT = ["title", "body", "status", "order_id", "kitchen", "line", "kitchen_phone", "rider_phone", "call", "kind", "url"] as const;
export const noticeData = ({ message: m }: Row): Record<string, string> => ({
  m: JSON.stringify(m),
  ...Object.fromEntries(FLAT.filter((k) => m[k] != null && m[k] !== "").map((k) => [k, String(m[k])])),
  ...(typeof m.eta_min === "number" && m.eta_min > 0 ? { eta_min: String(m.eta_min) } : {}),
});
export const noticeAndroid = ({ message: m, ttl }: Row): { priority: "HIGH" | "NORMAL"; ttl: string; collapse_key?: string } => ({
  priority: m.level === "silent" && !m.stop ? "NORMAL" : "HIGH",
  ttl: `${ttl}s`,
  ...(m.level === "ring" || m.stop ? {} : { collapse_key: m.tag }),
});

export const fcm = (): Push => {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) throw new Error("FCM_SERVICE_ACCOUNT is not set");
  const sa = JSON.parse(raw) as ServiceAccount;
  if (!sa.project_id || !sa.client_email || !sa.private_key) {
    throw new Error("FCM_SERVICE_ACCOUNT missing required fields");
  }

  let cachedToken = "";
  let expiresAt = 0;
  let asking: Promise<string> | null = null;   // twenty messages at once ask for one login, not twenty

  const getAccessToken = (): Promise<string> => {
    if (cachedToken && Math.floor(Date.now() / 1000) < expiresAt - 60) return Promise.resolve(cachedToken);
    return (asking ??= login().finally(() => { asking = null; }));
  };
  const login = async (): Promise<string> => {
    const now = Math.floor(Date.now() / 1000);
    const tokenUrl = sa.token_uri ?? "https://oauth2.googleapis.com/token";

    const enc = new TextEncoder();
    const header = b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
    const claim = b64url(
      enc.encode(
        JSON.stringify({
          iss: sa.client_email,
          scope: "https://www.googleapis.com/auth/firebase.messaging",
          aud: tokenUrl,
          iat: now,
          exp: now + 3600,
        }),
      ),
    );
    const signingInput = `${header}.${claim}`;
    const key = await crypto.subtle.importKey(
      "pkcs8",
      pemToDer(sa.private_key),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(signingInput));
    const jwt = `${signingInput}.${b64url(new Uint8Array(sig))}`;

    const res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });
    if (!res.ok) throw new Error(`oauth token failed: ${res.status}`);
    const data = await res.json();
    cachedToken = data.access_token;
    expiresAt = now + Number(data.expires_in ?? 3600);
    return cachedToken;
  };

  const base = Deno.env.get("FCM_BASE") ?? "https://fcm.googleapis.com";   // a test points it at its own server
  const post = async (message: Record<string, unknown>): Promise<{ gone: boolean }> => {
    const accessToken = await getAccessToken();
    const res = await fetch(`${base}/v1/projects/${sa.project_id}/messages:send`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ message }),
      signal: AbortSignal.timeout(3000),   // one that hangs never holds the others
    });
    if (res.status === 404 || res.status === 410) return { gone: true };
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      if (text.includes("UNREGISTERED") || text.includes("Requested entity was not found") || text.includes("not a valid FCM registration token")) return { gone: true };
      if (res.status === 401) cachedToken = "";   // the login was taken back: ask for a new one next time
      throw new Error(`fcm send failed: ${res.status}`);
    }
    await res.body?.cancel();
    return { gone: false };
  };
  return {
    send: (_platform: Platform, token: string, m: Message) => post({ token, android: fcmAndroid(m), data: fcmData(m) }),
    notice: (row: Row) => post({ token: row.address, android: noticeAndroid(row), data: noticeData(row) }),
  };
};
