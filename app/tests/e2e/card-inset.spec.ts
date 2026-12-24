// Story 1899 (owner 1 Dec 2026, "fix it everywhere"): on every screen in docs/screens.txt, a box that has the card fill keeps its first and last content (text or picture) at least 12 px inside.
import { test, expect } from "@playwright/test";
import { NINE, STEPS, screens } from "./screensSteps";

const MIN = 12;
const EXTRA = [{ name: "kitchen-dishes", path: "/admin/", width: 412, height: 915, step: "kitchen-dishes" }];   // screens with no baseline that still hold card boxes
for (const s of [...screens, ...EXTRA]) {
  test(`card boxes on ${s.name} keep their content ${MIN} px inside`, async ({ page, context }) => {
    await page.clock.install({ time: NINE });
    await page.setViewportSize({ width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    await page.evaluate(() => document.fonts.ready);
    const bad = await page.evaluate((min) => {
      const probe = document.createElement("i");
      probe.style.backgroundColor = "var(--gs-card)";
      document.body.appendChild(probe);
      const card = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const out: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 20 || getComputedStyle(el).backgroundColor !== card || getComputedStyle(el).visibility === "hidden") continue;
        const leaves = [...el.querySelectorAll<HTMLElement>("*")].filter((k) => {
          if (k.closest("[aria-hidden=true]")) return false;   // a drawing is no content
          const kr = k.getBoundingClientRect();
          return kr.width > 0 && kr.height > 0 && getComputedStyle(k).position !== "absolute" && (k.matches("img, svg, input, canvas") || (k.children.length === 0 && (k.textContent ?? "").trim()));
        });
        if (!leaves.length) continue;
        // What is seen: a part with no fill of its own begins where its words or its typing begin, after its own padding.
        const seen = (k: HTMLElement) => { const kr = k.getBoundingClientRect(), c = getComputedStyle(k), bare = (c.backgroundColor === "rgba(0, 0, 0, 0)" || c.backgroundColor === card) && parseFloat(c.borderLeftWidth) === 0; return { left: kr.left + (bare ? parseFloat(c.paddingLeft) : 0), right: kr.right - (bare ? parseFloat(c.paddingRight) : 0) }; };
        const left = Math.min(...leaves.map((k) => seen(k).left)) - r.left, right = r.right - Math.max(...leaves.map((k) => seen(k).right));
        if (left < min || right < min) { const edge = leaves.find((k) => seen(k).left - r.left < min || r.right - seen(k).right < min)!; out.push(`${el.tagName.toLowerCase()}.${el.className} left ${Math.round(left)} right ${Math.round(right)} via ${edge.tagName.toLowerCase()}.${edge.className} "${(edge.textContent ?? "").trim().slice(0, 20)}"`); }
      }
      return out;
    }, MIN);
    expect(bad).toEqual([]);   // decoration (the torn edge, absolute) is not content
  });
}
