// Review of SCREEN-003 (owner, 10 Dec 2026): cards CR-0010, CR-0011 and CR-0012 of the change document.
// CR-0010: every field's edge at rest is --md-outline (the outlined button's edge), 3:1 or more on the card, Day and Night.
// CR-0011: while the code is sent, "Send code" keeps its words and green fill and shows the bar of CR-0007; Other ways and the field rest at 50% and do not react.
// CR-0012: in Night a waiting button shows a 1 px edge inside it, and its size does not change.
import { test, expect, type Page } from "@playwright/test";
import { signinSetup, slip, toMobile } from "./signin-steps";

const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
const night = (page: Page) => page.context().addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* storage off */ } });
const token = (page: Page, name: string) => page.evaluate((n) => { const p = document.createElement("i"); p.style.color = `var(${n})`; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }, name);
const edge = (page: Page) => page.locator(".otp-phone.otp-box").evaluate((box) => {
  let up: Element | null = box.parentElement, card = "";
  while (up && !card) { const c = getComputedStyle(up).backgroundColor; if (!/rgba\(.*,\s*0\)$/.test(c) && c !== "transparent") card = c; up = up.parentElement; }
  return { color: getComputedStyle(box).borderTopColor, width: getComputedStyle(box).borderTopWidth, card };
});

test("CR-0011 a failed send: the bar goes, everything wakes and the line shows", async ({ page, context }) => {
  await signinSetup(context, page, {}, { send: { status: 502, body: { ok: false, error: "otp_unavailable" }, delayMs: 600 } });
  await toMobile(page);
  const field = slip(page).getByLabel("Mobile", { exact: true });
  await field.fill("9876543210");
  await slip(page).getByRole("button", { name: "Send code" }).click();
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(1);
  await expect(slip(page).getByRole("alert")).toHaveText("Codes are down for a moment. Try again in a minute.");
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(0);
  await expect(slip(page).getByRole("button", { name: "Send code" })).not.toHaveAttribute("aria-busy", /.*/);
  await expect(slip(page).getByRole("button", { name: "Other ways to sign in" })).not.toHaveAttribute("aria-disabled", /.*/);
  await expect(field).toHaveJSProperty("readOnly", false);
});
