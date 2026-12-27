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
const WORD = { crowd: "The server is busy right now. Press the button again in ten minutes; your round is saved.", net: "The internet stopped. What you wrote is still here; press the button again.", server: "Something went wrong on our side. Press the button again.", busy: "Your last answer is still being sent. Press the button again in a few seconds.", review_failed: "The review stopped in the middle. Press the button again.", pitch: "The pitch must be between 120 characters and 300 words.", company: "Write the name of what you are building.", answer: "Write an answer up to 700 characters.", used_up: "Your rounds are over.", ai_off: "The sharks cannot answer right now. The problem is on our side, not yours. This round was not counted, and what you wrote is saved.", liked: "Choose one first.", question: "Write a question.", question_again: "This question has already been asked. Something new?", city: "Write the city name.", too_many_here: "Tried too many times. Come back in an hour." };
const END = { paused: ["The room is closed right now", "Look again in a little while. Your link will keep working."], ended: ["The Pitch Room gift is over", "New rounds are closed. Thank you for playing."], money: ["All rounds are done", "The AI budget for this gift is fully used. Thank you for playing."], today: ["Today's rounds are done", "Today's AI budget is used up. A new budget comes at midnight, but this gift closes at {endEn}."], late: ["No new round will start now", "Rounds close at {endEn}, so a new round could start only until {lastEn}. Thank you for playing."], no_access: ["Nothing was found at this link", "Maybe the link was copied incompletely. If you lost your link, write to " + PR.by + " on LinkedIn. If you did not fill the form, ask for access first."], devices: ["This link has been opened on too many devices", "Open it on your first phone or computer, or ask " + PR.by + " for a new link."] };
const wall = (k) => { const [h, p] = END[k] || ["The room did not open", WORD[k] || WORD.server]; put("app", el("div", { class: "msg" }, el("h1", {}, h), el("p", {}, dates(p)), k === "no_access" ? el("a", { class: "btn", href: "/pitch-room/#form" }, "Ask for access") : ["net", "server"].includes(k) ? el("button", { class: "btn", onclick: open_ }, "Open again") : null)); };
const tell = (t) => { $("said").textContent = t; };
const left = () => { $("left").textContent = S.me ? `${S.me.left} ${S.me.left === 1 ? "round left" : "rounds left"}` : ""; };

/* the link from the end of the form. It looks again by itself once a minute, and turns into the room after a yes. */
let again;
async function status() {
  clearTimeout(again); let x; try { x = await api("status", { t: WAIT }); } catch (e) { if (e.message === "no_access") { store.set("pr-status", null); WAIT = null; } return wall(e.message); }
  if (x.state === "open") { KEY = x.key; store.set("pr-key", KEY); return open_(); }
  const f = (t) => dates(t).replaceAll("{by}", PR.by), [h, p] = PR.wait[x.state], url = `${PR.site}/room/#s=${WAIT}`;
  put("app", el("div", { class: "msg" }, el("h1", {}, f(h)), el("p", {}, f(p)),
    x.state === "wait" ? el("div", { class: "row" }, el("button", { type: "button", class: "btn", onclick: status }, "Look again"), el("button", { type: "button", class: "btn ghost", onclick: (e) => navigator.clipboard.writeText(url).then(() => { e.target.textContent = "Link copied"; }, () => { e.target.textContent = url; }) }, "Copy this page's link")) : null));
  if (x.state === "wait") again = setTimeout(() => { document.hidden ? document.addEventListener("visibilitychange", status, { once: true }) : status(); }, 60000);
}
async function open_() {
  if (!KEY) return WAIT ? status() : wall("no_access");
  try {
    const x = await go("enter"); meet(x.more); setDates(null, x.closesAt); Object.assign(S, { me: x.me, file: x.file, limit: x.limit, closed: x.closed, r: x.round }); left(); wipe();
    if (S.r?.status === "asking") return stage(false);
    if (S.r?.status === "review") return review();
    if (x.closed && finished() && S.me.past.length) return setup();   // the room has closed: a finished user still gets the thank you
    x.closed && S.r?.status !== "done" ? (S.me.past.length ? report() : wall(x.closed)) : x.closed ? report() : setup();
  } catch (e) { if (e.message === "no_access") { store.set("pr-key", null); KEY = null; if (WAIT) return status(); } wall(e.message); }
}
const wipe = () => { $("wipe").hidden = false; put("wipe", el("button", { type: "button", onclick: () => put("wipe", "Your details, pitch, answers and review will be removed from the database, the Drive folder will go to the bin, and this link will stop working. ", el("button", { type: "button", onclick: async () => { try { await go("forget"); ["pr-key", "pr-status", "pr-draft", "pr-q", "pr-ans"].forEach((k) => store.set(k, null)); KEY = WAIT = null; S.me = null; left(); $("wipe").hidden = true; put("app", el("div", { class: "msg" }, el("h1", {}, "Your data is removed"), el("p", {}, "Thank you for practising."))); } catch (e) { put("wipe", WORD[e.message] || WORD.server); } } }, "Yes, delete everything"), " ", el("button", { type: "button", onclick: wipe }, "Keep my data")) }, "Delete my data")); };

/* what the sharks already know, from the file that came with the form */
function brief() {
  const n = S.file?.notes; if (!n) return null; const bul = (h, a) => a?.length ? [h ? el("h3", {}, h) : null, el("ul", {}, a.map((x) => el("li", {}, x)))] : null;
  return el("section", { class: "file" }, el("details", {}, el("summary", {}, "Key points from the sharks' notes"), bul("", n.core), bul("These two points do not match", n.clash), bul("Not found in the file", n.gap), el("p", { class: "small" }, "Is a note wrong? Write the correct point in your pitch; the sharks will follow your pitch.")));
}

