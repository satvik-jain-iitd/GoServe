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
const day = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
const lastDay = (iso) => day(new Date(new Date(iso) - 60000));
/* "29 December, raat 8 baje". Every date in a text is one of these words in brackets, and comes from the server's settings. The *En keys give the same date in English for English copy. */
const at = (iso) => { const d = new Date(new Date(iso) - 60000), z = { timeZone: "Asia/Kolkata" }, t = new Date(iso), h = Number(t.toLocaleString("en-GB", { ...z, hour: "2-digit", hour12: false })) % 24, m = t.toLocaleString("en-GB", { ...z, minute: "2-digit" }).padStart(2, "0"); return `${d.toLocaleDateString("en-IN", { ...z, day: "numeric", month: "long" })}, ${h < 4 || h > 19 ? "raat" : h < 12 ? "subah" : h < 16 ? "dopahar" : "shaam"} ${h % 12 || 12}${m === "00" ? "" : ":" + m} baje`; };
const inEnglish = (iso) => new Date(iso).toLocaleString("en-US", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).replace(" at ", ", ").replace(":00", "").replace(/am|pm/, (x) => x.toUpperCase());
const dates = (t) => t.replace(/\{(form|formDay|formEnglish|formEn|end|endDay|endEn|last|lastEn|gone)\}/g, (_, k) => ({ form: at(PR.formEnds), formDay: lastDay(PR.formEnds), formEnglish: inEnglish(PR.formEnds), formEn: inEnglish(PR.formEnds), end: at(PR.ends), endDay: lastDay(PR.ends), endEn: inEnglish(PR.ends), last: at(new Date(PR.ends) - 18e5), lastEn: inEnglish(new Date(PR.ends) - 18e5), gone: PR.gone })[k]);
const setDates = (form, end) => { if (form) PR.formEnds = form; if (end) PR.ends = end; document.querySelectorAll("[data-date]").forEach((n) => { n.textContent = dates(`{${n.dataset.date}}`); }); };
setDates(); document.querySelectorAll("[data-name]").forEach((n) => { n.textContent = PR.name; }); document.querySelectorAll("[data-by]").forEach((n) => { n.textContent = PR.by; });
/* a "GoServe" link goes to .com; if that does not answer, to .in (the same site). Looked up as the page opens, so a press is never held up. _headers must allow the .com call */
if (PR.goserveSiteIn && document.querySelector("[data-goserve]")) fetch(PR.goserveSite + "/", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(6000) }).then((r) => { if (!r.ok) throw 0; }).catch(() => { PR.goserveSite = PR.goserveSiteIn; document.querySelectorAll("[data-goserve]").forEach((a) => { a.href = PR.goserveSite; }); });
