// Story 1899: how to see a frosted lip lying over content, shared by glass-lip.spec.ts and ticketCard.ts.
import type { Page } from "@playwright/test";

/** Lips that are drawn (opacity above 0) and the visible content boxes they lie over. Empty is the answer we want at rest. */
export const lipsOverContent = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const bars: [string, string][] = [[".ui-head", "::after"], [".ui-top", "::after"], [".ui-tabs", "::before"], [".ui-bottom", "::before"], [".ui-sticky.float.bill-foot", "::before"]];
  for (const [sel, pseudo] of bars) for (const bar of document.querySelectorAll<HTMLElement>(sel)) {
    const cs = getComputedStyle(bar, pseudo);
    if (cs.content === "none" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
    const b = bar.getBoundingClientRect(), h = parseFloat(cs.height) || 12;
    const band = pseudo === "::after" ? { top: b.bottom, bottom: b.bottom + h } : { top: b.top - h, bottom: b.top };
    for (const el of document.querySelectorAll<HTMLElement>(".ui-scroll *")) {
      if (el.closest(".ui-head, .ui-top, .ui-tabs, .ui-bottom, .ui-sheet-back")) continue;   // the bars themselves and the sheet scrim are not content
      const own = [...el.childNodes].some((n) => (n.nodeType === 3 && (n.textContent ?? "").trim()) || n.nodeName === "IMG");
      const bg = getComputedStyle(el).backgroundColor;
      const card = bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent" && el.getBoundingClientRect().width > 80;
      if (!own && !card) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (Math.min(r.bottom, band.bottom) - Math.max(r.top, band.top) > 0.5) out.push(`${sel}${pseudo} over ${el.className || el.tagName} "${(el.textContent ?? "").trim().slice(0, 20)}"`);
    }
  }
  return out;
});