/* ---------- before the round ---------- */
function setup(msg, fine) {
  const d = (() => { try { return JSON.parse(store.get("pr-draft")) || {}; } catch { return {}; } })(), L = S.limit, words = (t) => t.trim() ? t.trim().split(/\s+/).length : 0;
  const co = el("input", { type: "text", id: "co", maxlength: 80, value: d.co || S.me.company || "" }), ta = el("textarea", { id: "pitch", maxlength: L.pitchMax, placeholder: "What I am building:\nWho my customer is:\nWhat I have done so far:\nWhat I need:" }); ta.value = d.pitch || S.r?.pitch || "";
  const n = el("span"), e = el("p", { class: "err", role: "alert" }), b = el("button", { class: "btn", type: "submit" }, "Go in front of the sharks");
  const keep = () => { const w = words(ta.value); n.textContent = `${w} / ${L.pitchWords} words`; n.className = w > L.pitchWords ? "over" : ""; store.set("pr-draft", JSON.stringify({ co: co.value, pitch: ta.value })); };
  ta.oninput = co.oninput = () => { keep(); e.textContent = ""; };
  const form = el("form", { novalidate: true, onsubmit: async (ev) => {
    ev.preventDefault(); if (S.busy) return; const p = ta.value.trim();
    if (co.value.trim().length < 2) { e.textContent = WORD.company; return co.focus(); }
    if (p.length < L.pitchMin) { e.textContent = "Write a little more pitch. What you make or want to make, who it is for, and what you have done so far."; return ta.focus(); }
    if (words(p) > L.pitchWords) { e.textContent = `Your pitch is longer than ${L.pitchWords} words. Make your pitch shorter.`; return ta.focus(); }
    S.busy = true;
    try { const [x] = await Promise.all([go("start", { company: co.value, pitch: p }).then((y) => { if (y.care) throw Object.assign(new Error("care"), y); return y; }), cards(S.me.cast)]); S.busy = false; S.r = x.round; S.me.left = x.left; left(); await stage(true); }
    catch (x) { S.busy = false; x.care ? care(x.care) : END[x.message] ? wall(x.message) : setup(WORD[x.message] || WORD.server); }
  } },
    el("div", { class: "f" }, el("label", { for: "co" }, "1. Name of what you are building"), co),
    el("div", { class: "f" }, el("label", { for: "pitch" }, "2. Your pitch: 4 or 5 lines are enough. Answer these four questions:"),
      el("ul", { class: "ask4" }, [["What are you building?", "One line your grandmother understands."], ["Who is your customer?", "A real customer and their problem."], ["What have you done so far?", "Customers, money, or who you talked to."], ["What do you need?", "How much money, and for what."]].map(([a, c]) => el("li", {}, el("b", {}, a), " " + c))),
      ta, el("div", { class: "count" }, el("span", {}, "Simple words. English is fine."), n)), e, el("div", { class: "row" }, b),
    el("p", { class: "small" }, (S.me.way.open ? "Five sharks, ten questions. " : `${S.me.way.played ? "This time the other five sharks come. " : ""}Five sharks ask one question each, then you get a review. `) + "The sharks are AI. Some are rude, and some say wrong things on purpose: correct the shark."),
    el("p", { class: "small" }, `Only ${PR.by} and the AI read your pitch. Your idea will not be copied or stolen. Your pitch is deleted by ${dates("{gone}")}.`));
  const none = S.me.left < 1;
  const side_ = S.me.past.length || (S.r?.status === "done" && S.r.review);   // the side column only when there is something to put in it
  put("app", el("section", { class: side_ ? "set" : "set one" }, el("h1", {}, none ? (finished() ? "Your rounds are done" : "Your rounds are over") : `${S.me.name.split(" ")[0]}, write your pitch`), none ? (finished() ? null : el("p", { class: "lead" }, S.me.way.offer && lastCall() ? "There is a third round too, with ten questions." : "Thank you for playing. The mock interview was up to here.")) : el("div", { class: "steps" }, fine ? el("p", { class: "note", role: "status" }, msg) : null, S.me.way.open ? me() : null, brief(), form), none ? wayBox() : null,
    side_ ? el("aside", {},
      S.me.past.length ? el("div", { class: "past" }, el("h3", {}, "Earlier rounds"), el("ul", {}, S.me.past.map((p) => el("li", {}, day(p.at) + `, ${p.n || (p.mode === "ten" ? 10 : 5)} questions`, el("b", {}, p.score + "/10"))))) : null,
      el("div", { class: "stack" }, S.r?.status === "done" && S.r.review ? [again_(S.r, () => setup(), none ? "" : "ghost"), el("button", { class: "btn ghost", type: "button", onclick: showReview }, "See the last review")] : null, S.me.past.length ? el("button", { class: "btn ghost", type: "button", id: "all", onclick: () => report() }, "Full report, all rounds") : null)) : null));
  keep(); if (msg && !none && !fine) { e.textContent = msg; e.scrollIntoView({ block: "center" }); }
}

/* ten cards face down are mixed, five are drawn, one for each side of a business, and turn over one by one. The other five stay face down. Runs while Claude reads the pitch, so nobody waits for it. */
const side = (id) => Object.values(PR.sides).find(([, two]) => two.includes(id))[0];
const FIN = '<svg viewBox="0 0 60 84" aria-hidden="true"><path d="M10 58C16 34 30 22 46 18c-5 13-4 27 4 40z" fill="#0fbeaf"/><path d="M6 64q8 -6 16 0t16 0 16 0" fill="none" stroke="#7fe3da" stroke-width="3" stroke-linecap="round"/></svg>';
async function cards(cast) {
  let skip = calm, wake; const nap = (ms) => skip ? null : Promise.race([sleep(ms), new Promise((r) => { wake = r; })]), n = TEN;
  const back = Array.from({ length: n }, () => el("div", { class: "bk", html: FIN })), deal = el("div", { class: "deal", "aria-hidden": "true" }, back);
  /* one story at a time: a card opens it in the reading panel, another card swaps it, the same card shuts it */
  const story = el("li", { class: "story", hidden: true }), paras = (t) => t.includes("\n") ? t : t.replace(/((?:[^.?!]+[.?!]+\s+){3})/g, "$1\n\n");
  const meetThem = (id, li) => {
    const shut = li.classList.contains("open");
    five.querySelectorAll(".open").forEach((x) => { x.classList.remove("open"); x.querySelector("button").setAttribute("aria-expanded", "false"); });
    story.hidden = shut; if (shut) return;
    li.classList.add("open"); li.querySelector("button").setAttribute("aria-expanded", "true");
    put(story, el("h2", {}, nm(id), el("em", {}, side(id))), el("p", {}, paras(PR.intro[id][1]))); li.after(story); story.scrollIntoView({ block: "nearest" });
  };
  const five = el("ul", { class: "drawn" }, cast.map((id) => el("li", {}, el("button", { type: "button", "aria-expanded": "false", html: face(id), onclick: (e) => meetThem(id, e.currentTarget.parentNode) }, el("span", { class: "txt" }, el("em", {}, side(id)), el("b", {}, nm(id)), el("span", {}, PR.lines[id]), el("u", {}, nm(id) + "'s story"))))));
  const late = S.me.way.open, h = el("h1", {}, late ? "Five sharks, ten questions" : S.me.way.played ? "Tea is over. The other five sharks are here today." : "Ten sharks, five families"), p = el("p", { class: "lead" }), b = el("button", { type: "button", class: "btn ghost small", onclick: () => { skip = true; wake?.(); } }, "Show the sharks now"), row = el("div", { class: "row" }, b);
  put("app", el("section", { class: "draw" }, el("div", { class: "tops" }, h, row), deal, five, p));   // Start stands above the cards, so an open story never pushes it away $("app").scrollIntoView({ block: "start" });
  /* the deck: five in a row, two rows. A place is a column and a row; the cards change places, then five go up and out. */
  const W = Math.min(deal.clientWidth, 640), g = W < 420 ? 8 : 14, w = Math.min(92, (W - g * 4) / 5), H = w * 1.4, at = (c, i) => { c.style.transform = `translate(${(i % 5) * (w + g)}px,${Math.floor(i / 5) * (H + g)}px)`; };
  deal.style.cssText = `--w:${w}px;height:${2 * H + g}px`; const l = [...back]; l.forEach((c) => { c.style.transform = `translate(${2 * (w + g)}px,${H / 2}px)`; });
  await nap(80); deal.classList.add("go"); l.forEach(at); await nap(600);
  for (let k = 0; k < 3; k++) { l.push(l.shift()); [l[k], l[9 - k]] = [l[9 - k], l[k]]; [l[2], l[6]] = [l[6], l[2]]; l.forEach(at); await nap(400); }
  for (let k = 0; k < 5; k++) { l[[0, 2, 4, 6, 9][k]].classList.add("pick"); await nap(110); } await nap(250);
  /* the five turn up and the deck leaves, so the cards and the story have the screen */
  l.forEach((c) => c.classList.contains("pick") && c.classList.add("up")); await nap(300); deal.remove();
  if (!late && !S.me.way.played) h.textContent = "Today one shark has come from each family"; const li = [...five.children]; for (const x of li) { x.classList.add("on"); await nap(620); } li.forEach((x) => x.classList.add("on")); b.remove();
  tell(`Today's panel: ${cast.map((id) => `${nm(id)}, ${side(id)}`).join(". ")}`); put(p, late ? "Each shark twice. No question comes again." : S.me.way.played ? "You have now met all ten sharks." : "The other five sharks are outside drinking tea.");
  /* they start when the visitor is ready; by then Claude has mostly read the pitch */
  await new Promise((r) => { put(row, el("button", { type: "button", class: "btn", id: "begin", onclick: r }, "Start")); row.firstChild.focus({ preventScroll: true }); });
  put(row, el("p", { class: "dots" }, "The sharks are reading your pitch"));
}

