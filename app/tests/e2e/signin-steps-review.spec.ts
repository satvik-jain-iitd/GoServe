// Design review, SCREEN-005 and SCREEN-006 (owner, 10 Dec 2026): cards CR-0017 to CR-0023 of the change document.
// CR-0017/CR-0020: the cursor waits in the field when the number, email and password steps open. CR-0018: a part email says what is missing.
// CR-0019/CR-0022: while the email or password is checked, Continue keeps its word and shows the bar; the field and the links rest; leaving drops the answer.
// CR-0021: Show and Change email get a 48 px touch area. CR-0023: the password step has Other ways to sign in.
import { test, expect, type Page } from "@playwright/test";
import { signinSetup, slip, toEmail, toMobile } from "./signin-steps";

const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "");
async function toPassword(page: Page, email = "asha@example.com") {
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill(email);
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("heading", { name: /Set a password|Enter your password/ })).toBeVisible();
}

test("CR-0017 the cursor waits in the field when the email step and the number step open", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  await expect.poll(() => focusedId(page)).toBe("otp-email");
  expect(await slip(page).locator(".otp-box").evaluate((b) => getComputedStyle(b).borderTopWidth)).toBe("2px");
  await toMobile(page);
  await expect.poll(() => focusedId(page)).toBe("otp-phone");
});

test("CR-0020 the cursor waits in the password field when the step opens", async ({ page, context }) => {
  await signinSetup(context, page);
  await toPassword(page);
  await expect.poll(() => focusedId(page)).toBe("otp-password");
});

test("CR-0018 an email that is not complete says so when the field is left; nothing moves", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  const line = slip(page).locator(".ui-signin-line");
  const go = slip(page).getByRole("button", { name: "Continue" });
  await expect(line).toHaveText("Enter your email.");
  const at = await go.boundingBox();
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example");
  await slip(page).locator(".ui-welcome-title").click();   // the field is left
  await expect(line).toHaveText("Enter your full email, like name@example.com.");
  await expect(line).toHaveClass(/ui-reason/);   // a hint in grey, not an error
  expect(await go.boundingBox()).toEqual(at);
  await expect(go).toBeDisabled();
  await slip(page).getByLabel("Email", { exact: true }).pressSequentially(".com");
  await expect(line).toHaveText("");
  await expect(go).toBeEnabled();
  await slip(page).getByLabel("Email", { exact: true }).fill("");
  await expect(line).toHaveText("Enter your email.");
});

test("CR-0018 the keypad's Next key on a part email says what is missing", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@");
  await slip(page).getByLabel("Email", { exact: true }).press("Enter");
  await expect(slip(page).locator(".ui-signin-line")).toHaveText("Enter your full email, like name@example.com.");
});

test("CR-0019 while the email is checked: Continue keeps its word and shows the bar, the field and Other ways rest", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { email: { status: 200, body: { ok: true, state: "new" }, delayMs: 2500 } });
  await toEmail(page);
  const field = slip(page).getByLabel("Email", { exact: true });
  await field.fill("asha@example.com");
  const go = slip(page).getByRole("button", { name: "Continue" });
  await go.click();
  await expect(go).toHaveAttribute("aria-busy", "true");
  await expect(go).toHaveText("Continue");
  await expect(go).toBeEnabled();
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(1);
  await expect(field).toHaveJSProperty("readOnly", true);
  const other = slip(page).getByRole("button", { name: "Other ways to sign in" });
  await expect(other).toHaveAttribute("aria-disabled", "true");
  await expect.poll(() => other.evaluate((b) => getComputedStyle(b).opacity)).toBe("0.5");
  await expect(page.getByRole("status").filter({ hasText: "Checking email" })).toHaveCount(1);
  await go.click();   // a second tap asks once
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();
  expect(c.emails).toHaveLength(1);
});

test("CR-0019 the phone's Back while the email is checked: the welcome stays when the answer comes", async ({ page, context }) => {
  await signinSetup(context, page, {}, { email: { status: 200, body: { ok: true, state: "new" }, delayMs: 1500 } });
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await page.goBack();
  await expect(slip(page).getByRole("button", { name: "Continue with email" })).toBeVisible();
  await page.waitForTimeout(2200);   // the answer has come
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toHaveCount(0);
  await expect(slip(page).getByRole("button", { name: "Continue with email" })).toBeVisible();
});

