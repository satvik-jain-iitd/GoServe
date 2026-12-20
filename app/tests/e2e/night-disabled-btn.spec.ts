// Story #2031: at Night a disabled filled button must still be seen as a button on the sheet it sits on. Measured in a real browser:
// its fill, or its edge (an inset ring), is 3:1 or more against the sheet behind it. Day keeps its grey fill; since card CR-0025 (owner, 10 Dec) it also
// shows a 1 px edge inside, merged 20 Dec.
import { test, expect, type Page } from "@playwright/test";
import { STEPS } from "./screensSteps";

const lum = (rgb: string) => { const c = rgb.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number).map((v) => v / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

async function measure(page: Page) {
  const btn = page.getByRole("button", { name: "Save address" });
  await expect(btn).toBeDisabled();
  return btn.evaluate((el) => {
    const behind = getComputedStyle(el.closest(".ui-pinmap-details")!).backgroundColor;
    const cs = getComputedStyle(el);
    const ring = cs.boxShadow.match(/rgba?\([^)]*\)/)?.[0] ?? null;
    const probe = document.createElement("span"); probe.style.backgroundColor = "var(--gs-disabled-bg)"; document.body.append(probe);
    const token = getComputedStyle(probe).backgroundColor; probe.remove();
    return { fill: cs.backgroundColor, ring, shadow: cs.boxShadow, behind, token };
  });
}

for (const theme of ["day", "night"] as const) {
  test(`${theme}: the disabled Save address is seen on the Address details sheet`, async ({ page, context }) => {
    await context.addInitScript((t) => localStorage.setItem("gs-theme", t), theme);
    await page.setViewportSize({ width: 412, height: 915 });
    await STEPS["pin-details"](context, page, "/customer/");
    const m = await measure(page);
    const best = Math.max(ratio(m.fill, m.behind), m.ring ? ratio(m.ring, m.behind) : 0);
    expect(m.fill, "the fill is the shared disabled colour, as before").toBe(m.token);
    if (theme === "day") expect(m.shadow, "Day: the 1 px edge of card CR-0025").toMatch(/0px 0px 0px 1px inset$/);
    else expect(best, `${theme}: fill ${m.fill}, ring ${m.ring}, sheet ${m.behind}`).toBeGreaterThanOrEqual(3);
  });
}