/* ---------- the round ---------- */
const seat = (id) => $("s-" + id), here = () => S.r.cast || Object.keys(CAST), all = () => here().map(seat);
const quiet = () => { all().forEach((s) => { s.classList.remove("on", "up", "say", "talks"); s.querySelector(".pop")?.remove(); }); $("seats").classList.remove("dim"); };
/* a line has to be read: these waits do not use sleep(), so reduced motion does not cut them short */
const pop = async (id, t) => { const s = seat(id), b = el("div", { class: "pop" }, t), wait = (ms) => new Promise((r) => setTimeout(r, ms)); s.classList.add("talks", "say"); s.append(b); await wait(3000 + t.length * 60); await wait(1500); if (b.isConnected) { b.remove(); s.classList.remove("talks", "say"); } };   // only its own bubble: the next one may already be up
let clock;
const pips = () => { const r = S.r, i = r.log.length; return [...Array.from({ length: r.n }, (_, j) => el("i", { class: j < i - 1 ? "d" : j === i - 1 ? "n" : "" })), el("span", {}, `Question ${i} / ${r.n}`), el("span", { id: "tm" }, "")]; };
function build() {
  const ta = el("textarea", { id: "ans", maxlength: S.limit.answer, "aria-label": "Your answer", placeholder: "Write your answer the way you would say it." });
  put("app", el("section", { class: "stage" }, el("p", { class: "scene" }, S.r.scene), el("div", { class: "seats five", id: "seats" }, here().map((id, i) => el("div", { class: "seat", id: "s-" + id, style: `--d:${-i * 1.37}s`, html: CAST[id].svg }, el("div", { class: "plate" }, nm(id))))),
    el("div", { class: "ask" }, el("div", { class: "tops" }, el("div", { class: "pips", id: "pips" }), el("button", { type: "button", class: "btn ghost small", id: "end", onclick: leave }, "End the interview")), el("div", { class: "leave", id: "leave", role: "group", "aria-label": "End the interview", hidden: true }), el("div", { class: "who", id: "who" }), el("p", { class: "line", id: "line" }), ta, el("p", { class: "err", id: "oops", role: "alert" }),
      el("div", { class: "row" }, el("button", { class: "btn", id: "ok", onclick: () => answer(false) }, "Send answer"), el("button", { class: "btn ghost", id: "blank", onclick: () => answer(true) }, "My mind went blank")))));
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
  const now = S.r.log.length - 1; if (froze && S.calm !== S.r.id + now) { S.calm = S.r.id + now; const id = S.r.log[now].s; $("blank").textContent = "Still blank, move on"; tell(`${nm(id)}: ${PR.blank[id]}`); await pop(id, PR.blank[id]); return $("ans")?.focus({ preventScroll: true }); }
  const text = $("ans").value.trim(); if (!froze && !text) return; lock(true); $("oops").textContent = "";
  const r = S.r, turn = r.log.length - 1, prev = r.log[turn], b = $(froze ? "blank" : "ok"), label = b.textContent; b.replaceChildren(el("span", { class: "dots" }, "The sharks are thinking")); clearInterval(clock);
  try {
    const x = await go("answer", { round: r.id, turn, text, froze, seconds: (Date.now() - S.t0) / 1000 }); store.set("pr-ans", null); if (x.care) return care(x.care);
    S.r = x.round; $("ans").value = ""; b.textContent = label; $("blank").textContent = "My mind went blank"; $("line").textContent = "";
    if (S.r.status !== "asking") { quiet(); return review(); }
    const said = S.r.log[turn].react, nx = S.r.log.at(-1); quiet(); put("who"); if (said) { tell(`${nm(prev.s)}: ${said}`); await pop(prev.s, said); }
    seat(nx.s).classList.add("up"); await sleep(1000);
    put("pips", pips()); await spotlight(nx, true); lock(false); $("ans").focus({ preventScroll: true });
  } catch (e) { b.textContent = label; if (END[e.message]) return wall(e.message); $("oops").textContent = WORD[e.message] || WORD.server; lock(false); }
}
/* out in the middle: one question back, then the review of what was answered, or the round comes back */
function leave() {
  const box = $("leave"), k = S.r.log.length - 1, any = S.r.log.some((e) => e.a != null && !e.froze), shut = () => { box.hidden = true; $("end").hidden = false; }; if (S.busy) return;
  const stay = el("button", { type: "button", class: "btn ghost small", onclick: () => { shut(); $("ans").focus({ preventScroll: true }); } }, "No, keep going"), out = el("button", { type: "button", class: "btn small", id: "out", onclick: async () => {
    if (S.busy) return; lock(true); out.disabled = stay.disabled = true; $("oops").textContent = "";
    try {
      const x = await go("end", { round: S.r.id, turn: k }); clearInterval(clock); store.set("pr-ans", null); S.busy = false; S.r = x.round;
      if (S.r?.status === "review") return review(); if (x.left == null) return open_();
      Object.assign(S.me, { left: x.left, way: x.way, cast: x.cast }); left(); setup(x.back ? "The interview is over. You did not answer, so you still have this round." : "The interview is over.", true); scrollTo(0, 0);
    } catch (e) { shut(); lock(false); if (END[e.message]) return wall(e.message); $("oops").textContent = WORD[e.message] || WORD.server; }
  } }, "Yes, end the interview");
  $("end").hidden = true; box.hidden = false; put("leave", el("p", {}, el("b", {}, "End the interview here? "), any ? `Your ${k} ${k > 1 ? "answers" : "answer"} will get a review. This round will count as complete.` : "You have not answered yet, so you keep this round."), el("div", { class: "row" }, out, stay)); stay.focus({ preventScroll: true });
}
const care = (t) => { S.busy = false; clearInterval(clock); put("app", el("div", { class: "msg" }, el("h1", {}, "No shark is available right now"), el("p", {}, t), el("a", { class: "btn", href: "tel:14416" }, "Call 14416"))); tell(t); };

