// Epic #1953: the shared setup for the sign-in step specs. The otp function (number, email, email-signup) and Supabase Auth's password sign-in are answered by the test.
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { setup, SESSION } from "./helpers";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
type Reply = { status: number; body: unknown; delayMs?: number };
export type Calls = { sends: any[]; verifies: any[]; claims: any[]; emails: any[]; signups: any[]; passwords: any[]; sessions: any[];
  send: Reply; verify: Reply; claim: Reply; email: Reply; signup: Reply; password: Reply };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const OWNER_JWT = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "old-user", role: "authenticated", is_anonymous: false, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
export const SIGNED_IN = { access_token: OWNER_JWT, token_type: "bearer", expires_in: 3600, refresh_token: "r2",
  user: { id: "old-user", aud: "authenticated", role: "authenticated", is_anonymous: false, app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" } };

export async function signinSetup(context: BrowserContext, page: Page, o: { email?: boolean; mobile?: boolean; google?: boolean; size?: { width: number; height: number }; intro?: boolean } = {}, initial: Partial<Calls> = {}) {
  await page.setViewportSize(o.size ?? { width: 390, height: 844 });
  const net = await setup(context, page, [], { guest: true, intro: o.intro ?? false });
  net.state.emailLogin = o.email ?? true;
  net.state.otpLogin = o.mobile ?? true;
  net.state.googleLogin = o.google ?? true;   // CR-0052: Google has its own switch; these steps are tested with every way on
  const c: Calls = { sends: [], verifies: [], claims: [], emails: [], signups: [], passwords: [], sessions: [],
    send: { status: 200, body: { ok: true, expires_in_s: 600 } }, verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210", user_id: SESSION } },
    claim: { status: 200, body: { ok: true, moved: 1 } }, email: { status: 200, body: { ok: true, state: "new" } },
    signup: { status: 200, body: { ok: true, signed_in: true, session: { access_token: OWNER_JWT, refresh_token: "r2", expires_in: 3600 } } }, password: { status: 200, body: SIGNED_IN }, ...initial };
  const reply = async (route: any, r: Reply) => { if (r.delayMs) await new Promise((d) => setTimeout(d, r.delayMs)); return route.fulfill({ status: r.status, headers: { ...CORS, "content-type": "application/json" }, body: typeof r.body === "string" ? r.body : JSON.stringify(r.body) }); };
  await context.route("https://test.supabase.co/functions/v1/otp/*", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const which = req.url().split("/").pop()!;
    const body = JSON.parse(req.postData() ?? "{}");
    if (which === "ready") return reply(route, { status: 200, body: { ok: true, ready: true } });
    if (which === "send") { c.sends.push(body); return reply(route, c.send); }
    if (which === "verify") { c.verifies.push(body); return reply(route, c.verify); }
    if (which === "email") { c.emails.push({ body, auth: req.headers()["authorization"] }); return reply(route, c.email); }
    if (which === "email-signup") { c.signups.push({ body, auth: req.headers()["authorization"] }); return reply(route, c.signup); }
    c.claims.push({ body, auth: req.headers()["authorization"] });
    return reply(route, c.claim);
  });
  await context.route("https://test.supabase.co/auth/v1/token?grant_type=password", async (route) => { c.passwords.push(JSON.parse(route.request().postData() ?? "{}")); return reply(route, c.password); });
  return { net, c };
}

export const slip = (page: Page) => page.getByRole("region", { name: "Welcome" });
export async function toMobile(page: Page) {
  await page.goto("/customer/");
  await slip(page).getByRole("button", { name: "Continue with mobile" }).click();
  await expect(slip(page).getByRole("heading", { name: "Where do we reach you?" })).toBeVisible();
}
export async function toEmail(page: Page) {
  await page.goto("/customer/");
  await slip(page).getByRole("button", { name: "Continue with email" }).click();
  await expect(slip(page).getByRole("heading", { name: "What is your email?" })).toBeVisible();
}
export async function toCode(page: Page, phone = "9876543210") {
  await toMobile(page);
  await slip(page).getByLabel("Mobile", { exact: true }).fill(phone);
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await expect(slip(page).getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible();
}
export async function typeCode(page: Page, code: string) {
  await expect(page.getByLabel("Digit 1")).toBeEnabled();
  await page.getByLabel("Digit 1").pressSequentially(code);
}
