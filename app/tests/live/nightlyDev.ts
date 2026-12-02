// Story 1864 layer (a): the nightly four-role run signs in its synthetic users on the DEV project only. Nothing here is in the app: the test runner makes the users through the
// Supabase Admin API with the dev service key, so no test sign-in exists that a customer could meet. "Prod refuses it" means this runner refuses before any call.
export const DEV_REF = "tmxyizmkpwwfyazvrfhw";
export type Role = "customer" | "kitchen" | "rider" | "rider2" | "admin";   // rider2: the second rider of the race test
export type Conn = { url: string; key: string; fetch?: typeof fetch };
export type Session = { userId: string; accessToken: string; refreshToken: string; email: string };

/** The project ref of https://<ref>.supabase.co, or null for any other address. */
export const refOfUrl = (u: string): string | null => /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(u)?.[1] ?? null;

const claims = (jwt: string): Record<string, unknown> | null => {
  const part = jwt.split(".")[1];
  if (!part) return null;
  try { return JSON.parse(Buffer.from(part, "base64url").toString("utf8")); } catch { return null; }
};
/** The `ref` claim inside a Supabase key (read from the key itself, no network). */
export const refOfKey = (jwt: string): string | null => {
  const r = claims(jwt)?.ref;
  return typeof r === "string" && r ? r : null;
};

/** Throws unless the URL and the key both belong to the dev project and the key is a service role key. */
export function assertDev(url: string, key: string): void {
  if (refOfUrl(url) !== DEV_REF) throw new Error("nightly: the URL is not the dev project, refusing");
  if (refOfKey(key) !== DEV_REF) throw new Error("nightly: the key is not the dev project's, refusing");
  if (claims(key)?.role !== "service_role") throw new Error("nightly: the key is not a service role key, refusing");
}

export const nightlyEmail = (role: Role): string => `nightly-${role}@example.com`;   // example.com cannot receive mail
const NIGHTLY_EMAILS = new Set((["customer", "kitchen", "rider", "rider2", "admin"] as Role[]).map(nightlyEmail));

const call = async (c: Conn, method: string, path: string, body?: unknown) => {
  assertDev(c.url, c.key);
  const res = await (c.fetch ?? fetch)(c.url + path, { method, headers: { apikey: c.key, authorization: `Bearer ${c.key}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, json: (await res.json().catch(() => null)) as any };
};

const listUsers = async (c: Conn): Promise<{ id: string; email?: string; user_metadata?: { nightly?: boolean } }[]> => {
  const all: { id: string }[] = [];
  for (let page = 1; page < 50; page++) {
    const r = await call(c, "GET", `/auth/v1/admin/users?page=${page}&per_page=200`);
    const users = r.json?.users ?? [];
    all.push(...users);
    if (users.length < 200) break;
  }
  return all;
};

/** Makes (or refreshes) the role's synthetic user, gives it a fresh password nobody stores, and signs in. */
export async function signInAs(role: Role, c: Conn): Promise<Session> {
  assertDev(c.url, c.key);   // before any call
  const email = nightlyEmail(role);
  const password = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const body = { email, password, email_confirm: true, user_metadata: { nightly: true, role } };
  let made = await call(c, "POST", "/auth/v1/admin/users", body);
  if (made.status === 422) {   // it exists from an earlier run: new password, same user
    const old = (await listUsers(c)).find((u) => u.email === email);
    if (!old) throw new Error("nightly: the user exists but cannot be found");
    made = await call(c, "PUT", `/auth/v1/admin/users/${old.id}`, { password, user_metadata: { nightly: true, role } });
  }
  if (made.status >= 300 || !made.json?.id) throw new Error(`nightly: could not make the ${role} user (${made.status})`);
  const tok = await call(c, "POST", "/auth/v1/token?grant_type=password", { email, password });
  if (tok.status >= 300 || !tok.json?.access_token) throw new Error(`nightly: could not sign in the ${role} user (${tok.status})`);
  return { userId: made.json.id, accessToken: tok.json.access_token, refreshToken: tok.json.refresh_token, email };
}

/** Deletes the users the nightly run made: marked user_metadata.nightly AND one of the four nightly addresses. A user can set its own metadata, so the mark alone is not enough. */
export async function cleanupNightlyUsers(c: Conn): Promise<void> {
  assertDev(c.url, c.key);
  for (const u of await listUsers(c)) if (u.user_metadata?.nightly === true && u.email && NIGHTLY_EMAILS.has(u.email)) await call(c, "DELETE", `/auth/v1/admin/users/${u.id}`);
}
