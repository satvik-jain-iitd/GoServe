// The locked states of CUSTOMER-003 to 006 in the layout of CR-0192: no photo, the answer under the green top. Same steps as the gate's way-in.spec.ts and other-moments.spec.ts.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { signinSetup, type Calls } from "/home/claude/gs-fix/app/tests/e2e/signin-steps";
import { phoneOf, sizeOf } from "/home/claude/gs-fix/app/tests/e2e/locked/moment";
const OUT = "/home/claude/work/still/out2";
type On = { email?: boolean; google?: boolean };
async function open(context: BrowserContext, page: Page, name: string, on: On = {}, initial: Partial<Calls> = {}) {
  await signinSetup(context, page, { email: !!on.email, google: !!on.google, size: sizeOf(name) }, initial);
  await phoneOf(context, page, name); await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible(); await expect(page.locator(".ui-start, .ui-open")).toHaveCount(0, { timeout: 10_000 });
}
async function snap(page: Page, name: string, blur = false) {
  if (blur) await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const r = await page.evaluate(() => {
    const q = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
    const photo = q(".ui-ask .ui-food, .ui-ask .ui-reel"), answer = q(".ui-ask-answer"), top = q(".ui-ask-top"), sub = q(".ui-ask-sub");
    if (photo) photo.style.display = "none";
    document.querySelectorAll<HTMLElement>(".ui-ask-gap").forEach((g) => { g.style.flex = "none"; });
    const under = Math.max(top.getBoundingClientRect().bottom, sub.getBoundingClientRect().bottom + 14) + 22;
    answer.style.marginTop = "0px"; answer.style.marginTop = `${Math.round(under - answer.getBoundingClientRect().top)}px`;
    const a = answer.getBoundingClientRect(); return [Math.round(a.top), Math.round(a.bottom), innerHeight];
  });
  console.log(`${name}: answer ${r[0]}..${r[1]} of ${r[2]}`);
  await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/${name}.png` });
}
const number = async (page: Page) => { await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); };
const code = async (page: Page) => { await number(page); await page.getByRole("button", { name: "Send code" }).click(); await expect(page.getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible(); };
const email = async (page: Page, words = "asha@example.com") => { await page.getByRole("button", { name: "Continue with email" }).click(); await page.getByLabel("Email").fill(words); };
const LINE = "Could not reach GoServe. Try again.";

for (const name of ["mm-003o-d", "mm-003o-n"]) test(name, async ({ context, page }) => { await open(context, page, name, { google: true }); await number(page); await snap(page, name, true); });
for (const name of ["v3-003-d", "v3-003-n", "v3-003-360"]) test(name, async ({ context, page }) => { await open(context, page, name); await number(page); await snap(page, name, true); });
for (const name of ["mm-003e-d", "mm-003e-n"]) test(name, async ({ context, page }) => { await open(context, page, name, {}, { send: { status: 502, body: "no" } }); await number(page); await page.getByRole("button", { name: "Send code" }).click(); await expect(page.getByText(LINE)).toBeVisible(); await snap(page, name); });
test("v3-003-w-n", async ({ context, page }) => { await context.route("**/functions/v1/otp/send", () => new Promise(() => undefined)); await open(context, page, "v3-003-w-n"); await context.route("**/functions/v1/otp/send", () => new Promise(() => undefined)); await number(page); await page.getByRole("button", { name: "Send code" }).click(); await page.waitForTimeout(500); await snap(page, "v3-003-w-n"); });
for (const name of ["v3-004-wait", "v3-004-wait-n"]) test(name, async ({ context, page }) => { await open(context, page, name); await code(page); await snap(page, name); });
for (const name of ["v3-004-after", "v3-004-after-n", "v3-004-360"]) test(name, async ({ context, page }) => { await page.clock.install(); await open(context, page, name); await code(page); await page.clock.runFor(31_000); await expect(page.getByRole("button", { name: "Get a call" })).toBeVisible(); await snap(page, name); });
for (const [name, error, text] of [["mm-004w-d", "wrong_code", "That code is not right. Type it again."], ["mm-004w-n", "wrong_code", "That code is not right. Type it again."], ["mm-004x-d", "code_expired", "This code is too old. Get a new one."], ["mm-004x-n", "code_expired", "This code is too old. Get a new one."]]) test(name, async ({ context, page }) => {
  await page.clock.install(); await open(context, page, name, {}, { verify: { status: 422, body: { ok: false, error, message: "server words" } } }); await code(page); await page.clock.runFor(31_000);
  await page.getByLabel("Digit 1").pressSequentially("111111"); await expect(page.getByText(text)).toBeVisible(); await snap(page, name);
});
test("v3-004-test", async ({ context, page }) => { await open(context, page, "v3-004-test", {}, { send: { status: 200, body: { ok: true, expires_in_s: 600, sent: false } } }); await code(page); await snap(page, "v3-004-test"); });
test("v3-004-w-n", async ({ context, page }) => { await open(context, page, "v3-004-w-n"); await context.route("**/functions/v1/otp/verify", () => new Promise(() => undefined)); await code(page); await page.getByLabel("Digit 1").pressSequentially("472901"); await page.waitForTimeout(500); await snap(page, "v3-004-w-n"); });
for (const name of ["mm-005-d", "mm-005-n", "mm-005-s"]) test(name, async ({ context, page }) => { await open(context, page, name, { email: true }); await email(page); await snap(page, name, true); });
for (const name of ["mm-005e-d", "mm-005e-n"]) test(name, async ({ context, page }) => { await open(context, page, name, { email: true }); await email(page, "asha@example"); await page.keyboard.press("Enter"); await snap(page, name); });
for (const name of ["mm-005g-d", "mm-005g-n"]) test(name, async ({ context, page }) => { await open(context, page, name, { email: true, google: true }, { email: { status: 200, body: { ok: true, state: "google" } } }); await email(page); await page.getByRole("button", { name: "Continue" }).click(); await expect(page.getByText("This email signs in with Google.")).toBeVisible(); await snap(page, name); });
for (const [name, state] of [["mm-006-d", "password"], ["mm-006-n", "password"], ["mm-006-s", "password"], ["mm-006n-d", "new"], ["mm-006n-n", "new"], ["mm-006w-d", "password"], ["mm-006w-n", "password"]]) test(name, async ({ context, page }) => {
  await open(context, page, name, { email: true }, { email: { status: 200, body: { ok: true, state } }, password: { status: 400, body: { error: "invalid_grant" } } }); await email(page); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password").fill("sample-pass"); if (state === "new") await page.getByRole("button", { name: "Show" }).click();
  if (name.startsWith("mm-006w")) { await page.getByRole("button", { name: "Sign in", exact: true }).click(); await expect(page.getByText("Wrong password.")).toBeVisible(); }
  await snap(page, name, !name.startsWith("mm-006w"));
});
