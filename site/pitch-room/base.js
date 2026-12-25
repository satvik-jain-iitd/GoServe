/* small tools for all three pages. Everything typed by a person goes in as text, never as HTML. */
const $ = (i) => document.getElementById(i);
const el = (tag, props, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k === "html") n.innerHTML = v; else n.setAttribute(k, v === true ? "" : v); } for (const c of kids.flat(9)) if (c != null && c !== false) n.append(c); return n; };
const put = (id, ...kids) => { const n = typeof id === "string" ? $(id) : id; n.replaceChildren(...kids.flat(9).filter((k) => k != null && k !== false)); return n; };
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private window */ } } };
async function api(op, body, headers) {
  let r; const ms = op === "review" ? 145000 : 100000;
  try { r = await fetch(PR.api, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ op, ...body }), signal: AbortSignal.timeout(ms) }); } catch { throw new Error("net"); }
  const j = await r.json().catch(() => ({ error: "server" })); if (!r.ok || j.error) throw new Error(j.error || "server"); return j;
}
const day = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
const lastDay = (iso) => day(new Date(new Date(iso) - 60000));
document.querySelectorAll("[data-name]").forEach((n) => { n.textContent = PR.name; }); document.querySelectorAll("[data-by]").forEach((n) => { n.textContent = PR.by; });