/* ---------- the review ---------- */
async function review() {
  S.busy = false;
  const spoke = [...new Set(S.r.log.map((e) => e.s))].map(nm).join(", ");
  put("app", el("div", { class: "msg" }, el("h1", { class: "dots" }, "The sharks are deciding"), el("p", {}, `${spoke} are reading your answers again. ${S.r.n > 5 ? "There are 10 answers, so it will take a little longer." : "This can take half a minute."}`)));
  try { const x = await go("review", { round: S.r.id }); meet(x.more); S.r = x.round; if (x.left != null) { Object.assign(S.me, { left: x.left, way: x.way, cast: x.cast }); left(); } if (x.past) S.me.past = x.past; S.me.group = x.group; showReview(); if (S.me.past.length > 1) go("report").catch(() => {}); }
  catch (e) { if (END[e.message]) return wall(e.message); put("app", el("div", { class: "msg" }, el("h1", {}, "The review is not ready yet"), el("p", {}, WORD[e.message] || WORD.server), el("button", { class: "btn", onclick: review }, "Make the review again"))); }
}
/* how an answer is marked. Rule 2 is the same table as FACTORS in the server's prompts.ts; rounds from before 28 December carry the old one, which only marked the way of speaking. */
const FACTORS = { 1: [["Truth", 2], ["Number came early", 2], ["Direct", 2], ["Short", 2], ["Calm", 2]], 2: [["Answered the question", 2, "Every part of the question, with the answer first"], ["Proof", 3, "Something that really happened, counted, and how you know"], ["Numbers", 2, "The exact number, for the right unit, that fits the rest"], ["Worry solved", 2, "The shark's worry is closed by something already done"], ["Delivery", 1, "Short, calm and respectful"]] };
const factors = (R) => FACTORS[R.rule === 2 ? 2 : 1], groups = (log) => log.filter((e) => e.a != null).map((e) => [e]), r1 = (n) => Math.round(n * 10) / 10, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const band = (n) => n < 3 ? "Not convincing yet" : n < 5 ? "Weak, needs work" : n < 6.5 ? "Promising, with gaps" : n < 8 ? "Strong" : "Very strong";
const item = (R, e, i, rep) => { const it = R.items[i], f_ = rep ? hide : (t) => t; return el("article", { class: "item" },
  el("div", { class: "q", html: face(e.s) }, el("div", {}, el("p", {}, `${nm(e.s)}, ${PR.role[e.s]}`), el("h3", {}, f_(e.q))), el("strong", {}, String(it.total), el("small", {}, "/10"))),
  el("p", { class: "mine" }, e.froze ? "You did not answer this question." : [el("b", {}, "You said: "), f_(e.a)]),
  el("div", { class: "cols" }, el("div", { class: "better" }, el("span", { class: "k" }, "Say your answer like this"), el("p", {}, holes(f_(it.better)))),
    el("div", { class: "learn" }, el("p", {}, el("b", {}, "What was good"), it.good), it.missed.length ? el("div", {}, el("b", {}, "What was missing"), el("ul", {}, it.missed.map((m) => el("li", {}, m)))) : null, el("p", {}, el("b", {}, "Why the shark asked"), it.why))),
  el("details", { class: "why", open: !!rep }, el("summary", {}, `Why ${it.total} out of 10`), el("table", {}, el("tbody", {}, factors(R).map(([f, most], k) => el("tr", {}, el("th", { scope: "row" }, f), el("td", { class: "n" }, `${it.scores[k]}/${most}`), el("td", {}, k && R.rule === 2 && !it.scores[0] ? "Not counted, because the question was not answered." : it.notes?.[k] || "")))), cut(R, i) ? el("tfoot", {}, el("tr", {}, el("th", { scope: "row" }, "Shark is out"), el("td", { class: "n" }, String(cut(R, i))), el("td", {}, `${nm(e.s)} is out, and a shark who is out gives 5 at most.`))) : null))); };
/* what the rule took off, when the shark is out: the marks and the total differ by it */
const cut = (R, i) => R.items[i].total - R.items[i].scores.reduce((a, b) => a + b, 0);
/* the whole score in one table: sharks across, points down, and the averages at the end add up to the final score */
const matrix = (R, g, shown) => { const F = factors(R), off = g.map((_, i) => cut(R, i)), sum = (a) => r1(mean(a)), low = R.rule === 2 ? F.map(([, most], k) => mean(R.items.map((x) => x.scores[k])) / most) : [], weak = low.indexOf(Math.min(...low));
  return el("div", { class: "marks", id: shown ? null : "marks", hidden: !shown, tabindex: "-1" }, el("h2", {}, "Score breakdown"),
    el("p", { class: "small" }, R.rule === 2 ? "Each shark gives marks out of 10 for the answer they heard. Your final score is the average. Nine marks are for your business, only one is for how you spoke. A shark who is out gives 5 at most." : "This round was marked with our older rule, which looked only at how you spoke. New rounds also mark proof, numbers and how well the shark's worry was answered."),
    el("div", { class: "scroll", tabindex: "0", role: "region", "aria-label": "Marks from each shark" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Marked on"), g.map(([e]) => el("th", { scope: "col", html: face(e.s) }, el("span", {}, nm(e.s)))), el("th", { scope: "col", class: "avg" }, "Average"))),
      el("tbody", {}, F.map(([f, most, what], k) => el("tr", { class: k === weak ? "weak" : "" }, el("th", { scope: "row" }, f, el("small", {}, `out of ${most}${what ? ". " + what : ""}`)), g.map((_, i) => el("td", {}, String(R.items[i].scores[k]))), el("td", { class: "avg" }, String(sum(R.items.map((x) => x.scores[k])))))),
        off.some(Boolean) ? el("tr", {}, el("th", { scope: "row" }, "Shark is out", el("small", {}, "5 marks at most")), off.map((n) => el("td", {}, n ? String(n) : "0")), el("td", { class: "avg" }, String(sum(off)))) : null),
      el("tfoot", {}, el("tr", {}, el("th", { scope: "row" }, "Marks out of 10"), g.map((_, i) => el("td", {}, String(R.items[i].total))), el("td", { class: "avg" }, String(sum(R.items.map((x) => x.total))))),
        el("tr", {}, el("th", { scope: "row" }, "Decision"), g.map(([e]) => { const v = R.verdicts.find((x) => x.s === e.s)?.v; return el("td", { class: v }, v === "in" ? "In" : v ? "Out" : ""); }), el("td", { class: "avg" }, `${R.verdicts.filter((v) => v.v === "in").length} in`))))),
    weak >= 0 && low[weak] < 0.75 ? el("p", {}, el("b", {}, "Work on this first: "), `${F[weak][0].toLowerCase()}. ${F[weak][2]}.`) : null); };
