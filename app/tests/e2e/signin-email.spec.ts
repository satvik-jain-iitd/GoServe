// Epic #1953, the email and password way (customer app only, owner, 6 Dec 2026; frames canvas-work/signin-frames/pb1.html and pb2.html).
// The email step asks the server what to show (/otp/email): a new email sets a password (/otp/email-signup makes the account and signs it in), an email
// with a password enters it (Supabase's own password sign-in), a Google email says so. Then /otp/claim moves the guest's orders with the guest's own token.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { signinSetup, slip, toEmail, OWNER_JWT } from "./signin-steps";

const field = (page: any) => slip(page).getByLabel("Email", { exact: true });
const pw = (page: any) => slip(page).getByLabel("Password", { exact: true });
async function toPassword(page: any, email = "asha@example.com") {
  await toEmail(page);
  await field(page).fill(email);
  await slip(page).getByRole("button", { name: "Continue" }).click();
}

test("E1 the email step: a field of type email for password managers, the line, Continue last", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  await expect(field(page)).toHaveAttribute("type", "email");
  await expect(field(page)).toHaveAttribute("autocomplete", "username");
  await expect(slip(page).getByText("Enter your email.")).toBeVisible();
  const btns = await slip(page).locator(".ui-btn").evaluateAll((bs) => bs.map((b) => b.textContent));
  expect(btns).toEqual(["Other ways to sign in", "Continue"]);
});

test("E2 a bad shape keeps Continue asleep; spaces and capitals are cleaned; the guest's own token asks", async ({ page, context }) => {
  const { c } = await signinSetup(context, page);
  await toEmail(page);
  const go = slip(page).getByRole("button", { name: "Continue" });
  for (const bad of ["a@b", "a b@c.com", "a@@b.com", "asha@example.com."]) { await field(page).fill(bad); await expect(go).toBeDisabled(); }
  await field(page).fill("  Asha@Example.com ");
  await go.click();
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();
  expect(c.emails.map((e) => e.body)).toEqual([{ email: "asha@example.com" }]);
  expect(c.emails[0].auth).not.toBe(`Bearer ${OWNER_JWT}`);
});

test("E3 the keyboard's Enter key continues, as a tap on Continue", async ({ page, context }) => {
  const { c } = await signinSetup(context, page);
  await toEmail(page);
  await field(page).fill("asha@example.com");
  await field(page).press("Enter");
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();
  expect(c.emails.length).toBe(1);
});

test("E4 a new email: Set a password, Show and Hide, 8 or more, then the account is made and the guest's orders move", async ({ page, context }) => {
  const { c } = await signinSetup(context, page);
  await toPassword(page);
  await expect(slip(page).getByText("For asha@example.com")).toBeVisible();
  await expect(pw(page)).toHaveAttribute("type", "password");
  await expect(pw(page)).toHaveAttribute("autocomplete", "new-password");
  await expect(slip(page).getByText("8 characters or more")).toBeVisible();
  await expect(slip(page).getByRole("button", { name: "Change email" })).toBeVisible();
  const go = slip(page).getByRole("button", { name: "Continue" });
  await pw(page).fill("1234567");
  await expect(go).toBeDisabled();
  await slip(page).getByRole("button", { name: "Show" }).click();
  await expect(pw(page)).toHaveAttribute("type", "text");
  await slip(page).getByRole("button", { name: "Hide" }).click();
  await expect(pw(page)).toHaveAttribute("type", "password");
  await pw(page).fill("kitchen-door-42");
  await go.click();
  await expect(slip(page)).toHaveCount(0);
  expect(c.signups.map((s) => s.body)).toEqual([{ email: "asha@example.com", password: "kitchen-door-42" }]);
  expect(c.claims.length).toBe(1);
  expect(c.claims[0].auth).toBe(`Bearer ${OWNER_JWT}`);
  expect(c.claims[0].body.guest_token).toBe(c.signups[0].auth.replace("Bearer ", ""));
});

