// Story #1955 (S2 of epic #1953): the mobile number step. Edge cases 1 to 6, 13, 22, 25, 50 of #1953.
import { test, expect } from "@playwright/test";
import { signinSetup, slip, toCode, toMobile } from "./signin-steps";

test("M1 title, one field, the line, then Other ways (outline) and Send code (filled, last); no Or line, no Google", async ({ page, context }) => {
  await signinSetup(context, page);
  await toMobile(page);
  await expect(slip(page).getByText("Enter your 10 digit number.")).toBeVisible();
  const btns = await slip(page).locator(".ui-btn").evaluateAll((bs) => bs.map((b) => [b.textContent, b.classList.contains("ghost")]));
  expect(btns).toEqual([["Other ways to sign in", true], ["Send code", false]]);
  await expect(page.locator(".ui-or")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
});

test("M2 Send code sits on the welcome's main button pixels (745 to 801 at 390x844)", async ({ page, context }) => {
  await signinSetup(context, page);
  await page.goto("/customer/");
  const main = await slip(page).getByRole("button", { name: "Continue with mobile" }).boundingBox();
  await slip(page).getByRole("button", { name: "Continue with mobile" }).click();
  const send = await slip(page).getByRole("button", { name: "Send code" }).boundingBox();
  expect(send).toEqual(main);
  expect(Math.round(send!.y)).toBe(745);
  expect(Math.round(send!.y + send!.height)).toBe(801);
});

test("M3 Send code sleeps until a valid Indian mobile; emptied again it sleeps again", async ({ page, context }) => {
  await signinSetup(context, page);
  await toMobile(page);
  const field = slip(page).getByLabel("Mobile", { exact: true });
  const send = slip(page).getByRole("button", { name: "Send code" });
  for (const bad of ["5876543210", "98765"]) { await field.fill(bad); await expect(send).toBeDisabled(); }
  await field.fill("9876543210");
  await expect(send).toBeEnabled();
  await field.fill("");
  await expect(send).toBeDisabled();
});

test("M4 a pasted number with +91, a 0, dashes or letters becomes ten digits", async ({ page, context }) => {
  await signinSetup(context, page);
  await toMobile(page);
  const field = slip(page).getByLabel("Mobile", { exact: true });
  for (const p of ["+91 98765 43210", "09876543210", "98765-43210", "98a765b43210"]) {
    await field.fill(p);
    await expect(field).toHaveValue("9876543210");
  }
});

test("M5 Other ways and the phone's Back both go to the welcome; the number is kept on the way back", async ({ page, context }) => {
  await signinSetup(context, page);
  await toMobile(page);
  await slip(page).getByLabel("Mobile", { exact: true }).fill("9876543210");
  await slip(page).getByRole("button", { name: "Other ways to sign in" }).click();
  await expect(slip(page).getByRole("button", { name: "Continue with mobile" })).toBeVisible();
  await slip(page).getByRole("button", { name: "Continue with mobile" }).click();
  await expect(slip(page).getByLabel("Mobile", { exact: true })).toHaveValue("9876543210");
  await page.goBack();
  await expect(slip(page).getByRole("button", { name: "Continue with mobile" })).toBeVisible();
});

test("M5b edge 50: Back twice in a row from the code step goes to the number, then to the welcome", async ({ page, context }) => {
  await signinSetup(context, page);
  await toCode(page);
  await page.goBack();
  await expect(slip(page).getByRole("heading", { name: "Where do we reach you?" })).toBeVisible();
  await page.goBack();
  await expect(slip(page).getByRole("button", { name: "Continue with mobile" })).toBeVisible();
});

test("M6 a double tap on Send code sends one code", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 400 } });
  await toMobile(page);
  await slip(page).getByLabel("Mobile", { exact: true }).fill("9876543210");
  await slip(page).getByRole("button", { name: "Send code" }).dblclick();
  await expect(slip(page).getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible();
  expect(c.sends).toEqual([{ phone: "9876543210" }]);
});

test("M7 a slow send shows it is working and cannot be pressed again", async ({ page, context }) => {
  await signinSetup(context, page, {}, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 1500 } });
  await toMobile(page);
  await slip(page).getByLabel("Mobile", { exact: true }).fill("9876543210");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  // CR-0011 (review 10 Dec): the words stay "Send code"; the button says it is busy and a second tap is not sent
  await expect(slip(page).getByRole("button", { name: "Send code" })).toHaveAttribute("aria-busy", "true");
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(1);
  await expect(slip(page).getByRole("button", { name: "Sending…" })).toHaveCount(0);
});

for (const [why, reply, line] of [
  ["a server fault", { status: 502, body: { ok: false, error: "otp_unavailable" } }, "Codes are down for a moment. Try again in a minute."],
  ["an answer that is not JSON", { status: 500, body: "<html>oops</html>" }, "Could not reach GoServe. Try again."],
] as const) {
  test(`M8 ${why}: a true line, the number is kept, the button wakes again`, async ({ page, context }) => {
    await signinSetup(context, page, {}, { send: reply });
    await toMobile(page);
    await slip(page).getByLabel("Mobile", { exact: true }).fill("9876543210");
    await slip(page).getByRole("button", { name: "Send code" }).click();
    await expect(slip(page).getByRole("alert")).toHaveText(line);
    await expect(slip(page).getByLabel("Mobile", { exact: true })).toHaveValue("9876543210");
    await expect(slip(page).getByRole("button", { name: "Send code" })).toBeEnabled();
  });
}

test("M9 no line says SMS while there is no SMS (edge 54)", async ({ page, context }) => {
  await signinSetup(context, page);
  await toMobile(page);
  await expect(page.locator("body")).not.toContainText(/SMS/);
});
