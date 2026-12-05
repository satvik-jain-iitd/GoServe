// Story #1956 (S3 of epic #1953) and #1960 (S7, on mocks): the email step and Supabase's own email code. Edge cases 7, 8, 27, 31, 32.
// Not proven live: "an email that is a Google account's email is the same account" rests on Supabase's automatic identity linking (verified emails).
import { test, expect } from "@playwright/test";
import { signinSetup, slip, toEmail, typeCode, SIGNED_IN } from "./signin-steps";

test("E1 the same layout as the number step, a field of type email, the line, Send code last", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  await expect(slip(page).getByLabel("Email", { exact: true })).toHaveAttribute("type", "email");
  await expect(slip(page).getByText("Enter your email.")).toBeVisible();
  const btns = await slip(page).locator(".ui-btn").evaluateAll((bs) => bs.map((b) => b.textContent));
  expect(btns).toEqual(["Other ways to sign in", "Send code"]);
});

test("E2 a bad shape keeps the button asleep; spaces and capitals are cleaned before the send", async ({ page, context }) => {
  const { c } = await signinSetup(context, page);
  await toEmail(page);
  const field = slip(page).getByLabel("Email", { exact: true });
  const send = slip(page).getByRole("button", { name: "Send code" });
  for (const bad of ["a@b", "a b@c.com", "a@@b.com", "asha@example.com."]) { await field.fill(bad); await expect(send).toBeDisabled(); }
  await field.fill("  Asha@Example.com ");
  await send.click();
  await expect(slip(page).getByText("Sent to asha@example.com")).toBeVisible();
  expect(c.emailLinks.map((l) => l.email)).toEqual(["asha@example.com"]);
});

test("E3 the keyboard's Enter key sends the code, as a tap on Send code", async ({ page, context }) => {
  const { c } = await signinSetup(context, page);
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
  await slip(page).getByLabel("Email", { exact: true }).press("Enter");
  await expect(slip(page).getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible();
  expect(c.emailLinks.length).toBe(1);
});

test("E4 a new email links to the guest's own account: the code is checked as an email change, no claim is needed", async ({ page, context }) => {
  const { c } = await signinSetup(context, page);
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await typeCode(page, "123456");
  await slip(page).getByRole("button", { name: "Verify" }).click();
  await expect(slip(page)).toHaveCount(0);
  expect(c.emailVerifies.map((v) => [v.email, v.token, v.type])).toEqual([["asha@example.com", "123456", "email_change"]]);
  expect(c.claims).toEqual([]);
});

test("E5 an email that already has an account signs in to it, and the guest's orders move with the guest's own token", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { emailLink: { status: 422, body: { code: "email_exists", msg: "A user with this email address has already been registered" } } });
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await typeCode(page, "123456");
  await slip(page).getByRole("button", { name: "Verify" }).click();
  await expect(slip(page)).toHaveCount(0);
  expect(c.emailOtps.map((o) => [o.email, o.create_user])).toEqual([["asha@example.com", false]]);
  expect(c.emailVerifies.map((v) => v.type)).toEqual(["email"]);
  expect(c.claims.length).toBe(1);
  expect(c.claims[0].auth).toBe(`Bearer ${SIGNED_IN.access_token}`);
});

test("E6 too many sends: a true line with the wait", async ({ page, context }) => {
  await signinSetup(context, page, {}, { emailLink: { status: 429, body: { code: "over_email_send_rate_limit", msg: "rate" } } });
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await expect(slip(page).getByRole("alert")).toHaveText("Too many codes. Try again in a few minutes.");
});

test("E7 the code step says Change email, and it goes back to the email with the address kept", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await slip(page).getByRole("button", { name: "Change email" }).click();
  await expect(slip(page).getByLabel("Email", { exact: true })).toHaveValue("asha@example.com");
});
