// SCREEN-002 welcome, 22 Dec: three ways to make the welcome appetising and alive (owner's voice note), drawn on the live build (4cf87c4, :4180).
// The website's own photos (justgoserve.com, fetched 22 Dec) are served to the page for the picture. Only Continue with mobile shows (his A2 ask).
// Each option is a function of time t, so a frame is exact: the motion is described on the board, the frames show it.
import { test, type Browser, type Page } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/w002"; const IMG = OUT + "/img/";
const facts: Record<string, unknown> = {};
const ctx = (b: Browser, size: { width: number; height: number }) => b.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });

const setup = (page: Page, opt: string, night: boolean) => page.evaluate(([opt, night]) => {
  if (night) document.documentElement.setAttribute("data-theme", "night");
  const ways = document.querySelector(".ui-ways")!;
  for (const b of [...ways.querySelectorAll("button")]) if (!/mobile/i.test(b.textContent || "")) (b.closest(".ui-google-stack") || b).remove();
  const host = document.querySelector(".ui-welcome-thali") as HTMLElement;
  host.innerHTML = ""; host.style.cssText = "flex: 1; min-height: 0; position: relative; display: block; padding: 0; margin: 0";
  const css = document.createElement("style"); css.textContent = `
   .rv-stage { position: absolute; inset: 0; overflow: hidden; border-radius: 14px; background: #1b1a17 }
   .rv-stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform-origin: 50% 60% }
   .rv-bars { position: absolute; left: 12px; right: 12px; top: 12px; display: flex; gap: 6px; z-index: 3 }
   .rv-bars i { flex: 1; height: 3px; border-radius: 2px; background: rgba(255,255,255,.35); overflow: hidden; position: relative }
   .rv-bars i b { position: absolute; inset: 0; background: #fff; transform-origin: left }
   .rv-cap { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; padding: 48px 16px 14px; color: #fff; font: 600 19px/1.25 var(--gs-font-head, inherit);
     background: linear-gradient(to top, rgba(20,16,10,.78), rgba(20,16,10,0)); text-wrap: balance }
   .rv-cap small { display: block; font: 500 13px/1.3 var(--gs-font-body, inherit); opacity: .85; margin-top: 4px; letter-spacing: .01em }
   .rv-menu { position: absolute; inset: 0; overflow: hidden }
   .rv-track { position: absolute; top: 0; bottom: 92px; left: 0; display: flex; gap: 14px; align-items: center }
   .rv-plate { flex: none; border-radius: 50%; overflow: hidden; box-shadow: 0 10px 28px rgba(40,30,10,.28) }
   .rv-plate img { width: 100%; height: 100%; object-fit: cover; transform: scale(1.22) }
   .rv-name { position: absolute; left: 0; right: 0; text-align: center; font: 700 21px/1.2 var(--gs-font-head, inherit); color: var(--md-on-surface) }
   .rv-name small { display: block; font: 500 13px/1.3 var(--gs-font-body, inherit); color: var(--md-on-surface-variant); margin-top: 2px }
   .rv-dots { position: absolute; left: 0; right: 0; bottom: -8px; display: flex; justify-content: center; gap: 6px }
   .rv-dots i { width: 6px; height: 6px; border-radius: 3px; background: var(--md-outline-variant) } .rv-dots i.on { width: 18px; background: var(--md-primary) }
   .rv-turn { position: absolute; left: 50%; top: 50%; border-radius: 50%; overflow: hidden; box-shadow: 0 14px 34px rgba(40,30,10,.3) }
   .rv-turn img { width: 100%; height: 100%; object-fit: cover; transform-origin: 50% 50% }
   .rv-steam { position: absolute; left: 50%; z-index: 2; pointer-events: none }
   .rv-steam path { fill: none; stroke: var(--md-outline); stroke-width: 3; stroke-linecap: round }`;
  document.head.appendChild(css);
  const w = host.clientWidth, h = host.clientHeight; (window as any).__rv = { opt, w, h };
  if (opt === "A") {
    host.innerHTML = `<div class="rv-stage">${["reel-tadka-p-720", "reel-roti-p-720", "reel-dal-p-720", "reel-lid-p-720"].map((s) => `<img src="/rv/${s}.webp" alt="">`).join("")}
      <div class="rv-bars">${"<i><b></b></i>".repeat(4)}</div><div class="rv-cap"></div></div>`;
  } else if (opt === "B") {
    const d = Math.min(w - 64, h - 92);
    host.innerHTML = `<div class="rv-menu"><div class="rv-track">${["menu-thali-540", "menu-rajma-540", "menu-litti-540", "menu-aloo-paratha-540"].map((s) => `<div class="rv-plate" style="width:${d}px;height:${d}px"><img src="/rv/${s}.webp" alt=""></div>`).join("")}</div>
      <div class="rv-name" style="top:${(h - 92 - d) / 2 + d + 14}px"></div><div class="rv-dots" style="top:${(h - 92 - d) / 2 + d + 74}px;bottom:auto">${"<i></i>".repeat(4)}</div></div>`;
    (window as any).__rv.d = d;
  } else {
    const d = Math.min(w - 40, h - 96);
    host.innerHTML = `<svg class="rv-steam" width="120" viewBox="0 0 120 70" height="60" style="top:${(h - d) / 2 + 22 - 74}px;margin-left:-60px"><path d="M30 66c-8-12 8-18 0-30s6-20 0-32"/><path d="M60 66c-8-12 8-18 0-30s6-20 0-32"/><path d="M90 66c-8-12 8-18 0-30s6-20 0-32"/></svg>
      <div class="rv-turn" style="width:${d}px;height:${d}px;margin:${-d / 2 + 22}px 0 0 ${-d / 2}px"><img src="/rv/menu-thali-540.webp" alt=""></div>`;
    (window as any).__rv.d = d;
  }
  return { w, h };
}, [opt, night] as const);

