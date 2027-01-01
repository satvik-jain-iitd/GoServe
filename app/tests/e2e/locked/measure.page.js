// Everything a person can see on a page, measured: words line by line, boxes, pictures, icons and controls, in CSS px. It runs inside the page.
// It measured every approved drawing once (refs/<name>.json, 24 Dec 2026) and measures the app in locked.ts. No class name is read, so the code is free
// to be built another way as long as it looks the same.
window.__gsMeasure = () => {
  const W = innerWidth,
    H = innerHeight,
    r1 = (n) => Math.round(n * 10) / 10;
  const st = document.createElement("style");
  st.textContent = "*{pointer-events:auto!important}";
  document.head.appendChild(st);
  const rgb = (c) => {
    const m = c.match(/[\d.]+/g);
    if (!m) return [0, 0, 0, 0];
    const v = m.map(Number);
    if (/^color\(srgb/.test(c)) return [Math.round(v[0] * 255), Math.round(v[1] * 255), Math.round(v[2] * 255), v[3] ?? 1];
    return [Math.round(v[0]), Math.round(v[1]), Math.round(v[2]), v[3] ?? 1];
  };
  const op = (el) => {
    let o = 1;
    for (let e = el; e; e = e.parentElement) o *= +getComputedStyle(e).opacity;
    return o;
  };
  const vis = (el) => {
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && op(el) > 0.05;
  };
  // the part of a box that its scrolling parents leave in view
  const clip = (el, r) => {
    let b = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    let fixed = getComputedStyle(el).position === "fixed";
    for (let e = el.parentElement; e && !fixed; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (/(hidden|auto|scroll|clip)/.test(s.overflowX + s.overflowY)) {
        const q = e.getBoundingClientRect();
        b = { l: Math.max(b.l, q.left), t: Math.max(b.t, q.top), r: Math.min(b.r, q.right), b: Math.min(b.b, q.bottom) };
      }
      if (s.position === "fixed") break;
    }
    return { l: Math.max(b.l, 0), t: Math.max(b.t, 0), r: Math.min(b.r, W), b: Math.min(b.b, H) };
  };
  const top = (el, x, y) => {
    const t = document.elementFromPoint(Math.min(Math.max(x, 0), W - 1), Math.min(Math.max(y, 0), H - 1));
    return !!t && (t === el || el.contains(t) || t.contains(el));
  };
  const over = (el, x, y) => {
    const t = document.elementFromPoint(Math.min(Math.max(x, 0), W - 1), Math.min(Math.max(y, 0), H - 1));
    if (!t) return true;
    if (t === el || el.contains(t)) return false;
    if (t.contains(el)) return false;
    return true;
  };
  // a transparent layer over a box (a scroll area over the coloured top) does not hide it
  const hides = (el, x, y) => {
    for (const t of document.elementsFromPoint(Math.min(Math.max(x, 0), W - 1), Math.min(Math.max(y, 0), H - 1))) {
      if (t === el || el.contains(t) || t.contains(el)) return false;
      const c = rgb(getComputedStyle(t).backgroundColor);
      if (/^(IMG|VIDEO|CANVAS)$/.test(t.tagName) || (c.length && (c[3] ?? 1) > 0.05)) return true;
    }
    return false;
  };
  const text = [],
    boxes = [],
    pics = [],
    ctl = [];
  const frag = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode,
      el = n.parentElement;
    if (!el || /^(STYLE|SCRIPT|NOSCRIPT|TITLE)$/.test(el.tagName)) continue;
    if (!n.data.trim() || !vis(el)) continue;
    if (el.closest("svg")) {
    }
    const s = getComputedStyle(el),
      rg = document.createRange();
    let cur = null;
    const d = n.data;
    for (let i = 0; i < d.length; i++) {
      if (/\s/.test(d[i]) && !cur) continue;
      rg.setStart(n, i);
      rg.setEnd(n, i + 1);
      const q = rg.getClientRects();
      const r = q[q.length - 1];
      if (!r || (r.width === 0 && !/\s/.test(d[i]))) continue;
      if (cur && Math.abs(r.top - cur.t) < Math.max(4, r.height * 0.5)) {
        cur.x += d[i];
        if (r.width) {
          cur.r = Math.max(cur.r, r.right);
          cur.b = Math.max(cur.b, r.bottom);
        }
      } else if (r.width) {
        if (cur) frag.push(cur);
        cur = { x: d[i], l: r.left, t: r.top, r: r.right, b: r.bottom, el, s };
      }
    }
    if (cur) frag.push(cur);
  }
  for (const f of frag) {
    f.x = f.x.replace(/\s+/g, " ");
    const c = clip(f.el, { left: f.l, top: f.t, right: f.r, bottom: f.b });
    if (c.r - c.l < 2 || c.b - c.t < 3) continue;
    const cx = (c.l + c.r) / 2,
      cy = (c.t + c.b) / 2;
    if (over(f.el, cx, cy) && over(f.el, c.l + 2, cy)) continue;
    const col = rgb(f.s.color);
    f.k = [
      Math.round(parseFloat(f.s.fontSize) * 10) / 10,
      f.s.fontWeight,
      f.s.fontFamily.split(",")[0].replace(/"/g, ""),
      col.slice(0, 3).join(","),
      r1(col[3] * op(f.el)),
    ];
    f.ok = true;
    f.cut = c.b - c.t < (f.b - f.t) * 0.7 || c.r - c.l < (f.r - f.l) * 0.7;
  }
  const F = frag.filter((f) => f.ok).sort((a, b) => a.t - b.t || a.l - b.l);
  const used = new Set();
  for (let i = 0; i < F.length; i++) {
    if (used.has(i)) continue;
    const a = F[i];
    let line = { ...a };
    used.add(i);
    let more = true;
    while (more) {
      more = false;
      for (let j = 0; j < F.length; j++) {
        if (used.has(j)) continue;
        const b = F[j];
        if (
          Math.abs((b.t + b.b) / 2 - (line.t + line.b) / 2) < 5 &&
          b.k.slice(0, 3).join() === line.k.slice(0, 3).join() &&
          b.k[3] === line.k[3] &&
          b.l >= line.r - 2 &&
          b.l - line.r < 7
        ) {
          line.x = line.x.replace(/ $/, "") + (b.l - line.r > 1.2 || / $/.test(line.x) || /^ /.test(b.x) ? " " : "") + b.x.trim();
          line.r = b.r;
          line.b = Math.max(line.b, b.b);
          used.add(j);
          more = true;
        }
      }
    }
    text.push({ x: line.x.trim(), b: [r1(line.l), r1(line.t), r1(line.r - line.l), r1(line.b - line.t)], f: line.k, ...(line.cut ? { cut: 1 } : {}) });
  }
  for (const el of document.body.querySelectorAll("*")) {
    if (!vis(el)) continue;
    const inSvg = el.closest("svg");
    if (inSvg && inSvg !== el) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 1.5) continue;
    const c = clip(el, r);
    if (c.r - c.l < 2 || c.b - c.t < 1.5) continue;
    const s = getComputedStyle(el);
    const cx = (c.l + c.r) / 2,
      cy = (c.t + c.b) / 2;
    const seen = [
      [cx, cy],
      [c.l + 3, c.t + 3],
      [c.r - 3, c.b - 3],
      [c.l + 3, cy],
      [cx, c.t + 2],
    ].some(([x, y]) => !hides(el, x, y));
    if (!seen) continue;
    const B = [r1(r.left), r1(r.top), r1(r.width), r1(r.height)],
      C = [r1(c.l), r1(c.t), r1(c.r - c.l), r1(c.b - c.t)];
    if (el.tagName === "IMG") {
      pics.push({ k: "img", b: B, c: C, src: (el.currentSrc || el.src).slice(0, 80).split("?")[0], fit: s.objectFit, pos: s.objectPosition, rad: s.borderTopLeftRadius });
    } else if (el.tagName.toLowerCase() === "svg" || el.tagName === "CANVAS" || el.tagName === "VIDEO") {
      pics.push({ k: "svg", b: B, c: C, col: rgb(s.color).slice(0, 3).join(","), d: (el.innerHTML || "").length });
    }
    const bg = rgb(s.backgroundColor),
      o = op(el),
      bw = [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(parseFloat),
      bc = [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor].map((x) => rgb(x));
    const hasB = bw.some((w, i) => w > 0 && bc[i][3] > 0.05),
      hasBg = bg[3] * o > 0.03,
      img = s.backgroundImage !== "none",
      sh = s.boxShadow !== "none";
    const tag = el.tagName.toLowerCase(),
      role = el.getAttribute("role");
    const isC = /^(button|input|textarea|select|a|summary)$/.test(tag) || /^(button|link|switch|checkbox|radio|tab)$/.test(role || "");
    if (hasB || hasBg || img || sh)
      boxes.push({
        b: B,
        c: C,
        bg: hasBg ? bg.slice(0, 3).join(",") : "",
        a: r1(bg[3] * o),
        bd: hasB ? bw.map((w, i) => (w > 0 && bc[i][3] > 0.05 ? `${r1(w)} ${bc[i].slice(0, 3).join(",")}` : "")).join("|") : "",
        rad: [s.borderTopLeftRadius, s.borderBottomRightRadius].join("/"),
        sh: sh ? s.boxShadow.slice(0, 90) : "",
        im: img ? 1 : 0,
        ...(isC ? { ctl: 1 } : {}),
      });
    if (isC)
      ctl.push({
        t: tag,
        r: role || "",
        n: (el.getAttribute("aria-label") || el.innerText || el.placeholder || el.value || "").replace(/\s+/g, " ").trim().slice(0, 80),
        b: B,
        off: !!el.disabled,
      });
  }
  st.remove();
  return { w: W, h: H, theme: document.documentElement.dataset.theme || "", text, boxes, pics, ctl };
};
