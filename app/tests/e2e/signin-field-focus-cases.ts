// Design rule 15 (owner, 13 Nov 2026) on the sign-in fields of epic #1953, in a real browser: a tapped field's own border turns the brand colour.
// One border only (the input draws none inside the box), the box keeps its outer size, and the typed text does not move. Every user of .otp-box.
import type { Page } from "@playwright/test";
import { signinSetup, slip, toEmail, toMobile } from "./signin-steps";

// The brand colour as the page resolves the token --md-primary, read at run time (no colour literal in the test).
const brand = (page: Page) => page.evaluate(() => { const e = document.createElement("i"); e.style.color = "var(--md-primary)"; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; });
const steps: [string, (page: Page) => Promise<void>, string][] = [
  ["number", (p) => toMobile(p), "#otp-phone"],
  ["email", (p) => toEmail(p), "#otp-email"],
  ["password", async (p) => { await toEmail(p); await slip(p).getByLabel("Email", { exact: true }).fill("asha@example.com"); await slip(p).getByRole("button", { name: "Continue" }).click(); await slip(p).getByLabel("Password", { exact: true }).waitFor(); }, "#otp-password"],
];
const look = (page: Page, id: string) => page.evaluate((q) => {
  const input = document.querySelector<HTMLInputElement>(q)!;
  const box = input.closest(".otp-box")!;
  const b = box.getBoundingClientRect(), i = input.getBoundingClientRect(), ci = getComputedStyle(input), cb = getComputedStyle(box);
  return { box: [b.x, b.y, b.width, b.height].map(Math.round), text: Math.round(i.x + parseFloat(ci.borderLeftWidth) + parseFloat(ci.paddingLeft)),
    inputBorder: ci.borderTopWidth, boxBorder: cb.borderTopWidth, boxColour: cb.borderTopColor, outline: ci.outlineStyle };
}, id);

export function focusCases(test: any, expect: any) {
  for (const [name, go, id] of steps) {
    test(`F1 the ${name} field: one border that turns the brand colour, same size, the text does not move`, async ({ page, context }: any) => {
      await signinSetup(context, page);
      await go(page);
      await page.locator(id).fill("98");
      await page.locator(id).evaluate((e: HTMLElement) => e.blur());
      const before = await look(page, id);
      await page.locator(id).focus();
      const after = await look(page, id);
      expect(after.inputBorder, "no second border inside the box").toBe("0px");
      expect(after.outline, "no ring").toBe("none");
      expect(after.boxColour).toBe(await brand(page));
      expect(after.boxBorder).toBe("2px");
      expect(after.box, "the box keeps its size and place").toEqual(before.box);
      expect(after.text, "the typed text does not move").toBe(before.text);
    });
  }
}
