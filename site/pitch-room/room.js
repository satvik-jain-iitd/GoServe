{
/* the personal key comes once in the link after #, then stays in this browser. It is never part of an address that a server sees. */
const inLink = /[#&]k=([0-9a-f]{64})/.exec(location.hash); if (inLink) { if (store.get("pr-key") !== inLink[1]) ["pr-draft", "pr-ans", "pr-q"].forEach((k) => store.set(k, null)); store.set("pr-key", inLink[1]); history.replaceState(null, "", location.pathname); }
const inWait = /[#&]s=([0-9a-f]{64})/.exec(location.hash); if (inWait) { store.set("pr-status", inWait[1]); history.replaceState(null, "", location.pathname); }
let WAIT = store.get("pr-status"), KEY = inLink?.[1] || (inWait ? null : store.get("pr-key")), DEV = store.get("pr-dev");
if (!DEV) { DEV = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); store.set("pr-dev", DEV); }
const go = (op, b) => api(op, b, { "x-pass": KEY || "", "x-device": DEV });
const S = { me: null, file: null, limit: null, closed: null, r: null, t0: 0, busy: false }, sleep = (ms) => new Promise((r) => setTimeout(r, calm ? 60 : ms)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const TEN = 10;      // the sharks there are; five of them are not on this page until round 2
const face = (id) => CAST[id].svg.replace('viewBox="0 0 160 200"', 'viewBox="22 8 116 104"'), nm = (id) => CAST[id].first;
const WORD = { crowd: "Abhi bheed hai. Das minute baad dobara dabaiye, aapka round bacha hua hai.", net: "Internet ruk gaya. Aapka likha yahin hai, dobara dabaiye.", server: "Humari taraf se gadbad hui. Dobara dabaiye.", busy: "Pichla jawab abhi ja raha hai. Kuch second baad dabaiye.", review_failed: "Review beech mein ruk gaya. Dobara dabaiye.", pitch: "Pitch 120 akshar se 300 shabd ke beech honi chahiye.", company: "Naam likhiye.", answer: "Jawab 700 akshar tak likhiye.", used_up: "Aapke rounds khatam ho gaye.", ai_off: "Sharks abhi jawab nahi de pa rahe. Dikkat humari taraf ki hai, aapki nahi. Ye round ginti mein nahi juda, aur aapka likha bacha hua hai.", liked: "Pehle ek chuniye.", question: "Ek sawaal likhiye.", question_again: "Ye sawaal ho chuka. Kuch naya?", city: "Sheher ka naam likhiye.", too_many_here: "Bahut baar try hua. Ek ghante baad aaiye." };
const END = { paused: ["Room abhi band hai", "Thodi der mein dobara dekhiye. Aapka link kaam karta rahega."], ended: ["Ye gift khatam ho gaya", "Naye round band ho chuke hain. Khelne ke liye shukriya."], money: ["Saare rounds ho gaye", "Is gift ka AI budget poora lag chuka hai. Khelne ke liye shukriya."], today: ["Aaj ke rounds ho gaye", "Aaj ka AI budget lag chuka hai. Naya budget raat 12 baje aata hai, par ye gift {end} band ho jaata hai."], late: ["Ab naya round shuru nahi hoga", "Rounds {end} band hote hain, isliye naya round {last} tak hi shuru hota tha. Khelne ke liye shukriya."], no_access: ["Is link par kuch nahi mila", "Shayad link adhoora copy hua. Kho gaya ho, to " + PR.by + " ko LinkedIn par likhiye. Form nahi bhara, to pehle access maangiye."], devices: ["Ye link kaafi devices par khul chuka hai", "Apne pehle wale phone ya computer par kholiye, ya " + PR.by + " se naya link maangiye."] };
const wall = (k) => { const [h, p] = END[k] || ["Room nahi khula", WORD[k] || WORD.server]; put("app", el("div", { class: "msg" }, el("h1", {}, h), el("p", {}, dates(p)), k === "no_access" ? el("a", { class: "btn", href: "/pitch-room/#form" }, "Access maangiye") : ["net", "server"].includes(k) ? el("button", { class: "btn", onclick: open_ }, "Dobara kholiye") : null)); };
const tell = (t) => { $("said").textContent = t; };
const left = () => { $("left").textContent = S.me ? `${S.me.left} round baaki` : ""; };

/* the link from the end of the form. It looks again by itself once a minute, and turns into the room after a yes. */
let again;
async function status() {
  clearTimeout(again); let x; try { x = await api("status", { t: WAIT }); } catch (e) { if (e.message === "no_access") { store.set("pr-status", null); WAIT = null; } return wall(e.message); }
  if (x.state === "open") { KEY = x.key; store.set("pr-key", KEY); return open_(); }
  const f = (t) => dates(t).replaceAll("{by}", PR.by), [h, p] = PR.wait[x.state], url = `${PR.site}/room/#s=${WAIT}`;
  put("app", el("div", { class: "msg" }, el("h1", {}, f(h)), el("p", {}, f(p)),
    x.state === "wait" ? el("div", { class: "row" }, el("button", { type: "button", class: "btn", onclick: status }, "Dobara dekhiye"), el("button", { type: "button", class: "btn ghost", onclick: (e) => navigator.clipboard.writeText(url).then(() => { e.target.textContent = "Link copy ho gaya"; }, () => { e.target.textContent = url; }) }, "Is page ka link copy kijiye")) : null));
  if (x.state === "wait") again = setTimeout(() => { document.hidden ? document.addEventListener("visibilitychange", status, { once: true }) : status(); }, 60000);
}
async function open_() {
  if (!KEY) return WAIT ? status() : wall("no_access");
  try {
    const x = await go("enter"); meet(x.more); setDates(null, x.closesAt); Object.assign(S, { me: x.me, file: x.file, limit: x.limit, closed: x.closed, r: x.round }); left(); wipe();
    if (S.r?.status === "asking") return stage(false);
    if (S.r?.status === "review") return review();
    x.closed && S.r?.status !== "done" ? (S.me.past.length ? report() : wall(x.closed)) : x.closed ? report() : setup();
  } catch (e) { if (e.message === "no_access") { store.set("pr-key", null); KEY = null; if (WAIT) return status(); } wall(e.message); }
}
const wipe = () => { $("wipe").hidden = false; put("wipe", el("button", { type: "button", onclick: () => put("wipe", "Aapki details, pitch, jawab aur review database se hat jayenge, Drive ka folder bin mein jayega, aur ye link band ho jayega. ", el("button", { type: "button", onclick: async () => { try { await go("forget"); ["pr-key", "pr-status", "pr-draft", "pr-q", "pr-ans"].forEach((k) => store.set(k, null)); KEY = WAIT = null; S.me = null; left(); $("wipe").hidden = true; put("app", el("div", { class: "msg" }, el("h1", {}, "Aapka data hat gaya"), el("p", {}, "Practice karne ke liye shukriya."))); } catch (e) { put("wipe", WORD[e.message] || WORD.server); } } }, "Haan, sab mitaiye"), " ", el("button", { type: "button", onclick: wipe }, "Rehne dijiye")) }, "Mera data mitaiye")); };

/* what the sharks already know, from the file that came with the form */
function brief() {
  const n = S.file?.notes; if (!n) return null; const bul = (h, a) => a?.length ? [h ? el("h3", {}, h) : null, el("ul", {}, a.map((x) => el("li", {}, x)))] : null;
  return el("section", { class: "file" }, el("details", {}, el("summary", {}, "Sharks ke notes ki khaas baatein"), bul("", n.core), bul("Ye do baatein aapas mein nahi milti", n.clash), bul("Ye file mein nahi mila", n.gap), el("p", { class: "small" }, "Kuch galat hai? Pitch mein sahi baat likh dijiye, sharks usi se chalenge.")));
}

/* ---------- before the round ---------- */
function setup(msg, fine) {
  const d = (() => { try { return JSON.parse(store.get("pr-draft")) || {}; } catch { return {}; } })(), L = S.limit, words = (t) => t.trim() ? t.trim().split(/\s+/).length : 0;
  const co = el("input", { type: "text", id: "co", maxlength: 80, value: d.co || S.me.company || "" }), ta = el("textarea", { id: "pitch", maxlength: L.pitchMax, placeholder: "Jaise aap investor ke saamne bolenge." }); ta.value = d.pitch || S.r?.pitch || "";
  const n = el("span"), e = el("p", { class: "err", role: "alert" }), b = el("button", { class: "btn", type: "submit" }, "Sharks ke saamne jaiye");
  const keep = () => { const w = words(ta.value); n.textContent = `${w} / ${L.pitchWords} shabd`; n.className = w > L.pitchWords ? "over" : ""; store.set("pr-draft", JSON.stringify({ co: co.value, pitch: ta.value })); };
  ta.oninput = co.oninput = () => { keep(); e.textContent = ""; };
  const form = el("form", { novalidate: true, onsubmit: async (ev) => {
    ev.preventDefault(); if (S.busy) return; const p = ta.value.trim();
    if (co.value.trim().length < 2) { e.textContent = WORD.company; return co.focus(); }
    if (p.length < L.pitchMin) { e.textContent = "Pitch thodi aur likhiye. Kya banate hain ya banana chahte hain, kiske liye, aur abhi tak kya kiya."; return ta.focus(); }
    if (words(p) > L.pitchWords) { e.textContent = `Pitch ${L.pitchWords} shabd se lambi hai. Investor bhi itna nahi sunta.`; return ta.focus(); }
    S.busy = true;
    try { const [x] = await Promise.all([go("start", { company: co.value, pitch: p }).then((y) => { if (y.care) throw Object.assign(new Error("care"), y); return y; }), cards(S.me.cast)]); S.busy = false; S.r = x.round; S.me.left = x.left; left(); await stage(true); }
    catch (x) { S.busy = false; x.care ? care(x.care) : END[x.message] ? wall(x.message) : setup(WORD[x.message] || WORD.server); }
  } },
    el("div", { class: "f" }, el("label", { for: "co" }, "Jo bana rahe hain, uska naam"), co),
    el("p", { class: "lead" }, `Aapki pitch sirf ${PR.by} aur AI padhte hain, kisi aur ko nahi dikhayi jaati. Neeche ke button se kabhi bhi mita sakte hain, warna ${dates("{gone}")} tak khud mit jaati hai.`),
    el("div", { class: "f" }, el("label", { for: "pitch" }, "Aapki pitch"), ta, el("div", { class: "count" }, el("span", {}, "Yahan paste kijiye ya likhiye."), n)),
    el("p", { class: "lead" }, (S.me.way.open ? "Paanch sharks, das sawaal. Har shark do baar poochega, aur koi sawaal dobara nahi. " : `Das sharks, paanch families. ${S.me.way.played ? "Is baar baaki paanch aayenge. Pitch sudhaar lijiye, koi sawaal dobara nahi aayega. " : "Pehle round mein har family se ek aata hai. "}Har shark ek hi sawaal poochega. `) + "Sharks banaye hue hain, aur kuch jaan boojhkar rude hain. Kabhi jaan boojhkar galat baat bhi kahenge, use sahi kijiye."), e, el("div", { class: "row" }, b));
  const none = S.me.left < 1;
  put("app", el("section", { class: "set" }, el("h1", {}, none ? "Aapke rounds khatam ho gaye" : `${S.me.name.split(" ")[0]}, apni pitch daaliye`), none ? el("p", { class: "lead" }, S.me.way.offer && lastCall() ? "Teesra round bhi hai, das sawaal wala." : "Khelne ke liye shukriya. Mock interview yahin tak tha.") : el("div", { class: "steps" }, fine ? el("p", { class: "note", role: "status" }, msg) : null, S.me.way.open ? me() : null, brief(), form), none ? wayBox() : null,
    el("aside", {}, el("h3", {}, "Achhi pitch mein ye chaar baatein"), el("ul", { class: "tips" }, [["Kya", "Ek line, jo aapki dadi bhi samjhein."], ["Kiske liye", "Ek asli customer, aur uski dikkat."], ["Ab tak", "Kitne customer, kitna paisa. Sirf idea hai to: kis se baat ki, unhone kya kaha."], ["Kya chahiye", "Kitna paisa, kitna hissa, kis kaam ke liye."]].map(([a, c]) => el("li", {}, el("b", {}, a), c))),
      S.me.past.length ? el("div", { class: "past" }, el("h3", {}, "Pichle rounds"), el("ul", {}, S.me.past.map((p) => el("li", {}, day(p.at) + `, ${p.n || (p.mode === "ten" ? 10 : 5)} sawaal`, el("b", {}, p.score + "/10"))))) : null,
      S.r?.status === "done" && S.r.review ? el("p", { style: "margin-top:18px" }, el("button", { class: "btn ghost small", type: "button", onclick: showReview }, "Pichla review dekhiye")) : null, S.me.past.length ? el("p", {}, el("button", { class: "btn ghost small", type: "button", id: "all", onclick: report }, "Poori report, saare rounds")) : null)));
  keep(); if (msg && !none && !fine) { e.textContent = msg; e.scrollIntoView({ block: "center" }); }
}

/* ten cards face down are mixed, five are drawn, one for each side of a business, and turn over one by one. The other five stay face down. Runs while Claude reads the pitch, so nobody waits for it. */
const side = (id) => Object.values(PR.sides).find(([, two]) => two.includes(id))[0];
const FIN = '<svg viewBox="0 0 60 84" aria-hidden="true"><path d="M10 58C16 34 30 22 46 18c-5 13-4 27 4 40z" fill="#0fbeaf"/><path d="M6 64q8 -6 16 0t16 0 16 0" fill="none" stroke="#7fe3da" stroke-width="3" stroke-linecap="round"/></svg>';
async function cards(cast) {
  let skip = calm, wake; const nap = (ms) => skip ? null : Promise.race([sleep(ms), new Promise((r) => { wake = r; })]), n = TEN;
  const back = Array.from({ length: n }, () => el("div", { class: "bk", html: FIN })), deal = el("div", { class: "deal", "aria-hidden": "true" }, back);
  const five = el("ul", { class: "drawn" }, cast.map((id) => el("li", { html: face(id) }, el("div", {}, el("em", {}, side(id)), el("b", {}, nm(id)), el("span", {}, PR.lines[id]), el("details", {}, el("summary", {}, "Inse miliye"), el("p", {}, PR.intro[id][1]))))));
  const late = S.me.way.open, h = el("h1", {}, late ? "Paanch sharks, das sawaal" : S.me.way.played ? "Chai khatam. Aaj baaki paanch aaye hain." : "Das sharks, paanch families"), p = el("p", { class: "lead" }), b = el("button", { type: "button", class: "btn ghost small", onclick: () => { skip = true; wake?.(); } }, "Seedha dikhaiye"), row = el("div", { class: "row" }, b);
  put("app", el("section", { class: "draw" }, h, deal, five, p, row)); $("app").scrollIntoView({ block: "start" });
  /* the deck: five in a row, two rows. A place is a column and a row; the cards change places, then five go up and out. */
  const W = Math.min(deal.clientWidth, 640), g = W < 420 ? 8 : 14, w = Math.min(92, (W - g * 4) / 5), H = w * 1.4, at = (c, i) => { c.style.transform = `translate(${(i % 5) * (w + g)}px,${Math.floor(i / 5) * (H + g)}px)`; };
  deal.style.cssText = `--w:${w}px;height:${2 * H + g}px`; const l = [...back]; l.forEach((c) => { c.style.transform = `translate(${2 * (w + g)}px,${H / 2}px)`; });
  await nap(80); deal.classList.add("go"); l.forEach(at); await nap(600);
  for (let k = 0; k < 3; k++) { l.push(l.shift()); [l[k], l[9 - k]] = [l[9 - k], l[k]]; [l[2], l[6]] = [l[6], l[2]]; l.forEach(at); await nap(400); }
  for (let k = 0; k < 5; k++) { l[[0, 2, 4, 6, 9][k]].classList.add("pick"); await nap(110); } await nap(250);
  /* what is left of the deck: five cards nobody has seen */
  const rest = l.filter((c) => !c.classList.contains("pick")); l.forEach((c) => c.classList.contains("pick") && c.classList.add("up")); await nap(300); l.forEach((c) => c.classList.contains("pick") && c.remove()); rest.forEach(at); const names = Object.entries(PR.sides).map(([, x]) => x[0]); rest.forEach((c, i) => c.append(el("b", {}, names[i]))); deal.style.height = H + "px"; deal.classList.add("rest");
  if (!late && !S.me.way.played) h.textContent = "Aaj har family se ek aaya hai"; const li = [...five.children]; for (const x of li) { x.classList.add("on"); await nap(620); } li.forEach((x) => x.classList.add("on")); b.remove();
  tell(`Aaj ka panel: ${cast.map((id) => `${nm(id)}, ${side(id)}`).join(". ")}`); put(p, late ? "Har shark do baar. Koi sawaal dobara nahi." : S.me.way.played ? "Ab aap dason se mil liye." : "Baaki paanch bahar chai pee rahe hain.");
  /* they start when the visitor is ready; by then Claude has mostly read the pitch */
  await new Promise((r) => { put(row, el("button", { type: "button", class: "btn", id: "begin", onclick: r }, "Shuru kijiye")); row.firstChild.focus({ preventScroll: true }); });
  put(row, el("p", { class: "dots" }, "Sharks aapki pitch padh rahe hain"));
}

/* ---------- the round ---------- */
const seat = (id) => $("s-" + id), here = () => S.r.cast || Object.keys(CAST), all = () => here().map(seat);
const quiet = () => { all().forEach((s) => { s.classList.remove("on", "up", "say", "talks"); s.querySelector(".pop")?.remove(); }); $("seats").classList.remove("dim"); };
const pop = async (id, t) => { const s = seat(id); s.classList.add("talks", "say"); s.append(el("div", { class: "pop" }, t)); await sleep(1500 + t.length * 22); s.querySelector(".pop")?.remove(); s.classList.remove("talks", "say"); };
let clock;
const pips = () => { const r = S.r, i = r.log.length; return [...Array.from({ length: r.n }, (_, j) => el("i", { class: j < i - 1 ? "d" : j === i - 1 ? "n" : "" })), el("span", {}, `Sawaal ${i} / ${r.n}`), el("span", { id: "tm" }, "")]; };
function build() {
  const ta = el("textarea", { id: "ans", maxlength: S.limit.answer, "aria-label": "Aapka jawab", placeholder: "Jaise bolenge, waise likhiye." });
  put("app", el("section", { class: "stage" }, el("p", { class: "scene" }, S.r.scene), el("div", { class: "seats five", id: "seats" }, here().map((id, i) => el("div", { class: "seat", id: "s-" + id, style: `--d:${-i * 1.37}s`, html: CAST[id].svg }, el("div", { class: "plate" }, nm(id))))),
    el("div", { class: "ask" }, el("div", { class: "tops" }, el("div", { class: "pips", id: "pips" }), el("button", { type: "button", class: "btn ghost small", id: "end", onclick: leave }, "Interview khatam kijiye")), el("div", { class: "leave", id: "leave", role: "group", "aria-label": "Interview khatam karna", hidden: true }), el("div", { class: "who", id: "who" }), el("p", { class: "line", id: "line" }), ta, el("p", { class: "err", id: "oops", role: "alert" }),
      el("div", { class: "row" }, el("button", { class: "btn", id: "ok", onclick: () => answer(false) }, "Jawab dijiye"), el("button", { class: "btn ghost", id: "blank", onclick: () => answer(true) }, "Dimaag blank ho gaya")))));
  ta.oninput = () => { store.set("pr-ans", ta.value); $("ok").disabled = !ta.value.trim() || S.busy; };
}
const lock = (on) => { S.busy = on; $("ans").disabled = on; $("blank").disabled = on; $("end").disabled = on; $("ok").disabled = on || !$("ans").value.trim(); };
async function stage(fresh) {
  build(); lock(true); const e = S.r.log.at(-1); clearInterval(clock); put("pips", pips());
  if (fresh) { $("app").scrollIntoView({ block: "start" }); await sleep(500); seat(e.s).classList.add("up"); await sleep(1100); }
  await spotlight(e, fresh); if (!fresh) { $("ans").value = store.get("pr-ans") || ""; } lock(false); if (fresh) $("ans").focus({ preventScroll: true });
}
async function spotlight(e, slow) {
  quiet(); $("seats").classList.add("dim"); const s = seat(e.s); s.classList.add("on");
  put("who", el("b", {}, nm(e.s)), el("i", {}, PR.role[e.s] + (e.note ? ". " + e.note : ""))); const L = $("line"); tell(`${nm(e.s)}: ${e.q}`);
  if (slow && !calm) { s.classList.add("say"); L.textContent = ""; for (const w of e.q.split(" ")) { L.textContent += (L.textContent ? " " : "") + w; await sleep(55); } s.classList.remove("say"); } else L.textContent = e.q;
  S.t0 = Date.now(); clearInterval(clock); clock = setInterval(() => { const t = $("tm"); if (!t) return clearInterval(clock); const x = Math.floor((Date.now() - S.t0) / 1000); t.textContent = `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; }, 1000);
}
async function answer(froze) {
  if (S.busy) return;
  /* the first time the same shark says a kind line and the question stays */
  const now = S.r.log.length - 1; if (froze && S.calm !== S.r.id + now) { S.calm = S.r.id + now; const id = S.r.log[now].s; $("blank").textContent = "Phir bhi blank, aage badhiye"; tell(`${nm(id)}: ${PR.blank[id]}`); await pop(id, PR.blank[id]); return $("ans")?.focus({ preventScroll: true }); }
  const text = $("ans").value.trim(); if (!froze && !text) return; lock(true); $("oops").textContent = "";
  const r = S.r, turn = r.log.length - 1, prev = r.log[turn], b = $(froze ? "blank" : "ok"), label = b.textContent; b.replaceChildren(el("span", { class: "dots" }, "Sharks soch rahe hain")); clearInterval(clock);
  try {
    const x = await go("answer", { round: r.id, turn, text, froze, seconds: (Date.now() - S.t0) / 1000 }); store.set("pr-ans", null); if (x.care) return care(x.care);
    S.r = x.round; $("ans").value = ""; b.textContent = label; $("blank").textContent = "Dimaag blank ho gaya"; $("line").textContent = "";
    if (S.r.status !== "asking") { quiet(); return review(); }
    const said = S.r.log[turn].react, nx = S.r.log.at(-1); quiet(); put("who"); if (said) { tell(`${nm(prev.s)}: ${said}`); await pop(prev.s, said); }
    seat(nx.s).classList.add("up"); await sleep(1000);
    put("pips", pips()); await spotlight(nx, true); lock(false); $("ans").focus({ preventScroll: true });
  } catch (e) { b.textContent = label; if (END[e.message]) return wall(e.message); $("oops").textContent = WORD[e.message] || WORD.server; lock(false); }
}
/* out in the middle: one question back, then the review of what was answered, or the round comes back */
function leave() {
  const box = $("leave"), k = S.r.log.length - 1, any = S.r.log.some((e) => e.a != null && !e.froze), shut = () => { box.hidden = true; $("end").hidden = false; }; if (S.busy) return;
  const stay = el("button", { type: "button", class: "btn ghost small", onclick: () => { shut(); $("ans").focus({ preventScroll: true }); } }, "Nahi, jaari rakhiye"), out = el("button", { type: "button", class: "btn small", id: "out", onclick: async () => {
    if (S.busy) return; lock(true); out.disabled = stay.disabled = true; $("oops").textContent = "";
    try {
      const x = await go("end", { round: S.r.id, turn: k }); clearInterval(clock); store.set("pr-ans", null); S.busy = false; S.r = x.round;
      if (S.r?.status === "review") return review(); if (x.left == null) return open_();
      Object.assign(S.me, { left: x.left, way: x.way, cast: x.cast }); left(); setup(x.back ? "Interview khatam. Aapne jawab nahi diya tha, isliye ye round wapas mil gaya." : "Interview khatam.", true); scrollTo(0, 0);
    } catch (e) { shut(); lock(false); if (END[e.message]) return wall(e.message); $("oops").textContent = WORD[e.message] || WORD.server; }
  } }, "Haan, khatam kijiye");
  $("end").hidden = true; box.hidden = false; put("leave", el("p", {}, el("b", {}, "Interview yahin khatam karein? "), any ? `Aapke ${k} ${k > 1 ? "jawabon" : "jawab"} ka review banega. Ye round poora gina jayega.` : "Abhi koi jawab nahi diya, isliye ye round wapas mil jayega."), el("div", { class: "row" }, out, stay)); stay.focus({ preventScroll: true });
}
const care = (t) => { S.busy = false; clearInterval(clock); put("app", el("div", { class: "msg" }, el("h1", {}, "Abhi koi shark nahi hai"), el("p", {}, t), el("a", { class: "btn", href: "tel:14416" }, "14416 par call kijiye"))); tell(t); };

/* ---------- the review ---------- */
async function review() {
  S.busy = false;
  const spoke = [...new Set(S.r.log.map((e) => e.s))].map(nm).join(", ");
  put("app", el("div", { class: "msg" }, el("h1", { class: "dots" }, "Sharks faisla kar rahe hain"), el("p", {}, `${spoke} aapke jawab dobara padh rahe hain. ${S.r.n > 5 ? "10 jawab hain, isliye thoda zyada waqt lagega." : "Isme aadha minute lag sakta hai."}`)));
  try { const x = await go("review", { round: S.r.id }); meet(x.more); S.r = x.round; if (x.left != null) { Object.assign(S.me, { left: x.left, way: x.way, cast: x.cast }); left(); } if (x.past) S.me.past = x.past; S.me.group = x.group; showReview(); if (S.me.past.length > 1) go("report").catch(() => {}); }
  catch (e) { if (END[e.message]) return wall(e.message); put("app", el("div", { class: "msg" }, el("h1", {}, "Review abhi nahi bana"), el("p", {}, WORD[e.message] || WORD.server), el("button", { class: "btn", onclick: review }, "Dobara banaiye"))); }
}
const FIVE = ["Sach", "Number", "Seedha", "Chhota", "Shaant"];
const groups = (log) => log.filter((e) => e.a != null).map((e) => [e]);
const item = (x, it) => it ? el("article", { class: "item" },
      el("div", { class: "q", html: face(x[0].s) }, el("div", {}, el("h3", {}, x[0].q), el("p", {}, `${nm(x[0].s)}, ${PR.role[x[0].s]}`)), el("strong", {}, String(it.total), el("small", {}, "/10"))),
      el("div", { class: "mine" }, el("p", {}, el("b", {}, "Aapne kaha: "), x[0].a), null),
      el("div", { class: "cols" }, el("div", { class: "better" }, el("span", { class: "k" }, "Aise boliye"), el("p", {}, it.better)), el("div", {}, el("p", { class: "k" }, "Kya achha tha"), el("p", {}, it.good), it.missed.length ? [el("p", { class: "k" }, "Kya reh gaya"), el("ul", {}, it.missed.map((m) => el("li", {}, m)))] : null, el("p", { class: "k" }, "Shark kyun pooch raha tha"), el("p", {}, it.why))),
      el("ul", { class: "five" }, FIVE.map((f, j) => el("li", { "aria-label": `${f}, 2 mein se ${it.scores[j]}` }, f, el("i", { class: it.scores[j] > 0 ? "f" : "" }), el("i", { class: it.scores[j] > 1 ? "f" : "" }))))) : null;
/* the report over all rounds. On top the first page, when Claude has written it; below it every question, their exact words, and the better way. Never in it: marks, in or out, an email, the link. */
const setup0 = () => setup(), hide = (t) => t.replace(/[^\s@]+@[^\s@]+\.\w+/g, "[email]").replace(/(?:\+?\d[ -]?){10,13}/g, (x) => x.replace(/\D/g, "").length > 9 ? "[phone]" : x), said = (t) => `"${hide(t)}"`;
const holes = (t) => t.split(/(\[[^\]]*\])/).map((x) => x[0] === "[" ? el("mark", {}, x) : x);
const saveReport = (company) => { const t = document.title; document.title = (company.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 50) || "meri") + "-pitch-report-" + new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replaceAll(" ", "-"); document.querySelectorAll(".rep details").forEach((x) => { x.open = true; }); addEventListener("afterprint", () => { document.title = t; }, { once: true }); print(); };
async function report() {
  put("app", el("div", { class: "msg" }, el("h1", { class: "dots" }, "Aapki poori report ban rahi hai"), el("p", {}, "Saare rounds ke sawaal aur jawab ek jagah aa rahe hain.")));
  let x; try { x = await go("report"); for (let i = 0; x.busy && i < 20; i++) { await new Promise((r) => setTimeout(r, 3500)); x = await go("report"); } } catch (e) { return wall(e.message); }
  if (!x.rounds.length) return setup();
  const m = x.sum, last = x.rounds.at(-1), n = x.rounds.length, count = x.rounds.reduce((a, r) => a + r.review.items.length, 0), met = new Set(x.rounds.flatMap((r) => r.log.map((e) => e.s))).size, place = (at) => at[0] === "P" ? "Pitch mein" : `Round ${at[0]} mein`;
  const part = (h, ...c) => el("section", {}, el("h2", {}, h), c), bul = (a, f = (t) => holes(t)) => el("ul", {}, a.map((t) => el("li", {}, f(t))));
  put("app", el("article", { class: "rep" },
    el("header", {}, el("h1", {}, n === 1 ? "Aapki report" : n === 2 ? "Dono rounds ki report" : "Aapki poori report"), el("p", { class: "lead" }, `${last.company}. ${n} ${n > 1 ? "rounds" : "round"}, ${count} sawaal, ${met} sharks. ${day(last.at)}`), el("p", { class: "small" }, "AI sharks ke saath practice. Ye kisi investor ki raay nahi hai."), n === 1 ? el("p", {}, "Baaki paanch sharks se milna abhi baaki hai.") : null),
    m ? [m.best.quote ? el("figure", { class: "best" }, el("figcaption", {}, "Aapki sabse achhi line"), el("blockquote", {}, said(m.best.quote))) : el("p", {}, "Sawaal sakht the. Har ek ka behtar jawab neeche hai."),
      m.pitch ? part("Aapki pitch, 30 second mein", el("p", { class: "talk30" }, holes(m.pitch))) : null, el("div", { class: "pair" }, m.care.length ? part("Kya dhyan rakhein", bul(m.care)) : null, m.say.length ? part("Kya boliye", bul(m.say)) : null),
      m.dont.length ? part("Kya mat boliye", bul(m.dont, (d) => [el("span", {}, "Aapne kaha: ", said(d.quote)), el("b", {}, "Iski jagah: ", holes(d.instead))])) : null,
      m.clash.length || m.gaps.length ? part("Pitch se pehle ye saaf kar lijiye", m.clash.map((c) => el("p", {}, `${place(c.a.at)}: ${said(c.a.quote)}. ${place(c.b.at)}: ${said(c.b.quote)}. Dono alag hain. Jo sahi hai, har baar wahi boliye.`)), m.gaps.length ? bul(m.gaps) : null) : null]
      : el("div", { class: "pair" }, part("Aapki ek aadat", el("p", {}, hide(last.review.habit))), part("Sabse achha pal", el("p", {}, hide(last.review.best)))),
    el("section", { class: "allq" }, el("h2", {}, "Aapke saare sawaal aur jawab"), el("p", { class: "small" }, "Aapke shabd waise hi rakhe hain jaise aapne likhe the."),
      x.rounds.map((r, i) => [el("h3", {}, `Round ${i + 1}, ${r.review.items.length} sawaal`), groups(r.log).map(([e], k) => { const it = r.review.items[k]; return el("details", {}, el("summary", {}, el("b", {}, nm(e.s) + ": "), hide(e.q)), e.froze ? el("p", {}, "Yahan jawab nahi aaya.") : el("p", {}, el("b", {}, "Aapne kaha: "), said(e.a)), el("p", { class: "better" }, el("b", {}, "Aise boliye: "), holes(hide(it.better))), it.missed.length ? el("p", {}, el("b", {}, "Kya reh gaya: "), hide(it.missed.join(" "))) : null); })])),
    part("Agli baar ye teen sawaal", el("ol", {}, last.review.drill.map((d) => el("li", {}, d)))),
    el("p", { class: "small" }, `${PR.name}. Practice ke liye. Sharks AI hain aur banaye hue hain, kisi asli investor par nahi. Upar ki salah aur "Aise boliye" AI ne likhe hain, galti ho sakti hai. Investment ya legal salah nahi.`),
    el("div", { class: "noprint steps" }, el("div", { class: "row" }, el("button", { type: "button", class: "btn", id: "print", onclick: () => saveReport(last.company) }, "Report save kijiye"), S.closed ? null : el("button", { type: "button", class: "btn ghost", onclick: setup0 }, "Pehle page par jaiye")), el("p", { class: "small" }, `Print khulega, wahan Save as PDF chuniye. Kisi ko dikhane se pehle ek baar padh lijiye, isme aapke number hain. Yahan report ${dates("{gone}")} tak khulegi.`), join())));
  scrollTo(0, 0); tell("Aapki report taiyaar hai.");
}
function showReview() {
  const R = S.r.review, g = groups(S.r.log), avg = Math.round(R.items.reduce((a, x) => a + x.total, 0) / R.items.length * 10) / 10;
  put("app", el("section", { class: "rv" },
    el("div", { class: "top" }, el("strong", {}, String(avg), el("small", {}, "/10")), el("div", {}, el("h1", { style: "font-size:clamp(26px,3.4vw,38px)" }, "Aapka review"), el("p", { style: "margin-top:8px" }, R.feel))),
    el("div", { class: "vs" }, R.verdicts.map((v) => el("div", {}, el("b", {}, nm(v.s)), el("em", { class: v.v }, v.v === "in" ? "In" : "Out"), el("p", {}, v.line)))),
    g.map((x, i) => item(x, R.items[i])),
    el("div", { class: "last" }, el("div", {}, el("h3", {}, "Aapki ek aadat"), el("p", {}, R.habit)), el("div", {}, el("h3", {}, "Sabse achha pal"), el("p", {}, R.best)), el("div", {}, el("h3", {}, "Agle round se pehle ye teen"), el("ol", {}, R.drill.map((d) => el("li", {}, d))))),
    S.me.past.length === 1 && S.me.left ? (() => { const c = here(), id = c[S.r.id.charCodeAt(0) % c.length]; return el("div", { class: "talker hint", html: face(id) }, el("p", {}, el("b", {}, nm(id) + ": "), PR.partner[id], el("small", {}, "Agle round mein baaki paanch aayenge."))); })() : null,
    wayBox(), friend(),
    el("div", { class: "row" }, el("button", { class: "btn", id: "again", onclick: open_ }, S.me.left > 0 ? S.me.way.open ? "Agla round shuru kijiye" : "Doosra round, baaki paanch ke saath" : "Pehle page par jaiye"), el("button", { class: "btn ghost", id: "all", onclick: report }, S.me.past.length > 1 ? "Poori report, saare rounds" : "Report save kijiye"), el("button", { class: "btn ghost", onclick: (e) => navigator.clipboard.writeText(plain(avg)).then(() => { e.target.textContent = "Copy ho gaya"; }, () => { e.target.textContent = "Copy nahi hua"; }) }, "Review copy kijiye")),
    el("p", { class: "small quiet", id: "gs", hidden: S.me.way.offer }, `${PR.by} GoServe bhi bana rahe hain, ghar jaise khane ki service. `, el("a", { href: PR.goserveSite, target: "_blank", rel: "noopener", onclick: () => { api("togoserve").catch(() => {}); } }, "GoServe dekhiye"))));
  scrollTo(0, 0); tell(`Review taiyaar hai. ${avg} out of 10.`);
}
/* when everything is played: the group, if the owner has put a link in */
const join = () => S.me.group ? el("div", { class: "join" }, el("p", { lang: "en" }, PR.group[0]), el("a", { class: "btn", id: "wa", href: S.me.group, target: "_blank", rel: "noopener noreferrer" }, PR.group[1]), /chat\./.test(S.me.group) ? el("small", {}, "Marzi aapki hai. Group mein aapka number baaki log dekh sakte hain.") : null) : null;
/* something to send to a friend: no score, no idea and no pitch in it */
const friend = () => {
  const c = here(), box = el("div", { class: "row" }), names = c.map(nm), list = names.slice(0, -1).join(", ") + " aur " + names.at(-1);
  const pick = (id) => { const t = `Mere saamne ${list} baithe. Sabse mushkil ${nm(id)}. Aapke saamne kaun baitha? ${PR.site}/`; [...faces.children].forEach((x, i) => x.setAttribute("aria-pressed", String(c[i] === id))); put(box, el("p", {}, t), el("button", { type: "button", class: "btn ghost small", onclick: (e) => navigator.clipboard.writeText(t).then(() => { e.target.textContent = "Copy ho gaya"; }, () => { e.target.textContent = "Copy nahi hua"; }) }, "Copy kijiye")); };
  const faces = el("div", { class: "faces" }, c.map((id) => el("button", { type: "button", "aria-pressed": "false", html: face(id), onclick: () => pick(id) }, el("span", {}, nm(id)))));
  return el("section", { class: "friend" }, el("h3", {}, "Sabse mushkil kaun laga?"), faces, box);
};
/* after a review: how it was, and for those who want more, a small game that opens the long round: be the shark, ask GoServe five questions. */
const lastCall = () => Date.now() < new Date(PR.ends) - 18e5;
const wayBox = () => { const x = el("section", { class: "way" }); way(x); return x; };
function way(box) {
  const w = S.me.way, n = w.questions.length, more = w.offer && lastCall(), e = el("p", { class: "err", role: "alert" }), by = (t) => t.replaceAll("{by}", PR.by), h = (t) => el("h2", { tabindex: "-1" }, t);
  const next = (x) => { S.me.way = x.way; way(box); box.scrollIntoView({ block: "nearest" }); box.querySelector("h2")?.focus({ preventScroll: true }); $("gs")?.toggleAttribute("hidden", S.me.way.offer); };
  const send = async (body, then) => { if (S.busy) return; S.busy = true; const bs = [...box.querySelectorAll("button")]; bs.forEach((x) => { x.disabled = true; }); e.textContent = ""; try { const x = await go("step", body); S.busy = false; if (x.care) return care(x.care); (then || next)(x); } catch (x) { S.busy = false; bs.forEach((y) => { y.disabled = false; }); e.textContent = WORD[x.message] || WORD.server; } };
  const btn = (t, cls, f) => el("button", { type: "button", class: "btn " + cls, onclick: f }, t), chips = (name, a) => el("fieldset", { class: "seg" }, el("legend", { class: "hp" }, name), a.map(([v, t]) => el("label", {}, el("input", { type: "radio", name, value: v, onchange: () => pick(name, v) }), t))), got = (k) => box.querySelector(`[name=${k}]:checked`)?.value;
  let pick = () => {};
  if (!w.felt) {
    const ta = el("textarea", { id: "words", rows: 2, maxlength: 300 }), l = el("label", { for: "words" }), what = el("div", { class: "f" }, el("b", {}, "Kaunsi baat yaad reh gayi?"), chips("stuck", ["Ek sawaal", "Kisi shark ka taana", "Review ki salah", "Kuch aur"].map((x) => [x, x]))), rest = el("div", { class: "steps", hidden: true }, what, el("div", { class: "f" }, l, ta), e, el("div", { class: "row" }, btn("Bhejiye", "", () => send({ at: "felt", liked: got("liked"), stuck: got("stuck") || "", words: ta.value })), el("span", { class: "small" }, `${PR.by} padhenge. Aapse pooche bina kahin nahi dikhayenge.`)));
    pick = (k, v) => { if (k === "liked") { rest.hidden = false; what.hidden = v === "no"; l.textContent = v === "no" ? "Kya kam laga? Ek line kaafi hai." : "Is app mein alag kya laga? Ek line kaafi hai."; } };
    return put(box, h("Kaisa raha?"), chips("liked", [["yes", "Maza aaya"], ["ok", "Theek tha"], ["no", "Maza nahi aaya"]]), rest);
  }
  if (w.open) return S.me.left ? put(box, me(), h(w.played > 2 ? "Ek aur round aapka hai" : "Khul gaya. Teesra round."), el("p", {}, `${w.played > 2 ? "" : "Shark ban kar dekh liya, ab wapas hot seat par. "}Paanch sharks, das sawaal, koi sawaal dobara nahi. ${dates("Naya round {last} tak shuru ho sakta hai.")}`)) : put(box, me(), h("Aapke teeno round ho gaye"), el("p", {}, "Khelne ke liye shukriya. Mock interview yahin tak tha, aapki poori report yahin hai."), join());
  if (S.me.left) return put(box, h(w.liked === "no" ? "Seedha bolne ke liye shukriya." : "Shukriya."), el("p", {}, "Pitch sudhaariye, phir aaiye. Koi sawaal dobara nahi aayega."));
  if (!more) return put(box, h(w.offer ? "Naye round ab band ho gaye" : "Aapke round ho gaye"), el("p", {}, n ? `Aapke sawaal ${PR.by} tak pahunch gaye. Khelne ke liye shukriya.` : "Khelne ke liye shukriya."));
  if (w.wants === false) return put(box, h("Theek hai. Khelne ke liye shukriya."), e, el("div", { class: "row" }, el("button", { type: "button", class: "plain", onclick: () => send({ at: "wants", wants: true }) }, "Teesra round bhi hai")));
  if (w.wants !== true && w.liked === "no" && !S.way3) return put(box, h("Seedha bolne ke liye shukriya."), el("div", { class: "row" }, el("button", { type: "button", class: "plain", onclick: () => { S.way3 = 1; way(box); } }, "Teesra round bhi hai")));
  if (w.wants !== true) return put(box, h("Teesra round chahiye? Paanch sharks, das sawaal. Sab naye."), el("p", {}, "Pehle ek chhota khel, kuch minute ka: ab shark aap banenge. Dono round aapke ho chuke, ye alag se hai."), e, el("div", { class: "row" }, btn("Haan, chahiye", "", () => send({ at: "wants", wants: true })), btn("Nahi, itna theek hai", "ghost", () => send({ at: "wants", wants: false }))));
  const trail = (k) => el("ol", { class: "trail" }, ["Bataiye kaisa raha", "Shark baniye", "GoServe ki ek chhoti si baat"].map((t, i) => el("li", { class: i < k ? "d" : i === k ? "n" : "", "aria-current": i === k ? "step" : null }, t)));
  const seats = (k) => el("div", { class: "chairs", role: "img", "aria-label": `${k} sawaal ho gaye, ${5 - k} baaki` }, PR.dares.map((d, i) => el("i", { class: i < k ? "f" : "", html: i < k ? face(d[0]) : "" })));
  if (n < 5) return ask(box, n, { trail, seats, send, next, e, h, btn, by });
  if (!w.shared) { const c = el("input", { type: "checkbox", id: "share" }); return put(box, trail(1), seats(5), h("Paanchon sawaal ho gaye"), el("label", { class: "tick" }, c, el("span", {}, "Mera sawaal koi shark kisi aur se bhi pooch sakta hai, mere naam ke bina. ", el("small", {}, "Khaali chhodenge, tab bhi round khulega."))), e, el("div", { class: "row" }, btn("Aage badhiye", "", () => send({ at: "share", share: c.checked })))); }
  /* the last step: two boxes, both may stay empty. Whoever said yes in the form sees a line, never a ticked box. */
  const tick = (id, t) => el("label", { class: "tick" }, el("input", { type: "checkbox", id }), el("span", {}, t)), town = el("input", { type: "text", id: "town", maxlength: 60, "aria-label": "Sheher ka naam", placeholder: "Sheher ka naam", hidden: true }), where = el("div", { class: "f", hidden: true }, chips("city", [["Patna", "Patna"], ["", "Doosra sheher"]]), town); let undo = false;
  pick = (k, v) => { if (k === "city") { town.hidden = !!v; if (!v) town.focus(); } }; const g = tick("gs-yes", "GoServe mere sheher mein shuru ho, to mujhe ek email bhej dijiye."); g.querySelector("input").onchange = (x) => { where.hidden = !x.target.checked; };
  const said = el("p", {}, "Aage ke email ke liye aapne form mein haan kaha tha. ", el("button", { type: "button", class: "plain", onclick: () => { undo = true; said.textContent = "Theek hai, aage koi email nahi aayega."; } }, "Badalna ho, to yahan dabaiye"));
  return put(box, trail(2), me(), h("Aakhri kadam"), el("p", {}, "Tick aapki marzi hai. Dono khaali chhod dein, tab bhi round khulega."), g, where, w.later ? said : tick("on-yes", `${PR.by} aage kabhi aisa kuch aur banayein, to mujhe ek email bhej sakte hain.`), el("p", { class: "small" }, "GoServe ki taiyari abhi sirf Patna mein hai. Aage kuch aur banega ya nahi, ye abhi tay nahi hai."), e,
    el("div", { class: "row" }, btn("Round kholiye", "", () => { const c = box.querySelector("[name=city]:checked"); send({ at: "open", goserve: box.querySelector("#gs-yes").checked, later: w.later ? (undo ? false : null) : box.querySelector("#on-yes").checked, city: c ? c.value || town.value : "" }, (x) => { S.me.left = x.left; S.me.cast = x.cast; S.me.way = x.way; left(); setup(); }); })));
}
/* the hot seat, other way round: one question on each screen, a shark dares, and answers with one line */
function ask(box, i, { trail, seats, send, next, e, h, btn, by }) {
  const [id, dare, starts, react] = PR.dares[i], ta = el("textarea", { id: "myq", rows: 2, maxlength: 200, "aria-label": "Apna sawaal likhiye", placeholder: "Apna sawaal likhiye" }), told = { short: false }; ta.value = store.get("pr-q") || ""; ta.oninput = () => { store.set("pr-q", ta.value); e.textContent = ""; };
  const fire = () => { const q = ta.value.trim(); if (!q) return ta.focus(); if (q.length < 10 && !told.short && !/\?$/.test(q)) { told.short = true; e.textContent = "Itne mein to shark bhi nahi samjhega. Thoda aur likhenge?"; return ta.focus(); } send({ at: "ask", i, q }, async (x) => { store.set("pr-q", null); put(box, seats(i + 1), el("div", { class: "talker", html: face(id) }, el("p", {}, el("b", {}, nm(id) + ": "), by(react)))); tell(`${nm(id)}: ${by(react)}`); await sleep(1900); next(x); }); };
  put(box, i ? null : trail(1), seats(i), h(i ? `Sawaal ${i + 1}, paanch mein se` : "Ab kursi aapki hai"), i ? null : [el("p", {}, `Ab tak jawab aapke the, ab sawaal aapke hain. Hot seat par ${PR.by} hain, aur aap shark number ${TEN + 1}.`)], el("blockquote", {}, by(PR.ours)), i ? null : el("p", { class: "small" }, `Sakht poochiye, hum bura nahi maanenge. ${PR.by} har sawaal khud padhenge, apni pitch ki taiyari ke liye. Jawab yahan nahi aayenge.`),
    el("div", { class: "talker", html: face(id) }, el("p", {}, el("b", {}, nm(id) + ": "), by(dare))), el("div", { class: "row" }, starts.map((t) => el("button", { type: "button", class: "btn ghost small", onclick: () => { ta.value = by(t) + " "; ta.oninput(); ta.focus(); } }, by(t) + "..."))), ta, e,
    el("div", { class: "row" }, btn(i === 4 ? "Aakhri sawaal poochiye" : "Poochiye", "", fire)), el("p", { class: "small" }, i ? "Chhota sawaal bhi chalega. \"Kyun?\" bhi ek sawaal hai." : "Atak gaye? Wahi sawaal poochiye jo aaj aapko sabse zyada chubha."));
}
/* whoever asked five questions gets a card of their own */
const me = () => S.me.way.questions.length === 5 ? el("div", { class: "mecard" }, el("i", { "aria-hidden": "true" }, S.me.name.trim()[0].toUpperCase()), el("b", {}, "Shark " + S.me.name.split(" ")[0]), el("span", {}, `Shark number ${TEN + 1}`)) : null;
const plain = (avg) => { const R = S.r.review; return `${PR.name}, ${S.r.company}: ${avg}/10\n${R.feel}\n\n` + groups(S.r.log).map((x, i) => x.map((e) => `${nm(e.s)}: ${e.q}\nMera jawab: ${e.a}`).join("\n") + `\nAise boliye: ${R.items[i]?.better}\n${R.items[i]?.missed.length ? "Reh gaya: " + R.items[i].missed.join("; ") + "\n" : ""}Score: ${R.items[i]?.total}/10`).join("\n\n") + `\n\nAadat: ${R.habit}\nPractice: ${R.drill.join("; ")}`; };
open_();
}
