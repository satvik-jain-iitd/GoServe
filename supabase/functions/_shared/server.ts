// Which server this is, and who knocks. A test double (made-up payments, a sign-in code everybody knows) may only answer on the test server or on a developer's own machine.
export { fakeAllowed as testServer } from "./gateway.ts";

/** The caller's internet address, for the ceilings on sign-in codes. Supabase's own edge writes the first one in the list; anything that does not look like an address is none. */
export const callerIp = (req: Request): string | null => {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return /^[0-9a-f.:]{3,45}$/i.test(ip) ? ip : null;
};

// Our keys for Supabase, in one place (system design review, 24 Dec 2026). Supabase takes its old keys (two long tokens) out of service in early 2027. The new ones (sb_secret_, sb_publishable_)
// are no tokens and are refused in the authorization header, where fourteen files put them. On the day of the change: set the secret LEGACY_KEYS to "off", first on the test server.
const named = (list: string): string | undefined => { try { return (JSON.parse(Deno.env.get(list) ?? "{}") as Record<string, string>).default || undefined; } catch { return undefined; } };
const oldOff = () => Deno.env.get("LEGACY_KEYS") === "off";
export const serverKey = (): string => (oldOff() ? named("SUPABASE_SECRET_KEYS") : undefined) ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
export const publicKey = (): string => (oldOff() ? named("SUPABASE_PUBLISHABLE_KEYS") : undefined) ?? Deno.env.get("SUPABASE_ANON_KEY")!;
/** What a call to our own server carries: the key, and the old kind also as a token. */
export const keyHeaders = (key: string, json = true): Record<string, string> => ({ apikey: key, ...(key.startsWith("sb_") ? {} : { authorization: `Bearer ${key}` }), ...(json ? { "content-type": "application/json" } : {}) });