const scoreOf = (R) => r1(mean(R.items.map((x) => x.total)));
const tags = (R) => { const ins = R.verdicts.filter((v) => v.v === "in").length; return [el("span", { class: "tag in" }, `${ins} in`), el("span", { class: "tag out" }, `${R.verdicts.length - ins} out`)]; };
const hero = (num, note, title, ...rest) => el("div", { class: "top" }, el("div", { class: "big" }, el("strong", {}, String(num), el("small", {}, "/10")), el("p", {}, note)), el("div", { class: "sum" }, el("h1", {}, title), rest));
const decided = (R, g) => el("ul", { class: "vs" }, R.verdicts.map((v) => { const mine = g.flatMap(([e], i) => e.s === v.s ? [R.items[i].total] : []); return el("li", { html: face(v.s) }, el("div", {}, el("p", { class: "who_" }, el("b", {}, nm(v.s)), el("span", { class: "tag " + v.v }, v.v === "in" ? "In" : "Out"), mine.length ? el("span", { class: "m" }, `${r1(mean(mine))}/10`) : null), el("p", {}, v.line))); }));
const closing = (R, third) => el("section", { class: "last" }, el("div", {}, el("h3", {}, "One habit of yours"), el("p", {}, hide(R.habit))), el("div", {}, el("h3", {}, "Best moment"), el("p", {}, hide(R.best))), el("div", {}, el("h3", {}, third), el("ol", {}, R.drill.map((d) => el("li", {}, d)))));
/* the same questions once more: on this page only. No AI, no marks, nothing is sent or saved. */
function practise(r, back) {
  const g = answered_(r), to = (i) => {
    if (i >= g.length) return put("app", el("div", { class: "msg" }, el("h1", {}, "Practice done"), el("p", {}, `You went through all ${g.length} questions again. Say your answers out loud once more before you meet a real investor.`), el("div", { class: "row" }, el("button", { type: "button", class: "btn", onclick: () => { back(); } }, "Back"), el("button", { type: "button", class: "btn ghost", onclick: () => to(0) }, "Practise again")))), scrollTo(0, 0);
    const [e] = g[i], it = r.review.items[i], ta = el("textarea", { id: "prac", rows: 4, maxlength: 700, "aria-label": "Your new answer", placeholder: "Say your answer out loud, or write it here." }), out = el("div", { class: "steps", role: "status" });
    const show = () => { put(out, el("div", { class: "cols" }, el("div", { class: "better" }, el("span", { class: "k" }, "A better answer"), el("p", {}, holes(it.better))), el("div", { class: "learn" }, it.missed.length ? el("div", {}, el("b", {}, "Did your new answer have this?"), el("ul", {}, it.missed.map((m) => el("li", {}, m)))) : null, el("p", {}, el("b", {}, "Last time you said"), e.a))), el("div", { class: "row" }, el("button", { type: "button", class: "btn", onclick: () => to(i + 1) }, i + 1 < g.length ? "Next question" : "Finish practice"), el("button", { type: "button", class: "btn ghost", onclick: () => to(i) }, "Try this question again"))); go_.hidden = true; out.querySelector(".btn").focus({ preventScroll: true }); };
    const go_ = el("div", { class: "row" }, el("button", { type: "button", class: "btn", onclick: show }, "Compare with a better answer"));
    put("app", el("section", { class: "prac" }, el("div", { class: "tops" }, el("p", { class: "small" }, `Practice, question ${i + 1} of ${g.length}. Nothing here is saved or marked.`), el("button", { type: "button", class: "btn ghost small", onclick: () => { back(); } }, "Stop practice")), el("div", { class: "talker", html: face(e.s) }, el("div", {}, el("b", {}, nm(e.s)), el("h1", { tabindex: "-1" }, e.q))), ta, go_, out)); scrollTo(0, 0); $("app").querySelector("h1").focus({ preventScroll: true });
  }; to(0);
}
const answered_ = (r) => groups(r.log), again_ = (r, back, cls = "ghost") => el("button", { type: "button", class: "btn " + cls, onclick: () => practise(r, back) }, "Practise these questions again");
/* the report over all rounds. On top the first page, when Claude has written it; below it every question, their exact words, and the better way. Never in it: marks, in or out, an email, the link. */
const setup0 = () => setup(), hide = (t) => t.replace(/[^\s@]+@[^\s@]+\.\w+/g, "[email]").replace(/(?:\+?\d[ -]?){10,13}/g, (x) => x.replace(/\D/g, "").length > 9 ? "[phone]" : x), said = (t) => `"${hide(t)}"`;
const holes = (t) => t.split(/(\[[^\]]*\])/).map((x) => x[0] === "[" ? el("mark", {}, x) : x);
const saveReport = (company, label) => { const t = document.title; document.title = (company.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 50) || "my") + "-pitch-report-" + label + "-" + new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replaceAll(" ", "-"); document.querySelectorAll(".rep details").forEach((x) => { x.open = true; }); addEventListener("afterprint", () => { document.title = t; }, { once: true }); print(); };
async function report() {
  put("app", el("div", { class: "msg" }, el("h1", { class: "dots" }, "Your report is being made"), el("p", {}, "Your questions and answers are coming into one place.")));
  let x; try { x = await go("report"); for (let i = 0; x.busy && i < 20; i++) { await new Promise((r) => setTimeout(r, 3500)); x = await go("report"); } } catch (e) { return wall(e.message); }
  if (!x.rounds.length) return setup();
  paintReport(x, x.rounds.length > 1 ? "all" : 0);
}
/* the first page Claude wrote over the rounds, if it is there */
const firstPage = (m, place) => { if (!m) return null; const part = (h, ...c) => el("div", {}, el("h3", {}, h), c), bul = (a, f = (t) => holes(t)) => el("ul", {}, a.map((t) => el("li", {}, f(t))));
  return el("section", { class: "first" }, el("h2", {}, "What to carry into your next pitch"),
    m.best.quote ? el("figure", { class: "best" }, el("figcaption", {}, "Your best line"), el("blockquote", {}, said(m.best.quote))) : null,
    m.pitch ? part("Your pitch, in 30 seconds", el("p", { class: "talk30" }, holes(m.pitch))) : null,
    m.care.length || m.say.length ? el("div", { class: "pair" }, m.care.length ? part("What to keep in mind", bul(m.care)) : null, m.say.length ? part("What to say", bul(m.say)) : null) : null,
    m.dont.length ? part("What not to say", bul(m.dont, (d) => [el("span", {}, "You said: ", said(d.quote)), el("b", {}, "Instead: ", holes(d.instead))])) : null,
    m.clash.length || m.gaps.length ? part("Fix these points before your pitch", m.clash.map((c) => el("p", {}, `${place(c.a.at)}: ${said(c.a.quote)}. ${place(c.b.at)}: ${said(c.b.quote)}. These two statements do not match. Always say the correct one.`)), m.gaps.length ? bul(m.gaps) : null) : null); };
/* the rounds side by side: each point, and how far it moved from the first round to the last */
const compare = (rs) => { const same = rs.every((r) => r.review.rule === 2), first = rs[0].review, last = rs.at(-1).review, avg = (R, k) => r1(mean(R.items.map((x) => x.scores[k]))), diff = (a, b) => { const d = r1(b - a); return el("td", { class: "avg " + (d > 0 ? "up" : d < 0 ? "down" : "") }, d > 0 ? `+${d}` : String(d)); };
  return el("div", { class: "marks cmp" }, el("h2", {}, "Round by round"), el("p", { class: "small" }, same ? "Average mark on each point. A shark who is out gives 5 at most, so the points can add up to more than the score." : "One of these rounds used our older marking, so only the final scores stand side by side."),
    el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Marked on"), rs.map((_, i) => el("th", { scope: "col" }, `Round ${i + 1}`)), el("th", { scope: "col" }, "Change"))),
      same ? el("tbody", {}, factors(last).map(([f, most], k) => el("tr", {}, el("th", { scope: "row" }, f, el("small", {}, `out of ${most}`)), rs.map((r) => el("td", {}, String(avg(r.review, k)))), diff(avg(first, k), avg(last, k))))) : null,
      el("tfoot", {}, el("tr", {}, el("th", { scope: "row" }, "Score out of 10"), rs.map((r) => el("td", {}, String(scoreOf(r.review)))), same ? diff(scoreOf(first), scoreOf(last)) : el("td", {}, "")))))); };
