{
/* the personal key comes once in the link after #, then stays in this browser. It is never part of an address that a server sees. */
const inLink = /[#&]k=([0-9a-f]{64})/.exec(location.hash); if (inLink) { store.set("pr-key", inLink[1]); history.replaceState(null, "", location.pathname); }
let KEY = inLink?.[1] || store.get("pr-key"), DEV = store.get("pr-dev");
if (!DEV) { DEV = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); store.set("pr-dev", DEV); }
const go = (op, b) => api(op, b, { "x-pass": KEY || "", "x-device": DEV });
const S = { me: null, file: null, limit: null, closed: null, r: null, t0: 0, busy: false }, sleep = (ms) => new Promise((r) => setTimeout(r, calm ? 60 : ms)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const ROLE = { hisaab: "ek customer ka hisaab", tech: "technology", innov: "naya kya hai", comp: "competition", paisa: "paisa wapas kab", cust: "customer", rider: "roz ka kaam", dil: "founder aur deal" };
const face = (id) => CAST[id].svg.replace('viewBox="0 0 160 200"', 'viewBox="22 8 116 104"'), nm = (id) => CAST[id].first;
const WORD = { crowd: "Abhi bheed hai. Das minute baad dobara dabaiye, aapka round bacha hua hai.", net: "Internet ruk gaya. Aapka likha yahin hai, dobara dabaiye.", server: "Humari taraf se gadbad hui. Dobara dabaiye.", busy: "Pichla jawab abhi ja raha hai. Kuch second baad dabaiye.", review_failed: "Review beech mein ruk gaya. Dobara dabaiye.", pitch: "Pitch 120 akshar se 300 shabd ke beech honi chahiye.", company: "Startup ya idea ka naam likhiye.", answer: "Jawab 700 akshar tak likhiye.", used_up: "Aapke rounds khatam ho gaye.", ai_off: "Sharks abhi jawab nahi de pa rahe. Dikkat humari taraf ki hai, aapki nahi. Ye round ginti mein nahi juda, aur aapka likha bacha hua hai.", too_many_here: "Bahut baar try hua. Ek ghante baad aaiye." };
const END = { paused: ["Room abhi band hai", "Thodi der mein dobara dekhiye. Aapka link kaam karta rahega."], ended: ["Ye gift khatam ho gaya", "Rounds band ho chuke hain. Khelne ke liye shukriya."], money: ["Saare rounds ho gaye", "Is gift ka AI budget poora lag chuka hai. Khelne ke liye shukriya."], today: ["Aaj ke rounds ho gaye", "Aaj ka AI budget lag chuka hai. Naya budget raat 12 baje aata hai, par ye gift {end} band ho jaata hai."], late: ["Ab naya round shuru nahi hoga", "Rounds {end} band hote hain, isliye naya round {last} tak hi shuru hota tha. Khelne ke liye shukriya."], no_access: ["Is link se room nahi khula", "Email mein aaya poora link kholiye. Link nahi hai to pehle access maangiye."], devices: ["Ye link kaafi devices par khul chuka hai", "Apne pehle wale phone ya computer par kholiye, ya " + PR.by + " se naya link maangiye."] };
const wall = (k) => { const [h, p] = END[k] || ["Room nahi khula", WORD[k] || WORD.server]; put("app", el("div", { class: "msg" }, el("h1", {}, h), el("p", {}, dates(p)), k === "no_access" ? el("a", { class: "btn", href: "/pitch-room/#form" }, "Access maangiye") : ["net", "server"].includes(k) ? el("button", { class: "btn", onclick: open_ }, "Dobara kholiye") : null)); };
const tell = (t) => { $("said").textContent = t; };
const left = () => { $("left").textContent = S.me ? `${S.me.left} round baaki` : ""; };

async function open_() {
  if (!KEY) return wall("no_access");
  try {
    const x = await go("enter"); setDates(null, x.closesAt); Object.assign(S, { me: x.me, file: x.file, limit: x.limit, closed: x.closed, r: x.round }); left(); wipe();
    if (S.r?.status === "asking") return stage(false);
    if (S.r?.status === "review") return review();
    x.closed && S.r?.status !== "done" ? wall(x.closed) : setup();
  } catch (e) { if (e.message === "no_access") { store.set("pr-key", null); KEY = null; } wall(e.message); }
}
const wipe = () => { $("wipe").hidden = false; put("wipe", el("button", { type: "button", onclick: () => put("wipe", "Aapki details, pitch, jawab aur review database se hat jayenge, Drive ka folder bin mein jayega, aur ye link band ho jayega. ", el("button", { type: "button", onclick: async () => { try { await go("forget"); store.set("pr-key", null); store.set("pr-draft", null); KEY = null; S.me = null; left(); $("wipe").hidden = true; put("app", el("div", { class: "msg" }, el("h1", {}, "Aapka data hat gaya"), el("p", {}, "Practice karne ke liye shukriya."))); } catch (e) { put("wipe", WORD[e.message] || WORD.server); } } }, "Haan, sab mitaiye"), " ", el("button", { type: "button", onclick: wipe }, "Rehne dijiye")) }, "Mera data mitaiye")); };

/* what the sharks already know, from the file that came with the form */
function brief() {
  const n = S.file?.notes; if (!n) return null; const bul = (h, a) => a?.length ? [h ? el("h3", {}, h) : null, el("ul", {}, a.map((x) => el("li", {}, x)))] : null;
  return el("section", { class: "file" }, el("details", {}, el("summary", {}, "Sharks ke notes ki khaas baatein"), bul("", n.core), bul("Ye do baatein aapas mein nahi milti", n.clash), bul("Ye file mein nahi mila", n.gap), el("p", { class: "small" }, "Kuch galat hai? Pitch mein sahi baat likh dijiye, sharks usi se chalenge.")));
}

/* ---------- before the round ---------- */
function setup() {
  const d = (() => { try { return JSON.parse(store.get("pr-draft")) || {}; } catch { return {}; } })(), L = S.limit, words = (t) => t.trim() ? t.trim().split(/\s+/).length : 0;
  const co = el("input", { type: "text", id: "co", maxlength: 80, value: d.co || S.me.company || "" }), ta = el("textarea", { id: "pitch", maxlength: L.pitchMax, placeholder: "Jaise aap investor ke saamne bolenge." }); ta.value = d.pitch || S.r?.pitch || "";
  const n = el("span"), e = el("p", { class: "err", role: "alert" }), b = el("button", { class: "btn", type: "submit" }, "Sharks ke saamne jaiye");
  const keep = () => { const w = words(ta.value); n.textContent = `${w} / ${L.pitchWords} shabd`; n.className = w > L.pitchWords ? "over" : ""; store.set("pr-draft", JSON.stringify({ co: co.value, pitch: ta.value })); };
  ta.oninput = co.oninput = () => { keep(); e.textContent = ""; };
  const MODE = [["small", "3 sawaal", "Chhota round"], ["six", "6 sawaal", "Asli jaisa"], ["ten", "10 sawaal", "Sabse sakht"]];
  const form = el("form", { novalidate: true, onsubmit: async (ev) => {
    ev.preventDefault(); if (S.busy) return; const p = ta.value.trim();
    if (co.value.trim().length < 2) { e.textContent = WORD.company; return co.focus(); }
    if (p.length < L.pitchMin) { e.textContent = "Pitch thodi aur likhiye. Kya banate hain ya banana chahte hain, kiske liye, aur abhi tak kya kiya."; return ta.focus(); }
    if (words(p) > L.pitchWords) { e.textContent = `Pitch ${L.pitchWords} shabd se lambi hai. Investor bhi itna nahi sunta.`; return ta.focus(); }
    S.busy = true; b.disabled = true; b.replaceChildren(el("span", { class: "dots" }, "Sharks aapki pitch padh rahe hain"));
    try { const x = await go("start", { company: co.value, pitch: p, mode: form.querySelector("[name=mode]:checked").value }); if (x.care) return care(x.care); S.r = x.round; S.me.left = x.left; left(); S.busy = false; await stage(true); }
    catch (x) { if (END[x.message]) wall(x.message); else e.textContent = WORD[x.message] || WORD.server; }
    finally { S.busy = false; b.disabled = S.me.left < 1; b.textContent = "Sharks ke saamne jaiye"; }
  } },
    el("div", { class: "f" }, el("label", { for: "co" }, "Startup ya idea ka naam"), co),
    el("p", { class: "lead" }, `Aapki pitch sirf ${PR.by} aur AI padhte hain, kisi aur ko nahi dikhayi jaati. Neeche ke button se 1 January ki raat tak mita sakte hain.`),
    el("div", { class: "f" }, el("label", { for: "pitch" }, "Aapki pitch"), ta, el("div", { class: "count" }, el("span", {}, "Yahan paste kijiye ya likhiye."), n)),
    el("fieldset", { class: "seg" }, el("legend", { style: "margin-bottom:8px" }, "Kaisa round?"), MODE.map(([v, a, c], i) => el("label", {}, el("input", { type: "radio", name: "mode", value: v, checked: i === 0 }), el("span", {}, a, el("br"), el("small", { style: "font-weight:400" }, c))))),
    el("p", { class: "lead" }, "Sharks banaye hue hain, aur kuch jaan boojhkar rude hain. Kabhi jaan boojhkar galat baat bhi kahenge, use sahi kijiye."), e, el("div", { class: "row" }, b));
  const none = S.me.left < 1;
  put("app", el("section", { class: "set" }, el("h1", {}, none ? "Aapke rounds khatam ho gaye" : `${S.me.name.split(" ")[0]}, apni pitch daaliye`), none ? el("p", { class: "lead" }, "Har insaan ko 3 hi rounds milte hain, isliye ab naya round nahi khulega. Access wale mail ke jawab mein ek line likh dijiye: kaunsa sawaal sabse zyada chubha?") : el("div", { class: "steps" }, brief(), form),
    el("aside", {}, el("h3", {}, "Achhi pitch mein ye chaar baatein"), el("ul", { class: "tips" }, [["Kya", "Ek line, jo aapki dadi bhi samjhein."], ["Kiske liye", "Ek asli customer, aur uski dikkat."], ["Ab tak", "Kitne customer, kitna paisa. Sirf idea hai to: kis se baat ki, unhone kya kaha."], ["Kya chahiye", "Kitna paisa, kitna hissa, kis kaam ke liye."]].map(([a, c]) => el("li", {}, el("b", {}, a), c))),
      S.me.past.length ? el("div", { class: "past" }, el("h3", {}, "Pichle rounds"), el("ul", {}, S.me.past.map((p) => el("li", {}, day(p.at) + ", " + { small: 3, six: 6, ten: 10 }[p.mode] + " sawaal", el("b", {}, p.score + "/10"))))) : null,
      S.r?.status === "done" && S.r.review ? el("p", { style: "margin-top:18px" }, el("button", { class: "btn ghost small", type: "button", onclick: showReview }, "Pichla review dekhiye")) : null)));
  keep();
}

/* ---------- the round ---------- */
const seat = (id) => $("s-" + id), all = () => Object.keys(CAST).map(seat);
const quiet = () => { all().forEach((s) => { s.classList.remove("on", "up", "say", "talks"); s.querySelector(".pop")?.remove(); }); $("seats").classList.remove("dim"); };
const pop = async (id, t) => { const s = seat(id); s.classList.add("talks", "say"); s.append(el("div", { class: "pop" }, t)); await sleep(1500 + t.length * 22); s.querySelector(".pop")?.remove(); s.classList.remove("talks", "say"); };
let clock;
const pips = () => { const r = S.r, i = r.log.length; return [...Array.from({ length: r.n }, (_, j) => el("i", { class: j < i - 1 ? "d" : j === i - 1 ? "n" : "" })), el("span", {}, `Sawaal ${i} / ${r.n}`), el("span", { id: "tm" }, "")]; };
function build() {
  const ta = el("textarea", { id: "ans", maxlength: S.limit.answer, "aria-label": "Aapka jawab", placeholder: "Jaise bolenge, waise likhiye." });
  put("app", el("section", { class: "stage" }, el("p", { class: "scene" }, S.r.scene), el("div", { class: "seats", id: "seats" }, Object.keys(CAST).map((id, i) => el("div", { class: "seat", id: "s-" + id, style: `--d:${-i * 1.37}s`, html: CAST[id].svg }, el("div", { class: "plate" }, nm(id))))),
    el("div", { class: "ask" }, el("div", { class: "pips", id: "pips" }), el("div", { class: "who", id: "who" }), el("p", { class: "line", id: "line" }), ta, el("p", { class: "err", id: "oops", role: "alert" }),
      el("div", { class: "row" }, el("button", { class: "btn", id: "ok", onclick: () => answer(false) }, "Jawab dijiye"), el("button", { class: "btn ghost", id: "blank", onclick: () => answer(true) }, "Dimaag blank ho gaya")))));
  ta.oninput = () => { store.set("pr-ans", ta.value); $("ok").disabled = !ta.value.trim() || S.busy; };
}
const lock = (on) => { S.busy = on; $("ans").disabled = on; $("blank").disabled = on; $("ok").disabled = on || !$("ans").value.trim(); };
async function stage(fresh) {
  build(); lock(true); const e = S.r.log.at(-1); clearInterval(clock); put("pips", pips());
  if (fresh) { $("app").scrollIntoView({ block: "start" }); await sleep(500); seat(e.s).classList.add("up"); await sleep(1100); }
  await spotlight(e, fresh); if (!fresh) { $("ans").value = store.get("pr-ans") || ""; } lock(false); if (fresh) $("ans").focus({ preventScroll: true });
}
async function spotlight(e, slow) {
  quiet(); $("seats").classList.add("dim"); const s = seat(e.s); s.classList.add("on");
  put("who", el("b", {}, nm(e.s)), el("i", {}, ROLE[e.s] + (e.kind === "press" ? ", phir se" : "") + (e.note ? ". " + e.note : ""))); const L = $("line"); tell(`${nm(e.s)}: ${e.q}`);
  if (slow && !calm) { s.classList.add("say"); L.textContent = ""; for (const w of e.q.split(" ")) { L.textContent += (L.textContent ? " " : "") + w; await sleep(55); } s.classList.remove("say"); } else L.textContent = e.q;
  S.t0 = Date.now(); clearInterval(clock); clock = setInterval(() => { const t = $("tm"); if (!t) return clearInterval(clock); const x = Math.floor((Date.now() - S.t0) / 1000); t.textContent = `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; }, 1000);
}
async function answer(froze) {
  if (S.busy) return; const text = $("ans").value.trim(); if (!froze && !text) return; lock(true); $("oops").textContent = "";
  const r = S.r, turn = r.log.length - 1, prev = r.log[turn], b = $(froze ? "blank" : "ok"), label = b.textContent; b.replaceChildren(el("span", { class: "dots" }, "Sharks soch rahe hain")); clearInterval(clock);
  try {
    const x = await go("answer", { round: r.id, turn, text, froze, seconds: (Date.now() - S.t0) / 1000 }); store.set("pr-ans", null); if (x.care) return care(x.care);
    S.r = x.round; $("ans").value = ""; b.textContent = label; $("line").textContent = "";
    if (S.r.status !== "asking") { quiet(); return review(); }
    const said = S.r.log[turn].react, nx = S.r.log.at(-1); quiet(); put("who"); if (said) { tell(`${nm(prev.s)}: ${said}`); await pop(prev.s, said); }
    if (nx.s !== prev.s) { seat(nx.s).classList.add("up"); await sleep(1000); }
    put("pips", pips()); await spotlight(nx, true); lock(false); $("ans").focus({ preventScroll: true });
  } catch (e) { b.textContent = label; if (END[e.message]) return wall(e.message); $("oops").textContent = WORD[e.message] || WORD.server; lock(false); }
}
const care = (t) => { S.busy = false; clearInterval(clock); put("app", el("div", { class: "msg" }, el("h1", {}, "Abhi koi shark nahi hai"), el("p", {}, t), el("a", { class: "btn", href: "tel:14416" }, "14416 par call kijiye"))); tell(t); };

/* ---------- the review ---------- */
async function review() {
  const spoke = [...new Set(S.r.log.map((e) => e.s))].map(nm).join(", ");
  put("app", el("div", { class: "msg" }, el("h1", { class: "dots" }, "Sharks faisla kar rahe hain"), el("p", {}, `${spoke} aapke jawab dobara padh rahe hain. Isme aadha minute lag sakta hai.`)));
  try { const x = await go("review", { round: S.r.id }); S.r = x.round; if (x.left != null) { S.me.left = x.left; left(); } showReview(); }
  catch (e) { if (END[e.message]) return wall(e.message); put("app", el("div", { class: "msg" }, el("h1", {}, "Review abhi nahi bana"), el("p", {}, WORD[e.message] || WORD.server), el("button", { class: "btn", onclick: review }, "Dobara banaiye"))); }
}
const FIVE = ["Sach", "Number", "Seedha", "Chhota", "Shaant"];
const groups = (log) => { const g = []; for (const e of log) { if (e.a == null) continue; if (e.kind === "press" && g.length) g.at(-1).push(e); else g.push([e]); } return g; };
function showReview() {
  const R = S.r.review, g = groups(S.r.log), avg = Math.round(R.items.reduce((a, x) => a + x.total, 0) / R.items.length * 10) / 10;
  put("app", el("section", { class: "rv" },
    el("div", { class: "top" }, el("strong", {}, String(avg), el("small", {}, "/10")), el("div", {}, el("h1", { style: "font-size:clamp(26px,3.4vw,38px)" }, "Aapka review"), el("p", { style: "margin-top:8px" }, R.feel))),
    el("div", { class: "vs" }, R.verdicts.map((v) => el("div", {}, el("b", {}, nm(v.s)), el("em", { class: v.v }, v.v === "in" ? "In" : "Out"), el("p", {}, v.line)))),
    g.map((x, i) => { const it = R.items[i]; if (!it) return null; return el("article", { class: "item" },
      el("div", { class: "q", html: face(x[0].s) }, el("div", {}, el("h3", {}, x[0].q), el("p", {}, `${nm(x[0].s)}, ${ROLE[x[0].s]}`)), el("strong", {}, String(it.total), el("small", {}, "/10"))),
      el("div", { class: "mine" }, el("p", {}, el("b", {}, "Aapne kaha: "), x[0].a), x.slice(1).map((y) => [el("p", {}, el("b", {}, "Phir poocha: "), y.q), el("p", {}, el("b", {}, "Aapne kaha: "), y.a)])),
      el("div", { class: "cols" }, el("div", { class: "better" }, el("span", { class: "k" }, "Aise boliye"), el("p", {}, it.better)), el("div", {}, el("p", { class: "k" }, "Kya achha tha"), el("p", {}, it.good), it.missed.length ? [el("p", { class: "k" }, "Kya reh gaya"), el("ul", {}, it.missed.map((m) => el("li", {}, m)))] : null, el("p", { class: "k" }, "Shark kyun pooch raha tha"), el("p", {}, it.why))),
      el("ul", { class: "five" }, FIVE.map((f, j) => el("li", { "aria-label": `${f}, 2 mein se ${it.scores[j]}` }, f, el("i", { class: it.scores[j] > 0 ? "f" : "" }), el("i", { class: it.scores[j] > 1 ? "f" : "" }))))); }),
    el("div", { class: "last" }, el("div", {}, el("h3", {}, "Aapki ek aadat"), el("p", {}, R.habit)), el("div", {}, el("h3", {}, "Sabse achha pal"), el("p", {}, R.best)), el("div", {}, el("h3", {}, "Agle round se pehle ye teen"), el("ol", {}, R.drill.map((d) => el("li", {}, d))))),
    el("div", { class: "row" }, el("button", { class: "btn", onclick: open_ }, S.me.left > 0 ? "Pitch sudhaar kar phir se" : "Pehle page par jaiye"), el("button", { class: "btn ghost", onclick: (e) => navigator.clipboard.writeText(plain(avg)).then(() => { e.target.textContent = "Copy ho gaya"; }, () => { e.target.textContent = "Copy nahi hua"; }) }, "Review copy kijiye")),
    el("p", { class: "small quiet" }, `${PR.by} GoServe bhi bana rahe hain, ghar jaise khane ki service. `, el("a", { href: PR.goserveSite, target: "_blank", rel: "noopener", onclick: () => { api("togoserve").catch(() => {}); } }, "GoServe dekhiye"))));
  scrollTo(0, 0); tell(`Review taiyaar hai. ${avg} out of 10.`);
}
const plain = (avg) => { const R = S.r.review; return `${PR.name}, ${S.r.company}: ${avg}/10\n${R.feel}\n\n` + groups(S.r.log).map((x, i) => x.map((e) => `${nm(e.s)}: ${e.q}\nMera jawab: ${e.a}`).join("\n") + `\nAise boliye: ${R.items[i]?.better}\n${R.items[i]?.missed.length ? "Reh gaya: " + R.items[i].missed.join("; ") + "\n" : ""}Score: ${R.items[i]?.total}/10`).join("\n\n") + `\n\nAadat: ${R.habit}\nPractice: ${R.drill.join("; ")}`; };
open_();
}
