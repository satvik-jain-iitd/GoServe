// Story #1958 (S5 of epic #1953): the keyboard cases, run in Chromium and in WebKit. A browser test cannot open a real keyboard; it checks that focus moves
// nothing, that a tap on a blank place closes it (blurs the field) and presses nothing, and that the tenth digit and the sixth code digit close it.
// The real keyboard is checked once on the Android emulator goserve_1gb before the push (screenshots in the PR).
import type { Page, TestType, Expect, PlaywrightTestArgs, PlaywrightTestOptions, PlaywrightWorkerArgs, PlaywrightWorkerOptions } from "@playwright/test";
import { signinSetup, slip, toCode, toMobile, typeCode } from "./signin-steps";

const tops = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".ui-welcome-title, .ui-field, .ui-signin-line, .ui-btn")].map((e) => Math.round(e.getBoundingClientRect().top)));
const focused = (page: Page) => page.evaluate(() => document.activeElement?.tagName ?? "");

export function keyboardCases(test: TestType<PlaywrightTestArgs & PlaywrightTestOptions, PlaywrightWorkerArgs & PlaywrightWorkerOptions>, expect: Expect) {
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 844 }]) {
    test(`K1 ${size.width}x${size.height}: focusing the field moves nothing on the screen`, async ({ page, context }) => {
      await signinSetup(context, page, {}, {});
      await page.setViewportSize(size);
      await toMobile(page);
      const before = await tops(page);
      await slip(page).getByLabel("Mobile", { exact: true }).focus();
      expect(await tops(page)).toEqual(before);
    });
  }

  test("K2 a tap on a blank place closes the keyboard and presses nothing", async ({ page, context }) => {
    const { c } = await signinSetup(context, page);
    await toMobile(page);
    const field = slip(page).getByLabel("Mobile", { exact: true });
    await field.fill("9876543210");
    await field.focus();
    await page.locator(".ui-welcome-title").click();
    expect(await focused(page)).not.toBe("INPUT");
    expect(c.sends).toEqual([]);
    await expect(slip(page).getByRole("heading", { name: "Where do we reach you?" })).toBeVisible();
  });

  test("K3 the tenth digit closes the keyboard by itself", async ({ page, context }) => {
    await signinSetup(context, page);
    await toMobile(page);
    await slip(page).getByLabel("Mobile", { exact: true }).pressSequentially("9876543210");
    expect(await focused(page)).not.toBe("INPUT");
  });

  test("K4 the sixth code digit closes the keyboard by itself", async ({ page, context }) => {
    await signinSetup(context, page);
    await toCode(page);
    await typeCode(page, "123456");
    expect(await focused(page)).not.toBe("INPUT");
  });

  test("K5 a tap on Send code while the field has focus presses it once", async ({ page, context }) => {
    const { c } = await signinSetup(context, page);
    await toMobile(page);
    const field = slip(page).getByLabel("Mobile", { exact: true });
    await field.fill("987654321");
    await field.focus();
    await field.press("0");
    await field.fill("9876543210");
    await field.focus();
    await slip(page).getByRole("button", { name: "Send code" }).click();
    await expect(slip(page).getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible();
    expect(c.sends.length).toBe(1);
  });
}
