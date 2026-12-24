// The phone of a drawing: its name ends in -d (Day), -n (Night) or -s / -360 (360 × 640), as on the board.
import type { BrowserContext, Page } from "@playwright/test";
export const TALL = { width: 412, height: 915 }, SHORT = { width: 360, height: 640 };
export const sizeOf = (name: string) => (/(-s|-360n?)$/.test(name) ? SHORT : TALL);
export const isNight = (name: string) => /(-n|-360n|-night)$/.test(name);
export async function phoneOf(context: BrowserContext, page: Page, name: string) {
  if (isNight(name)) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* blocked */ } });
  await page.setViewportSize(sizeOf(name));
}
