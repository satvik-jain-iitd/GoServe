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

for (const theme of ["day", "night"] as const) {
  test(`CR-0010 ${theme}: the number field's edge is the outline colour and stands at 3:1 or more on the card`, async ({ page, context }) => {
    if (theme === "night") await night(page);
    await signinSetup(context, page);
    await toMobile(page);
    await page.locator(".ui-welcome-title").click();   // the cursor out of the field: the edge at rest
    const e = await edge(page);
    expect(e.color).toBe(await token(page, "--md-outline"));
    expect(e.width).toBe("1px");
    expect(ratio(rgb(e.color), rgb(e.card))).toBeGreaterThanOrEqual(3);
  });
}

test("CR-0011 while the code is sent: the words stay, the bar shows, the others rest and a second tap sends nothing", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 2500 } });
  await toMobile(page);
  const field = slip(page).getByLabel("Mobile", { exact: true });
  await field.fill("9876543210");
  const send = slip(page).getByRole("button", { name: "Send code" });
  const fill = await send.evaluate((b) => getComputedStyle(b).backgroundColor);
  const box = await send.boundingBox();
  await send.click();
  await expect(send).toHaveAttribute("aria-busy", "true");
  await expect(send).toBeEnabled();
  await expect(send).toHaveText("Send code");
  expect(await send.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe(fill);
  expect(await send.boundingBox()).toEqual(box);
  const bar = slip(page).locator(".ui-busy-bar");
  await expect(bar).toHaveCount(1);
  await expect.poll(async () => (await bar.boundingBox())?.width ?? 0).toBeGreaterThan(20);
  expect(Math.round((await bar.boundingBox())!.height)).toBe(3);
  const other = slip(page).getByRole("button", { name: "Other ways to sign in" });
  await expect(other).toHaveAttribute("aria-disabled", "true");
  await expect.poll(() => other.evaluate((b) => getComputedStyle(b).opacity)).toBe("0.5");
  await expect(field).toHaveJSProperty("readOnly", true);
  await expect(page.getByRole("status").filter({ hasText: "Sending code" })).toHaveCount(1);
  await other.click({ force: true });   // a tap on Other ways does nothing while sending
  await send.click();   // a second tap sends nothing more
  await expect(slip(page).getByRole("heading", { name: "Enter the 6 digit code" })).toBeVisible();
  expect(c.sends).toEqual([{ phone: "9876543210" }]);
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

test("CR-0012 night: the waiting Send code shows a 1 px edge inside it and keeps its size; Day has its own (CR-0025)", async ({ page, context }) => {
  await signinSetup(context, page);
  await toMobile(page);
  const send = slip(page).getByRole("button", { name: "Send code" });
  await expect(send).toBeDisabled();
  const dayBox = await send.boundingBox();
  expect(await send.evaluate((b) => getComputedStyle(b).boxShadow)).toMatch(/0px 0px 0px 1px inset$/);   // CR-0025: Day's edge, --gs-disabled-text at 55%
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "night"));
  const shadow = await send.evaluate((b) => getComputedStyle(b).boxShadow);
  expect(shadow).toMatch(/^rgb\(157, 166, 184\) 0px 0px 0px 1px inset$/);
  expect(await send.boundingBox()).toEqual(dayBox);
});