test("E5 an email with a password: Enter your password, Supabase's own password sign-in, then the orders move", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { email: { status: 200, body: { ok: true, state: "password" } } });
  await toPassword(page);
  await expect(slip(page).getByRole("heading", { name: "Enter your password" })).toBeVisible();
  await expect(pw(page)).toHaveAttribute("autocomplete", "current-password");
  await expect(slip(page).getByText("8 characters or more")).toHaveCount(0);
  await pw(page).fill("old-pass");
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page)).toHaveCount(0);
  expect(c.passwords).toEqual([{ email: "asha@example.com", password: "old-pass", gotrue_meta_security: {} }]);
  expect(c.signups).toEqual([]);
  expect(c.claims.length).toBe(1);
});

test("E6 a wrong password: the true line, and the way out next to it", async ({ page, context }) => {
  await signinSetup(context, page, {}, { email: { status: 200, body: { ok: true, state: "password" } }, password: { status: 400, body: { code: "invalid_credentials", error: "invalid_grant", error_description: "Invalid login credentials" } } });
  await toPassword(page);
  await pw(page).fill("wrong-one");
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("alert")).toHaveText("Wrong password. Forgot it? Change email or use another way.");
  await expect(slip(page).getByRole("button", { name: "Change email" })).toBeVisible();
});

test("E7 a Google email stays on the email step and says to use Google", async ({ page, context }) => {
  await signinSetup(context, page, {}, { email: { status: 200, body: { ok: true, state: "google" } } });
  await toPassword(page, "ravi@example.com");
  await expect(slip(page).getByRole("alert")).toHaveText("This email signs in with Google. Tap Other ways to sign in, then Google.");
  await expect(field(page)).toBeVisible();
});

test("E8 a refusal from the server shows the server's own words", async ({ page, context }) => {
  await signinSetup(context, page, {}, { email: { status: 403, body: { ok: false, error: "not_a_customer", message: "This email is for GoServe staff. Staff sign in with Google on the staff app." } } });
  await toPassword(page);
  await expect(slip(page).getByRole("alert")).toHaveText("This email is for GoServe staff. Staff sign in with Google on the staff app.");
});

test("E9 Change email goes back with the email kept and the password gone", async ({ page, context }) => {
  await signinSetup(context, page);
  await toPassword(page);
  await pw(page).fill("kitchen-door-42");
  await slip(page).getByRole("button", { name: "Change email" }).click();
  await expect(field(page)).toHaveValue("asha@example.com");
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(pw(page)).toHaveValue("");
});

test("E10 two sign-ups at once: the second gets the server's true line", async ({ page, context }) => {
  await signinSetup(context, page, {}, { signup: { status: 409, body: { ok: false, error: "email_in_use", message: "This email already has a GoServe account. Enter its password." } } });
  await toPassword(page);
  await pw(page).fill("kitchen-door-42");
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("alert")).toHaveText("This email already has a GoServe account. Enter its password.");
});

test("E11 the email code way is gone from the app's own code", () => {
  const files = (d: string): string[] => readdirSync(d).flatMap((f) => statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]);
  const hits = files("src").filter((f) => /email_change|sendEmailCode|verifyEmailCode|signInWithOtp\(\{ email/.test(readFileSync(f, "utf8")));
  expect(hits).toEqual([]);
});

test("E12 owner, 6 Dec 2026: the new password box is empty, the hint row under it says 8 characters or more while typing, and nothing moves", async ({ page, context }) => {
  await signinSetup(context, page);
  await toPassword(page);
  await expect(pw(page)).not.toHaveAttribute("placeholder", /./);
  const hint = slip(page).locator(".ui-code-row").getByText("8 characters or more");
  await expect(hint).toBeVisible();
  const go = slip(page).getByRole("button", { name: "Continue" });
  const box = slip(page).locator(".otp-box.ui-pw");
  const before = { box: await box.boundingBox(), go: await go.boundingBox(), hint: await hint.boundingBox() };
  await pw(page).pressSequentially("abc");
  await expect(hint).toBeVisible();
  expect({ box: await box.boundingBox(), go: await go.boundingBox(), hint: await hint.boundingBox() }).toEqual(before);
  expect(await slip(page).getByText("8 characters or more").count()).toBe(1);
});