const roundPage = (r, title, extra, later) => { const R = r.review, g = groups(r.log), n = scoreOf(R);
  return [hero(n, R.rule === 2 ? band(n) : "Older marking", title, el("p", {}, hide(R.feel)), el("div", { class: "row" }, tags(R)), el("p", { class: "small" }, `${r.company}. ${g.length} questions, ${day(r.at)}.${later ? " Meeting the other five sharks is still to come." : ""}`)),
    el("section", {}, el("h2", {}, "What the sharks decided"), decided(R, g)), matrix(R, g, true), extra, closing(R, "Practise these three questions next time"),
    el("section", { class: "items" }, el("h2", {}, "Question by question"), g.map(([e], i) => item(R, e, i, true)))]; };
/* view is a round number from 0, "all" for the combined summary, or "full" for the summary and every round in one file */
function paintReport(x, view) {
  const rs = x.rounds, n = rs.length, last = rs.at(-1), one = typeof view === "number", place = (at) => at[0] === "P" ? "In the pitch" : `In round ${at[0]}`;
  const together = () => { const s = scoreOf(last.review), d = r1(s - scoreOf(rs[0].review)), same = rs.every((r) => r.review.rule === 2), count = rs.reduce((a, r) => a + r.review.items.length, 0), met = new Set(rs.flatMap((r) => r.log.map((e) => e.s))).size;
    return [hero(s, `Latest round${same && d ? `, ${d > 0 ? "+" : ""}${d} since round 1` : ""}`, n === 2 ? "Both rounds: combined summary" : "Combined summary", el("p", {}, hide(last.review.feel)), el("p", { class: "small" }, `${last.company}. ${n} rounds, ${count} questions, ${met} sharks, ${day(last.at)}.`)),
      compare(rs), el("section", {}, el("h2", {}, "Every shark's decision"), rs.map((r, i) => [el("h3", {}, `Round ${i + 1}`), decided(r.review, groups(r.log))])),
      firstPage(x.sum, place) || rs.map((r, i) => el("section", {}, el("h2", {}, `Round ${i + 1}`), closing(r.review, "Practise next"))),
      x.sum ? el("section", { class: "drill" }, el("h2", {}, "Practise these three questions next time"), el("ol", {}, last.review.drill.map((q) => el("li", {}, q)))) : null]; };
  const title = one ? (n === 1 ? "Your report" : `Round ${view + 1} report`) : view === "full" ? "Full report" : "Combined summary";
  const tabs = n > 1 ? el("div", { class: "row noprint", role: "group", "aria-label": "Choose a report" }, [...rs.map((_, i) => [i, `Round ${i + 1}`]), ["all", n === 2 ? "Both rounds" : "All rounds"], ["full", "Everything in one PDF"]].map(([k, t]) => el("button", { type: "button", class: "btn small " + (k === view ? "teal" : "ghost"), "aria-pressed": String(k === view), onclick: () => paintReport(x, k) }, t))) : null;
  put("app", el("article", { class: "rv rep" }, tabs, el("p", { class: "rbrand" }, el("b", {}, PR.name), el("span", {}, "Practice with AI sharks. This is not any investor's opinion.")),
    one ? roundPage(rs[view], title, n === 1 ? firstPage(x.sum, place) : null, n === 1) : view === "all" ? together() : [together(), rs.map((r, i) => el("div", { class: "page" }, roundPage(r, `Round ${i + 1} report`)))],
    el("p", { class: "small" }, `The sharks are AI and invented, not any real investor. The advice and "Say your answer like this" are written by AI and can be wrong. Not investment or legal advice.`),
    el("p", { class: "rfoot" }, "Powered by ", el("a", { href: PR.goserveSite, target: "_blank", rel: "noopener" }, "GoServe"), ` · ${PR.site.replace("https://", "")}`),
    el("div", { class: "noprint steps" }, el("div", { class: "row" }, el("button", { type: "button", class: "btn", id: "print", onclick: () => saveReport(last.company, one ? "round-" + (view + 1) : view === "full" ? "full" : "combined") }, "Save this report as PDF"), one ? again_(rs[view], () => paintReport(x, view)) : null, S.closed && !finished() ? null : el("button", { type: "button", class: "btn ghost", onclick: setup0 }, "Go to the first page")), el("p", { class: "small" }, `Print will open; choose Save as PDF there. The report has your numbers and your scores, so read the report once before you share it. This report will stay open here until ${dates("{gone}")}.`), join())));
  scrollTo(0, 0); tell(title + " is ready.");
}
function showReview() {
  const R = S.r.review, g = groups(S.r.log), avg = r1(mean(R.items.map((x) => x.total))), ins = R.verdicts.filter((v) => v.v === "in").length, table = matrix(R, g);
  const open = el("button", { type: "button", class: "btn ghost small", id: "how", "aria-expanded": "false", "aria-controls": "marks", onclick: () => { table.hidden = !table.hidden; open.setAttribute("aria-expanded", String(!table.hidden)); open.textContent = table.hidden ? "See the score breakdown" : "Hide the score breakdown"; if (!table.hidden) table.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }); } }, "See the score breakdown");
  put("app", el("section", { class: "rv" },
    el("div", { class: "top" }, el("div", { class: "big" }, el("strong", {}, String(avg), el("small", {}, "/10")), el("p", {}, R.rule === 2 ? band(avg) : "Older marking")),
      el("div", { class: "sum" }, el("h1", {}, "Your review"), el("p", {}, R.feel), el("div", { class: "row" }, el("span", { class: "tag in" }, `${ins} in`), el("span", { class: "tag out" }, `${R.verdicts.length - ins} out`), open))),
    table,
    el("section", {}, el("h2", {}, "What the sharks decided"), decided(R, g)),
    el("section", { class: "items" }, el("h2", {}, "Question by question"), g.map(([e], i) => item(R, e, i))),
    closing(R, finished() ? "Three things to practise" : "Practise these three before your next round"),
    el("div", { class: "row acts" }, again_(S.r, showReview, S.me.left > 0 ? "ghost" : ""), S.me.left > 0 ? el("button", { class: "btn", id: "again", onclick: open_ }, S.me.way.open ? "Start the next round" : "Second round, with the other five") : null, el("button", { class: "btn ghost", id: "all", onclick: () => report() }, S.me.past.length > 1 ? "Full report, all rounds" : "Save the report"), el("button", { class: "btn ghost", onclick: (e) => navigator.clipboard.writeText(plain(avg)).then(() => { e.target.textContent = "Copied"; }, () => { e.target.textContent = "Could not copy"; }) }, "Copy the review")),
    S.me.past.length === 1 && S.me.left ? (() => { const c = here(), id = c[S.r.id.charCodeAt(0) % c.length]; return el("div", { class: "talker hint", html: face(id) }, el("p", {}, el("b", {}, nm(id) + ": "), PR.partner[id], el("small", {}, "The other five will come in the next round."))); })() : null,
    friend(), wayBox(),
    S.me.left > 0 ? null : el("div", { class: "row" }, el("button", { class: "btn ghost", id: "again", onclick: open_ }, finished() ? "Finish" : "Go to the first page")),
    el("p", { class: "small quiet", id: "gs", hidden: hideGs() }, `${PR.by} is also building GoServe, a home-style food service. `, el("a", { href: PR.goserveSite, target: "_blank", rel: "noopener", onclick: () => { api("togoserve").catch(() => {}); } }, "See GoServe"))));
  scrollTo(0, 0); tell(`The review is ready. ${avg} out of 10.`);
}
/* when everything is played: the group, if the owner has put a link in */
const join = () => { const url = S.me.group || (finished() ? PR.groupUrl : ""); return url ? el("div", { class: "join" }, el("p", { lang: "en" }, PR.group[0]), el("a", { class: "btn", id: "wa", href: url, target: "_blank", rel: "noopener noreferrer" }, PR.group[1]), /chat\./.test(url) ? el("small", {}, "Joining is your choice. Other people in the group can see your phone number.") : null) : null; };
/* Part One ends here: no rounds left and the third round was never unlocked */
const finished = () => !PR.round3 && !S.me.way.open && !S.me.left;
const hideGs = () => PR.round3 || S.me.way.open ? S.me.way.offer : finished();
const site = (url) => el("a", { href: url, target: "_blank", rel: "noopener" }, url.replace("https://", ""));
const thanks = () => [el("h2", { tabindex: "-1" }, "Thank you for participating"), el("p", {}, dates("Your reports stay here until {gone}.")), join(), el("p", { class: "small" }, `${PR.by} is also building GoServe, a home-style food service: `, site(PR.goserveSite), " or ", site(PR.goserveSiteIn))];
/* a post for LinkedIn: the shark who felt the hardest, then a text written from the round, each time from another side. The link is added here. If the server cannot write, the plain line stands in. */
const friend = () => {
  const c = here(), names = c.map(nm), list = names.slice(0, -1).join(", ") + " and " + names.at(-1), out = el("div", { class: "steps", role: "status" }); let hard = "", last = -1, busy = false;
  const ready = (text, note) => { const ta = el("textarea", { id: "post", rows: 12, "aria-label": "Your LinkedIn post" }); ta.value = `${text}\n\n${PR.site}/`;
    const share = el("button", { type: "button", class: "btn", onclick: () => { const t = ta.value; navigator.clipboard?.writeText(t).catch(() => {}); open(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(t)}`, "_blank", "noopener"); share.textContent = "Copied. Paste it in LinkedIn"; } }, "Copy and open LinkedIn");
    put(out, note ? el("p", { class: "small" }, note) : null, ta, el("div", { class: "row" }, share, el("button", { type: "button", class: "btn ghost", onclick: write }, "Write another post")), el("p", { class: "small" }, "AI wrote this post from your round. Read it and change anything before you share it. Your numbers are left out.")); };
  const write = async () => { if (busy) return; busy = true; put(out, el("p", { class: "dots" }, "Writing your post"));
    try { const x = await go("post", { hard, not: last }); last = x.angle; ready(x.post); }
    catch (e) { ready(`${list} asked me hard questions about my idea today. They are AI sharks, in a free practice room for founders.${hard ? ` The hardest was ${nm(hard)}.` : ""} Who would sit in front of you?`, e.message === "posts" ? "You have made many posts today, so here is a short one." : "The AI could not write a post right now, so here is a short one."); }
    busy = false; };
  const faces = el("div", { class: "faces" }, c.map((id) => el("button", { type: "button", "aria-pressed": "false", html: face(id), onclick: () => { hard = id; [...faces.children].forEach((x, i) => x.setAttribute("aria-pressed", String(c[i] === id))); } }, el("span", {}, nm(id)))));
  return el("section", { class: "friend" }, el("h2", {}, "Share your round on LinkedIn"), el("p", {}, "Who felt the hardest? Pick a shark, and get a post you can share."), faces, el("div", { class: "row" }, el("button", { type: "button", class: "btn", id: "write", onclick: (e) => { e.target.parentNode.hidden = true; write(); } }, "Write my post")), out);
};
/* after a review: how it was, and for those who want more, a small game that opens the long round: be the shark, ask GoServe five questions. */
const lastCall = () => Date.now() < new Date(PR.ends) - 18e5;
const wayBox = () => { const x = el("section", { class: "way" }); way(x); return x; };
function way(box) {
  const w = S.me.way, n = w.questions.length, more = w.offer && lastCall(), e = el("p", { class: "err", role: "alert" }), by = (t) => t.replaceAll("{by}", PR.by), h = (t) => el("h2", { tabindex: "-1" }, t);
  const next = (x) => { S.me.way = x.way; way(box); box.scrollIntoView({ block: "nearest" }); box.querySelector("h2")?.focus({ preventScroll: true }); $("gs")?.toggleAttribute("hidden", hideGs()); };
  const send = async (body, then) => { if (S.busy) return; S.busy = true; const bs = [...box.querySelectorAll("button")]; bs.forEach((x) => { x.disabled = true; }); e.textContent = ""; try { const x = await go("step", body); S.busy = false; if (x.care) return care(x.care); (then || next)(x); } catch (x) { S.busy = false; bs.forEach((y) => { y.disabled = false; }); e.textContent = WORD[x.message] || WORD.server; } };
  const btn = (t, cls, f) => el("button", { type: "button", class: "btn " + cls, onclick: f }, t), chips = (name, a) => el("fieldset", { class: "seg" }, el("legend", { class: "hp" }, name), a.map(([v, t]) => el("label", {}, el("input", { type: "radio", name, value: v, onchange: () => pick(name, v) }), t))), got = (k) => box.querySelector(`[name=${k}]:checked`)?.value;
  let pick = () => {};
  /* one open question, no choices. The server wants one of its three marks with the words, so "ok" goes along: read the words, not the mark */
  if (!w.felt) {
    const ta = el("textarea", { id: "words", rows: 4, maxlength: 300, "aria-labelledby": "l-words", placeholder: "Write in your own words" });
    ta.oninput = () => { e.textContent = ""; };
    const post = () => { if (!ta.value.trim()) { e.textContent = "Write a line first."; return ta.focus(); } send({ at: "felt", liked: "ok", stuck: "", words: ta.value.trim() }); };
    return put(box, finished() ? thanks() : null, el("h2", { id: "l-words", tabindex: "-1" }, "How was this round?"), el("p", {}, "What felt good, what felt weak? Would you use Pitch Room again?"), ta, e, el("div", { class: "row" }, btn("Send", "", post), el("span", { class: "small" }, `${PR.by} will read your answer. Your answer will not be shown anywhere without asking you.`)));
  }
  if (finished()) return put(box, thanks());
  if (w.open) return S.me.left ? put(box, me(), h(w.played > 2 ? "One more round is yours" : "It is open. The third round."), el("p", {}, `${w.played > 2 ? "" : "You have seen it as a shark; now back to the hot seat. "}Five sharks, ten questions, no question comes again. ${dates("A new round can start only until {lastEn}.")}`)) : put(box, me(), h("All three of your rounds are done"), el("p", {}, "Thank you for playing. The mock interview was up to here; your full report is here."), join());
  if (S.me.left) return put(box, h(w.liked === "no" ? "Thank you for saying it plainly." : "Thank you."), el("p", {}, "Improve your pitch, then come back. No question will come again."));
  if (!more) return put(box, h(w.offer ? "New rounds are closed now" : "Your rounds are done"), el("p", {}, n ? `Your questions reached ${PR.by}. Thank you for playing.` : "Thank you for playing."));
  if (w.wants === false) return put(box, h("Okay. Thank you for playing."), e, el("div", { class: "row" }, el("button", { type: "button", class: "plain", onclick: () => send({ at: "wants", wants: true }) }, "There is a third round too")));
  if (w.wants !== true && w.liked === "no" && !S.way3) return put(box, h("Thank you for saying it plainly."), el("div", { class: "row" }, el("button", { type: "button", class: "plain", onclick: () => { S.way3 = 1; way(box); } }, "There is a third round too")));
  if (w.wants !== true) return put(box, h("Want a third round? Five sharks, ten questions. All new."), el("p", {}, "First a small game, a few minutes long: now you become the shark. Both rounds are done; this is separate."), e, el("div", { class: "row" }, btn("Yes, please", "", () => send({ at: "wants", wants: true })), btn("No, this is enough", "ghost", () => send({ at: "wants", wants: false }))));
  const trail = (k) => el("ol", { class: "trail" }, ["Tell us how it felt", "Become the shark", "One small thing about GoServe"].map((t, i) => el("li", { class: i < k ? "d" : i === k ? "n" : "", "aria-current": i === k ? "step" : null }, t)));
  const seats = (k) => el("div", { class: "chairs", role: "img", "aria-label": `${k} questions done, ${5 - k} left` }, PR.dares.map((d, i) => el("i", { class: i < k ? "f" : "", html: i < k ? face(d[0]) : "" })));
  if (n < 5) return ask(box, n, { trail, seats, send, next, e, h, btn, by });
  if (!w.shared) { const c = el("input", { type: "checkbox", id: "share" }); return put(box, trail(1), seats(5), h("All five questions are done"), el("label", { class: "tick" }, c, el("span", {}, "Any shark can ask my question to someone else too, without my name. ", el("small", {}, "If you leave it empty, the round still opens."))), e, el("div", { class: "row" }, btn("Go ahead", "", () => send({ at: "share", share: c.checked })))); }
  /* the last step: two boxes, both may stay empty. Whoever said yes in the form sees a line, never a ticked box. */
  const tick = (id, t) => el("label", { class: "tick" }, el("input", { type: "checkbox", id }), el("span", {}, t)), town = el("input", { type: "text", id: "town", maxlength: 60, "aria-label": "City name", placeholder: "City name", hidden: true }), where = el("div", { class: "f", hidden: true }, chips("city", [["Patna", "Patna"], ["", "Another city"]]), town); let undo = false;
  pick = (k, v) => { if (k === "city") { town.hidden = !!v; if (!v) town.focus(); } }; const g = tick("gs-yes", "Email me when GoServe starts in my city."); g.querySelector("input").onchange = (x) => { where.hidden = !x.target.checked; };
  const said = el("p", {}, "You said yes in the form for emails later. ", el("button", { type: "button", class: "plain", onclick: () => { undo = true; said.textContent = "Okay, no email will come later."; } }, "To change it, press here"));
  return put(box, trail(2), me(), h("The last step"), el("p", {}, "The tick is your choice. Leave both empty and the round still opens."), g, where, w.later ? said : tick("on-yes", `${PR.by} can email me if he ever builds something else like this.`), el("p", { class: "small" }, "GoServe is being prepared in Patna only right now. It is not decided yet if anything else will be built later."), e,
    el("div", { class: "row" }, btn("Open the round", "", () => { const c = box.querySelector("[name=city]:checked"); send({ at: "open", goserve: box.querySelector("#gs-yes").checked, later: w.later ? (undo ? false : null) : box.querySelector("#on-yes").checked, city: c ? c.value || town.value : "" }, (x) => { S.me.left = x.left; S.me.cast = x.cast; S.me.way = x.way; left(); setup(); }); })));
}
/* the hot seat, other way round: one question on each screen, a shark dares, and answers with one line */
function ask(box, i, { trail, seats, send, next, e, h, btn, by }) {
  const [id, dare, starts, react] = PR.dares[i], ta = el("textarea", { id: "myq", rows: 2, maxlength: 200, "aria-label": "Write your question", placeholder: "Write your question" }), told = { short: false }; ta.value = store.get("pr-q") || ""; ta.oninput = () => { store.set("pr-q", ta.value); e.textContent = ""; };
  const fire = () => { const q = ta.value.trim(); if (!q) return ta.focus(); if (q.length < 10 && !told.short && !/\?$/.test(q)) { told.short = true; e.textContent = "That is so short even a shark will not understand. Write a little more?"; return ta.focus(); } send({ at: "ask", i, q }, async (x) => { store.set("pr-q", null); put(box, seats(i + 1), el("div", { class: "talker", html: face(id) }, el("p", {}, el("b", {}, nm(id) + ": "), by(react)))); tell(`${nm(id)}: ${by(react)}`); await sleep(1900); next(x); }); };
  put(box, i ? null : trail(1), seats(i), h(i ? `Question ${i + 1} of five` : "The chair is yours now"), i ? null : [el("p", {}, `So far the answers were yours; now the questions are yours. ${PR.by} is on the hot seat, and you are shark number ${TEN + 1}.`)], el("blockquote", {}, by(PR.ours)), i ? null : el("p", { class: "small" }, `Ask hard, we will not take it badly. ${PR.by} will read every question himself, to prepare his own pitch. Answers will not come here.`),
    el("div", { class: "talker", html: face(id) }, el("p", {}, el("b", {}, nm(id) + ": "), by(dare))), el("div", { class: "row" }, starts.map((t) => el("button", { type: "button", class: "btn ghost small", onclick: () => { ta.value = by(t) + " "; ta.oninput(); ta.focus(); } }, by(t) + "..."))), ta, e,
    el("div", { class: "row" }, btn(i === 4 ? "Ask the last question" : "Ask", "", fire)), el("p", { class: "small" }, i ? "A short question works too. \"Why?\" is also a question." : "Stuck? Ask that question that has bothered you most today."));
}
/* whoever asked five questions gets a card of their own */
const me = () => S.me.way.questions.length === 5 ? el("div", { class: "mecard" }, el("i", { "aria-hidden": "true" }, S.me.name.trim()[0].toUpperCase()), el("b", {}, "Shark " + S.me.name.split(" ")[0]), el("span", {}, `Shark number ${TEN + 1}`)) : null;
const plain = (avg) => { const R = S.r.review; return `${PR.name}, ${S.r.company}: ${avg}/10\n${R.feel}\n\n` + groups(S.r.log).map((x, i) => x.map((e) => `${nm(e.s)}: ${e.q}\nMy answer: ${e.a}`).join("\n") + `\nSay it like this: ${R.items[i]?.better}\n${R.items[i]?.missed.length ? "Missing: " + R.items[i].missed.join("; ") + "\n" : ""}Score: ${R.items[i]?.total}/10`).join("\n\n") + `\n\nHabit: ${R.habit}\nPractice: ${R.drill.join("; ")}`; };
open_();
}
