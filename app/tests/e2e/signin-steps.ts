// Epic #1953: the shared setup for the sign-in step specs. The otp function and Supabase Auth's email code routes are answered by the test.
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { setup, SESSION } from "./helpers";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
type Reply = { status: number; body: unknown; delayMs?: number };
export type Calls = { sends: any[]; verifies: any[]; claims: any[]; emailLinks: any[]; emailOtps: any[]; emailVerifies: any[]; sessions: any[];
  send: Reply; verify: Reply; claim: Reply; emailLink: Reply; emailOtp: Reply; emailVerify: Reply };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const OWNER_JWT = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "old-user", role: "authenticated", is_anonymous: false, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
export const SIGNED_IN = { access_token: OWNER_JWT, token_type: "bearer", expires_in: 3600, refresh_token: "r2",
  user: { id: "old-user", aud: "authenticated", role: "authenticated", is_anonymous: false, app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" } };

export async function signinSetup(context: BrowserContext, page: Page, o: { email?: boolean; mobile?: boolean; size?: { width: number; height: number } } = {}, initial: Partial<Calls> = {}) {
  await page.setViewportSize(o.size ?? { width: 390, height: 844 });
  const net = await setup(context, page, [], { guest: true });
  net.state.emailLogin = o.email ?? true;
  net.state.otpLogin = o.mobile ?? true;
  const c: Calls = { sends: [], verifies: [], claims: [], emailLinks: [], emailOtps: [], emailVerifies: [], sessions: [],
    send: { status: 200, body: { ok: true, expires_in_s: 600 } }, verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210", user_id: SESSION } },
    claim: { status: 200, body: { ok: true, moved: 1 } }, emailLink: { status: 200, body: { id: SESSION, aud: "authenticated", role: "authenticated", is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" } },
    emailOtp: { status: 200, body: {} }, emailVerify: { status: 200, body: SIGNED_IN }, ...initial };
  const reply = async (route: any, r: Reply) => { if (r.delayMs) await new Promise((d) => setTimeout(d, r.delayMs)); return route.fulfill({ status: r.status, headers: { ...CORS, "content-type": "application/json" }, body: typeof r.body === "string" ? r.body : JSON.stringify(r.body) }); };
  await context.route("https://test.supabase.co/functions/v1/otp/*", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const which = req.url().split("/").pop()!;
    const body = JSON.parse(req.postData() ?? "{}");
    if (which === "ready") return reply(route, { status: 200, body: { ok: true, ready: true } });
    if (which === "send") { c.sends.push(body); return reply(route, c.send); }
    if (which === "verify") { c.verifies.push(body); return reply(route, c.verify); }
    c.claims.push({ body, auth: req.headers()["authorization"] });
    return reply(route, c.claim);
  });
  await context.route("https://test.supabase.co/auth/v1/user**", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    c.emailLinks.push(JSON.parse(route.request().postData() ?? "{}"));
    return reply(route, c.emailLink);
  });
  await context.route("https://test.supabase.co/auth/v1/otp**", async (route) => { c.emailOtps.push(JSON.parse(route.request().postData() ?? "{}")); return reply(route, c.emailOtp); });
  await context.route("https://test.supabase.co/auth/v1/verify**", async (route) => { c.emailVerifies.push(JSON.parse(route.request().postData() ?? "{}")); return reply(route, c.emailVerify); });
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
