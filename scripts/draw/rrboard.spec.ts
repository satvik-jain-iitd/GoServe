// Renders each new board from disk and reports whether its content runs past the board's own height or width.
import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
const D = "/home/claude/work/review/rr/chk"; const names: string[] = JSON.parse(readFileSync(`${D}/names.json`, "utf8"));
test("boards fit", async ({ browser }) => { test.setTimeout(400000);
  const out: string[] = [];
  for (const n of names) {
    const page = await browser.newPage({ viewport: { width: 3100, height: 1400 }, deviceScaleFactor: 1 }); await page.goto(`file://${D}/${n}.html`); await page.waitForLoadState("load"); await page.waitForTimeout(300);
    const m = await page.evaluate(() => { const r = document.querySelector(".rv") as HTMLElement; const kids = [...r.querySelectorAll("*")] as HTMLElement[]; const rb = r.getBoundingClientRect(); let bottom = 0, right = 0; for (const k of kids) { if (k.tagName === 'IMG' && k.style.position === 'absolute') continue; const b = k.getBoundingClientRect(); if (b.width && b.height) { bottom = Math.max(bottom, b.bottom); right = Math.max(right, b.right); } }
      const imgs = [...r.querySelectorAll("img")].filter((i) => !(i as HTMLImageElement).naturalWidth).length; return { w: rb.width, h: rb.height, bottom: Math.round(bottom), right: Math.round(right), brokenImgs: imgs }; });
    out.push(`${n}: board ${m.w}x${m.h} content bottom ${m.bottom} right ${m.right} broken ${m.brokenImgs}${m.bottom > m.h - 30 || m.right > m.w - 40 ? "  <-- OVER" : ""}`);
    await page.locator(".rv").screenshot({ path: `${D}/${n}.png` }).catch((e) => out.push(`NOSHOT ${n} ${String(e).slice(0, 60)}`)); await page.close();
  }
  console.log(out.join("\n"));
});