test("CR-0019 the phone's Back while the code is sent: the welcome stays when the answer comes", async ({ page, context }) => {
  await signinSetup(context, page, {}, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 1500 } });
  await toMobile(page);
  await slip(page).getByLabel("Mobile", { exact: true }).fill("9876543210");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await page.goBack();
  await expect(slip(page).getByRole("button", { name: "Continue with mobile" })).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(slip(page).getByRole("heading", { name: "Enter the 6 digit code" })).toHaveCount(0);
});

test("CR-0021 Show and Change email answer a tap 1.5 px outside their words; a tap on the typed text lands in the field", async ({ page, context }) => {
  await signinSetup(context, page);
  await toPassword(page);
  const field = slip(page).getByLabel("Password", { exact: true });
  await field.fill("secret-pass");
  const show = slip(page).getByRole("button", { name: "Show" });
  const s = (await show.boundingBox())!;
  const fieldBox = (await field.boundingBox())!;
  await page.mouse.click(s.x + s.width / 2, fieldBox.y + 1.5);   // inside the field's height, above the words
  await expect(slip(page).getByRole("button", { name: "Hide" })).toBeVisible();
  await page.mouse.click(fieldBox.x + 20, fieldBox.y + fieldBox.height / 2);   // the typed text
  await expect.poll(() => focusedId(page)).toBe("otp-password");
  const change = slip(page).getByRole("button", { name: "Change email" });
  const ch = (await change.boundingBox())!;
  const area = await change.evaluate((b) => { const a = getComputedStyle(b, "::after"); return { h: a.height, w: a.width }; });
  expect(area.h).toBe("48px");
  await page.mouse.click(ch.x + ch.width / 2, ch.y - 1.5);
  await expect(slip(page).getByRole("heading", { name: "What is your email?" })).toBeVisible();
});

test("CR-0022 while the password is checked: Continue keeps its word and the bar; the field, Show and Change email rest", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { signup: { status: 200, body: { ok: false, error: "weak_password", message: "Pick a longer password." }, delayMs: 2500 } });
  await toPassword(page);
  const field = slip(page).getByLabel("Password", { exact: true });
  await field.fill("secret-pass");
  const go = slip(page).getByRole("button", { name: "Continue" });
  await go.click();
  await expect(go).toHaveAttribute("aria-busy", "true");
  await expect(go).toHaveText("Continue");
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(1);
  await expect(field).toHaveJSProperty("readOnly", true);
  await expect.poll(() => slip(page).locator(".ui-code-row").evaluate((r) => getComputedStyle(r).opacity)).toBe("0.5");
  await expect.poll(() => slip(page).locator(".otp-box.ui-pw").evaluate((r) => getComputedStyle(r).opacity)).toBe("0.5");
  await expect(page.getByRole("status").filter({ hasText: "Signing in" })).toHaveCount(1);
  await expect(slip(page).getByRole("alert")).not.toHaveText("");   // on an error the line shows and everything wakes
  await expect(field).toHaveJSProperty("readOnly", false);
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(0);
  expect(c.signups).toHaveLength(1);
});

test("CR-0023 the password step has Other ways to sign in above Continue; it goes to the welcome and keeps the email", async ({ page, context }) => {
  await signinSetup(context, page);
  await toPassword(page);
  const other = slip(page).getByRole("button", { name: "Other ways to sign in" });
  const go = slip(page).getByRole("button", { name: "Continue" });
  await expect(other).toBeVisible();
  expect((await other.boundingBox())!.y).toBeLessThan((await go.boundingBox())!.y);
  await slip(page).getByLabel("Password", { exact: true }).fill("secret-pass");
  await other.click();
  await expect(slip(page).getByRole("button", { name: "Continue with email" })).toBeVisible();
  await slip(page).getByRole("button", { name: "Continue with email" }).click();
  await expect(slip(page).getByLabel("Email", { exact: true })).toHaveValue("asha@example.com");
});