// the state at t seconds
const at = (page: Page, t: number) => page.evaluate((t) => {
  const { opt, w, d } = (window as any).__rv;
  if (opt === "A") {   // 3.2 s a photo, 0.7 s cross-fade, a slow push-in from 1.00 to 1.08
    const S = 3.2, F = 0.7, imgs = [...document.querySelectorAll(".rv-stage img")] as HTMLElement[], n = imgs.length;
    const cap = [["Tadka, the moment you order", "Cooked fresh in a kitchen near you"], ["Rotis, puffed on the flame", "Made when you order, not before"], ["Dal, poured hot", "Into a tray that goes back to the earth"], ["Packed, and on its way", "Hot at your door in about 20 minutes"]];
    const i = Math.floor(t / S) % n, p = (t % S) / S;
    imgs.forEach((im, k) => { const into = (t % S) - (S - F); const show = k === i ? 1 : (k === (i + 1) % n && into > 0 ? into / F : 0);
      const pk = k === i ? p : 0; im.style.opacity = String(k === (i + 1) % n && into > 0 ? show : k === i ? 1 : 0); im.style.zIndex = String(k === i ? 1 : 2); im.style.transform = `scale(${1 + 0.08 * pk})`; });
    [...document.querySelectorAll(".rv-bars b")].forEach((b, k) => ((b as HTMLElement).style.transform = `scaleX(${k < i ? 1 : k === i ? p : 0})`));
    (document.querySelector(".rv-cap") as HTMLElement).innerHTML = `${cap[i][0]}<small>${cap[i][1]}</small>`;
    return { slide: i };
  }
  if (opt === "B") {   // a plate rests 2.6 s, then slides 0.7 s to the next; the next plate peeks in on the right
    const S = 3.3, R = 2.6, names = [["Veg thali", "Dal, sabzi, rice, rotis, salad"], ["Rajma chawal", "Slow-cooked rajma, rice, onion, lemon"], ["Litti chokha", "Roasted litti, aloo-baingan chokha, ghee"], ["Aloo paratha", "Two parathas, curd, pickle"]];
    const i = Math.floor(t / S) % 4, s = t % S, mv = s > R ? (1 - Math.cos(Math.PI * (s - R) / (S - R))) / 2 : 0;
    const step = d + 14, x0 = (w - d) / 2; (document.querySelector(".rv-track") as HTMLElement).style.transform = `translateX(${x0 - step * (i + mv)}px)`;
    const j = mv > 0.5 ? (i + 1) % 4 : i; (document.querySelector(".rv-name") as HTMLElement).innerHTML = `${names[j][0]}<small>${names[j][1]}</small>`;
    [...document.querySelectorAll(".rv-dots i")].forEach((e, k) => e.classList.toggle("on", k === j));
    return { plate: j };
  }
  const a = (t * 9) % 360;   // one turn in 40 s; the steam rises and fades on a 2.4 s loop
  (document.querySelector(".rv-turn img") as HTMLElement).style.transform = `rotate(${a}deg)`;
  [...document.querySelectorAll(".rv-steam path")].forEach((p, k) => { const q = ((t + k * 0.8) % 2.4) / 2.4; (p as SVGElement).style.opacity = String(Math.sin(Math.PI * q) * 0.9); (p as SVGElement).style.transform = `translateY(${-10 * q}px)`; });
  return { angle: Math.round(a) };
}, t);

const TIMES: Record<string, number[]> = { A: [1.6, 4.8, 6.0, 8.0], B: [1.0, 3.05, 4.3, 7.6], C: [0.6, 5.0, 9.4] };
for (const size of [{ width: 412, height: 915 }, { width: 360, height: 640 }]) for (const night of [false, true]) for (const opt of ["A", "B", "C"]) {
  if (night && size.width === 360) continue;
  test(`welcome ${opt} ${size.width}${night ? " night" : ""}`, async ({ browser }) => {
    const c = await ctx(browser, size); await c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
    const page = await c.newPage(); await signinSetup(c, page, { size });
    await page.route("**/rv/*.webp", (r) => r.fulfill({ path: IMG + r.request().url().split("/").pop(), contentType: "image/webp" }));
    await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).waitFor(); await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }); await page.waitForTimeout(400);
    const box = await setup(page, opt, night); await page.waitForFunction(() => [...document.images].every((i) => i.complete)); 
    const ts = night ? TIMES[opt].slice(0, 1) : TIMES[opt];
    for (const t of ts) { const st = await at(page, t); await page.waitForTimeout(60);
      const name = `${opt}${size.width}${night ? "n" : ""}-t${String(Math.round(t * 100)).padStart(3, "0")}`; await page.screenshot({ path: `${OUT}/${name}.png` }); facts[name] = { ...box, ...st }; }
    const f = `${OUT}/facts.json`; const all = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}; fs.writeFileSync(f, JSON.stringify({ ...all, ...facts }, null, 1)); await c.close();
  });
}
