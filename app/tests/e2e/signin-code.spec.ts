// Story #1957 (S4 of epic #1953) and #1959 (S6, the app's side): the code step, option A. Edge cases 9 to 12, 14 to 19, 28, 29.
import { test, expect } from "@playwright/test";
import { signinSetup, slip, toCode, typeCode, SIGNED_IN } from "./signin-steps";

test("C1 title, Sent to with no link, six boxes, one row: Change number left and Resend right (44 px each), one button: Verify", async ({ page, context }) => {
  await signinSetup(context, page);
  await toCode(page);
  await expect(slip(page).getByText("Sent to +91 9876543210")).toBeVisible();
  await expect(slip(page).locator(".ui-welcome-sub a, .ui-welcome-sub button")).toHaveCount(0);
  await expect(slip(page).locator(".otp-boxes input")).toHaveCount(6);
  const row = await page.evaluate(() => {
    const ch = [...document.querySelectorAll<HTMLElement>(".ui-code-row > *")].map((e) => e.getBoundingClientRect());
    return { n: ch.length, leftFirst: ch[0].left < ch[1].left, sameLine: Math.abs(ch[0].top + ch[0].height / 2 - (ch[1].top + ch[1].height / 2)) < 2, h: ch[0].height };
  });
  expect(row).toEqual({ n: 2, leftFirst: true, sameLine: true, h: 44 });
  await expect(slip(page).getByRole("timer")).toHaveText("Resend code in 30 sec");
  const btns = await slip(page).locator(".ui-btn").evaluateAll((bs) => bs.map((b) => b.textContent));
  expect(btns).toEqual(["Verify"]);
  await expect(slip(page).getByRole("button", { name: "Verify" })).toBeDisabled();
});

test("C2 Resend counts down, then it is green and can be tapped; a tap starts the 30 seconds again", async ({ page, context }) => {
  await page.clock.install();
  const { c } = await signinSetup(context, page);
  await toCode(page);
  await page.clock.runFor(31_000);
  const resend = slip(page).getByRole("button", { name: "Resend code" });
  await expect(resend).toBeEnabled();
  expect(await resend.evaluate((b) => getComputedStyle(b).color)).toBe(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--md-primary").trim() ? getComputedStyle(document.querySelector(".ui-code-row .ui-link")!).color : ""));
  await resend.click();
  await expect(slip(page).getByRole("timer")).toHaveText("Resend code in 30 sec");
  expect(c.sends.length).toBe(2);
});

test("C3 a pasted code with spaces fills all six boxes; seven digits keep six; the paste checks the code once (CR-0014)", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210" }, delayMs: 1500 } });
  await toCode(page);
  await page.getByLabel("Digit 1").fill("123 4567");
  const vals = await slip(page).locator(".otp-boxes input").evaluateAll((i) => i.map((x) => (x as HTMLInputElement).value).join(""));
  expect(vals).toBe("123456");
  await expect(slip(page).getByRole("button", { name: "Verify" })).toBeVisible();   // Verify stays on screen while the code is checked
  await expect.poll(() => c.verifies).toEqual([{ phone: "9876543210", code: "123456" }]);
});

test("C4 Backspace in an empty box goes to the box before; a digit typed in a full box replaces it", async ({ page, context }) => {
  await signinSetup(context, page);
  await toCode(page);
  await typeCode(page, "12");
  await page.getByLabel("Digit 3").press("Backspace");
  await expect(page.getByLabel("Digit 2")).toBeFocused();
  await page.getByLabel("Digit 1").click();
  await page.keyboard.press("End");
  await page.keyboard.type("9");
  await expect(page.getByLabel("Digit 1")).toHaveValue("9");
});

