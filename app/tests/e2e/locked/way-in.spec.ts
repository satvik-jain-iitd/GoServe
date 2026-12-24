// Stage 2 of the locked design: the welcome, the number, the code, the email and the password (CUSTOMER-002 to 006).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { signinSetup, type Calls } from "../signin-steps";
import { locked } from "./locked";
import { phoneOf, sizeOf } from "./moment";

type On = { email?: boolean; google?: boolean };
async function open(context: BrowserContext, page: Page, name: string, on: On = {}, initial: Partial<Calls> = {}) {
  const r = await signinSetup(context, page, { email: !!on.email, google: !!on.google, size: sizeOf(name) }, initial);
  await phoneOf(context, page, name);
  await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible();
  await expect(page.locator(".ui-start, .ui-open")).toHaveCount(0);
  return r;
}
const photosHere = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-ask img")].every((i) => i.complete && i.naturalWidth > 0));
const number = async (page: Page) => { await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await photosHere(page); };
const REEL = /photo extra: 20,(99|109) (320|372)×/, G = /photo extra: 99,853/;   // the reel's photos and Google's own mark are looked at by eye
const LINE = "Could not reach GoServe. Try again.";
const NEW_WORDS = /Hot meals|By continuing|18 or older|“(Terms|and|Privacy|to)”|button.*(Terms|Privacy)/;   // these drawings are older than CR-0188; its words are held by ph-c-002-d in other-moments.spec.ts

for (const [name, on] of [["v3-002-d"], ["v3-002-n"], ["v3-002-360"], ["v3-002-360n"], ["v3-002-two", { google: true }], ["v3-002-three", { google: true, email: true }], ["v3-002-three-n", { google: true, email: true }], ["v3-002-three-360", { google: true, email: true }]] as [string, On?][]) {
  test(`${name}: the welcome`, async ({ context, page }) => { await open(context, page, name, on); await photosHere(page); await locked(page, name, { known: [NEW_WORDS, REEL, /(20,839 372|144,840 124|267,840 124)|icon colour: 68,853/] }); });
}
for (const name of ["mm-002e-d", "mm-002e-n"]) test(`${name}: Google with no internet says so`, async ({ context, page }) => {
  await open(context, page, name, { google: true }); await context.setOffline(true); await page.getByRole("button", { name: "Continue with Google" }).click(); await locked(page, name, { known: [NEW_WORDS, REEL, G, /Continue with|icon|button|“Continue|: 20,839|206,840/] });
});
for (const name of ["mm-003o-d", "mm-003o-n"]) test(`${name}: the number with another way on`, async ({ context, page }) => { await open(context, page, name, { google: true }); await number(page); await locked(page, name, { blur: true }); });
for (const name of ["v3-003-d", "v3-003-n", "v3-003-360"]) test(`${name}: the number`, async ({ context, page }) => { await open(context, page, name); await number(page); await locked(page, name, { blur: true }); });
for (const name of ["mm-003e-d", "mm-003e-n"]) test(`${name}: the server does not answer`, async ({ context, page }) => {
  await open(context, page, name, {}, { send: { status: 502, body: "no" } }); await number(page); await page.getByRole("button", { name: "Send code" }).click(); await expect(page.getByText(LINE)).toBeVisible(); await locked(page, name);
});
const code = async (page: Page) => { await number(page); await page.getByRole("button", { name: "Send code" }).click(); await expect(page.getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible(); };
for (const name of ["v3-004-wait", "v3-004-wait-n"]) test(`${name}: the code, waiting`, async ({ context, page }) => { await open(context, page, name); await code(page); await locked(page, name, { alias: { "30 sec": "30 sec" } }); });
for (const name of ["v3-004-after", "v3-004-after-n", "v3-004-360"]) test(`${name}: no code after 30 seconds`, async ({ context, page }) => {
  await page.clock.install(); await open(context, page, name); await code(page); await page.clock.runFor(31_000); await expect(page.getByRole("button", { name: "Get a call" })).toBeVisible(); await locked(page, name);
});
for (const [name, error, text] of [["mm-004w-d", "wrong_code", "That code is not right. Type it again."], ["mm-004w-n", "wrong_code", "That code is not right. Type it again."], ["mm-004x-d", "code_expired", "This code is too old. Get a new one."]]) test(`${name}: ${error}`, async ({ context, page }) => {
  await page.clock.install(); await open(context, page, name, {}, { verify: { status: 422, body: { ok: false, error, message: "server words" } } }); await code(page); await page.clock.runFor(31_000);
  await page.getByLabel("Digit 1").pressSequentially("111111"); await expect(page.getByText(text)).toBeVisible(); await locked(page, name, { known: [/Verify|ground: 20,839/] });
});
test("v3-004-test: the test phase says that no SMS is sent", async ({ context, page }) => {
  await open(context, page, "v3-004-test", {}, { send: { status: 200, body: { ok: true, expires_in_s: 600, sent: false } } }); await code(page); await locked(page, "v3-004-test", { known: [/“Change/] });   // the code's own Change, 5 px to the right of the drawing
});
const email = async (page: Page, words = "asha@example.com") => { await page.getByRole("button", { name: "Continue with email" }).click(); await page.getByLabel("Email").fill(words); await photosHere(page); };
for (const name of ["mm-005-d", "mm-005-n", "mm-005-s"]) test(`${name}: the email`, async ({ context, page }) => { await open(context, page, name, { email: true }); await email(page); await locked(page, name, { blur: true }); });
for (const name of ["mm-005e-d", "mm-005e-n"]) test(`${name}: an email that is not complete`, async ({ context, page }) => { await open(context, page, name, { email: true }); await email(page, "asha@example"); await page.keyboard.press("Enter"); await locked(page, name, { known: [/20,751 372×48/] }); });   // the cursor stays in the field, so its edge is the app's focus edge
for (const name of ["mm-005g-d", "mm-005g-n"]) test(`${name}: an email that signs in with Google`, async ({ context, page }) => {
  await open(context, page, name, { email: true, google: true }, { email: { status: 200, body: { ok: true, state: "google" } } }); await email(page); await page.getByRole("button", { name: "Continue" }).click(); await expect(page.getByText("This email signs in with Google.")).toBeVisible(); await locked(page, name);
});
for (const [name, state] of [["mm-006-d", "password"], ["mm-006-n", "password"], ["mm-006-s", "password"], ["mm-006n-d", "new"], ["mm-006w-d", "password"], ["mm-006w-n", "password"]]) test(`${name}: the password`, async ({ context, page }) => {
  await open(context, page, name, { email: true }, { email: { status: 200, body: { ok: true, state } }, password: { status: 400, body: { error: "invalid_grant" } } }); await email(page); await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password").fill("sample-pass");
  if (state === "new") await page.getByRole("button", { name: "Show" }).click();
  if (name.startsWith("mm-006w")) { await page.getByRole("button", { name: "Sign in", exact: true }).click(); await expect(page.getByText("Wrong password.")).toBeVisible(); }
  await locked(page, name, { blur: true, known: name.startsWith("mm-006w") ? [/20,751 372×48/, /21,753 370×44/] : undefined });   // the wrong field: the drawing has a thin frame inside a frame, the app one frame
});
