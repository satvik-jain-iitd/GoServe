// Design review, card CR-0026 (owner, 10 Dec 2026): walnut brown in place of red, in every app.
// The colour that warns is walnut #7a3b20 in Day and light walnut #e8a98a in Night (lines, edges, stamps).
// A fill that warns (danger buttons, the kitchen's note, Not in our area yet) is the same walnut in both looks, with white words;
// in Night a light walnut edge inside carries its shape. A food mark never follows the colour that warns.
import { test, expect, type Page } from "@playwright/test";
import { setup, order } from "./helpers";
import { STEPS, NINE } from "./screensSteps";

const WALNUT = "rgb(122, 59, 32)", LIGHT = "rgb(232, 169, 138)", WHITE = "rgb(255, 255, 255)";
const night = (page: Page) => page.context().addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* storage off */ } });
const ratio = (a: string, b: string) => {
  const lum = (c: string) => { const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05);
};

for (const theme of ["day", "night"] as const) {
  const warn = theme === "day" ? WALNUT : LIGHT;

  test(`CR-0026 ${theme}: on the bill, the line and the box that warn are ${theme === "day" ? "walnut" : "light walnut"}, and Take it out keeps the action colour`, async ({ page, context }) => {
    if (theme === "night") await night(page);
    await STEPS["bill-kitchen-changed"](context, page, "/customer/");
    const box = page.locator(".ui-swap").first();
    await expect(box).toBeVisible();
    const got = await box.evaluate((el) => {
      const probe = (v: string) => { const d = document.createElement("i"); d.style.color = v; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      const take = [...el.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Take it out")!;
      return { edge: getComputedStyle(el).borderTopColor, line: getComputedStyle(el.querySelector(".ui-swap-reason")!).color, take: getComputedStyle(take).backgroundColor, action: probe("var(--md-primary)"), page: getComputedStyle(document.body).backgroundColor };
    });
    expect(got.edge).toBe(warn);
    expect(got.line).toBe(warn);
    expect(got.take).toBe(got.action);                           // the green (Day) or lime (Night) action is not touched
    expect(ratio(got.line, got.page)).toBeGreaterThanOrEqual(4.5);
  });

  test(`CR-0026 ${theme}: Yes, cancel is the walnut fill with white words${theme === "night" ? " and a light walnut edge inside" : ""}`, async ({ page, context }) => {
    if (theme === "night") await night(page);
    await page.clock.install({ time: NINE });
    await setup(context, page, [order("placed", new Date(NINE.getTime() - 120_000).toISOString(), new Date(NINE.getTime() - 600_000).toISOString())]);
    await page.goto("/customer/");
    await page.getByRole("button", { name: "Cancel order" }).click();
    const sheet = page.getByRole("dialog", { name: "Cancel this order?" });
    await expect(sheet).toBeVisible();
    const yes = sheet.getByRole("button", { name: "Yes, cancel" });
    const before = await yes.boundingBox();
    const got = await yes.evaluate((el) => { const s = getComputedStyle(el); return { fill: s.backgroundColor, words: s.color, shadow: s.boxShadow }; });
    expect(got.fill).toBe(WALNUT);
    expect(got.words).toBe(WHITE);
    expect(ratio(got.words, got.fill)).toBeGreaterThanOrEqual(4.5);
    if (theme === "night") { expect(got.shadow).toContain(LIGHT); expect(got.shadow).toContain("inset"); expect(got.shadow).toContain("1.5px"); }
    else expect(got.shadow === "none" || /0px 0px 0px 0px/.test(got.shadow)).toBe(true);
    expect(before!.height).toBeGreaterThanOrEqual(44);           // the edge is inside: the button keeps its size
    const cancel = await page.getByRole("button", { name: "Cancel order" }).evaluate((el) => { const s = getComputedStyle(el); return { words: s.color, edge: s.borderTopColor }; });
    expect(cancel.words).toBe(warn);                             // the outline danger button takes the colour that warns
  });

  test(`CR-0026 ${theme}: a non-veg dot takes the non-veg colour, never the colour that warns`, async ({ page, context }) => {
    if (theme === "night") await night(page);
    await setup(context, page);
    await page.goto("/customer/");
    await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 8000 });
    const got = await page.evaluate(() => {
      const probe = (v: string) => { const d = document.createElement("i"); d.style.color = v; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      const dot = document.createElement("span"); dot.className = "ui-dot nonveg"; document.body.append(dot); const edge = getComputedStyle(dot).borderTopColor; dot.remove();
      return { edge, nonveg: probe("var(--gs-nonveg)"), warn: probe("var(--md-error)") };
    });
    expect(got.edge).toBe(got.nonveg);
    expect(got.edge).not.toBe(got.warn);
    expect(got.warn).toBe(warn);
  });
}