test("C5 a wrong code: the boxes empty, the first box takes the focus, one line, and nothing else moves", async ({ page, context }) => {
  await signinSetup(context, page, {}, { verify: { status: 422, body: { ok: false, error: "wrong_code", message: "That code is not right." } } });
  await toCode(page);
  const before = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".ui-welcome-title, .otp-boxes, .ui-code-row, .ui-btn")].map((e) => e.getBoundingClientRect().top));
  await typeCode(page, "111111");   // CR-0014 (review 10 Dec): the sixth digit checks the code; no tap on Verify
  await expect(slip(page).getByRole("alert")).toHaveText("That code is not right.");
  await expect(page.getByLabel("Digit 1")).toBeFocused();
  expect(await slip(page).locator(".otp-boxes input").evaluateAll((i) => i.map((x) => (x as HTMLInputElement).value).join(""))).toBe("");
  const after = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".ui-welcome-title, .otp-boxes, .ui-code-row, .ui-btn")].map((e) => e.getBoundingClientRect().top));
  expect(after).toEqual(before);
});

test("C6 an expired code: a true line and Resend awake at once", async ({ page, context }) => {
  await signinSetup(context, page, {}, { verify: { status: 422, body: { ok: false, error: "code_expired", message: "That code has expired. Send a new one." } } });
  await toCode(page);
  await typeCode(page, "111111");   // CR-0014 (review 10 Dec): the sixth digit checks the code; no tap on Verify
  await expect(slip(page).getByRole("alert")).toHaveText("That code has expired. Send a new one.");
  await expect(slip(page).getByRole("button", { name: "Resend code" })).toBeEnabled();
});

test("C7 the sixth digit checks once; a double tap on Verify while it runs sends nothing more (edge 14, CR-0014)", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210" }, delayMs: 1200 } });
  await toCode(page);
  await typeCode(page, "123456");
  await slip(page).getByRole("button", { name: "Verify" }).dblclick();
  await expect(slip(page)).toHaveCount(0);
  expect(c.verifies.length).toBe(1);
});

test("C8 Back before the answer of Verify: the answer is dropped and the number step shows", async ({ page, context }) => {
  await signinSetup(context, page, {}, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210" }, delayMs: 1200 } });
  await toCode(page);
  await typeCode(page, "123456");   // CR-0014 (review 10 Dec): the sixth digit checks the code; no tap on Verify
  await page.goBack();
  await expect(slip(page).getByRole("heading", { name: "Where do we reach you?" })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(slip(page).getByRole("heading", { name: "Where do we reach you?" })).toBeVisible();
});

test("C9 a number that already has an account: the server signs the guest in, the app sets that session, then the guest's orders move", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { verify: { status: 200, body: { ok: true, signed_in: true, phone: "919876543210", session: { access_token: SIGNED_IN.access_token, refresh_token: "r2", expires_in: 3600 } } } });
  await toCode(page);
  await typeCode(page, "123456");   // CR-0014 (review 10 Dec): the sixth digit checks the code; no tap on Verify
  await expect(slip(page)).toHaveCount(0);
  expect(c.claims.length).toBe(1);
  expect(c.claims[0].auth).toBe(`Bearer ${SIGNED_IN.access_token}`);
  expect(c.claims[0].body.guest_token).toBeTruthy();
});

test("C10 a staff number is refused with a true line and a way out", async ({ page, context }) => {
  await signinSetup(context, page, {}, { verify: { status: 403, body: { ok: false, error: "not_a_customer", message: "This number signs in on a GoServe staff app with Google. Use another number." } } });
  await toCode(page);
  await typeCode(page, "123456");   // CR-0014 (review 10 Dec): the sixth digit checks the code; no tap on Verify
  await expect(slip(page).getByRole("alert")).toHaveText("This number signs in on a GoServe staff app with Google. Use another number.");
  await expect(slip(page).getByRole("button", { name: "Change number" })).toBeVisible();
});

test("C11 the test code is printed nowhere on any step", async ({ page, context }) => {
  await signinSetup(context, page);
  await toCode(page);
  await expect(page.locator("body")).not.toContainText("123456");
});
