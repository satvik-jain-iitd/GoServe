{
/* the five of round 1. The other five stay shadows, all of the same shape, until a person gets to round 2 */
const seats = (more = []) => { const rest = [...more]; put("seats", ["", "hisaab", "", "tech", "cust", "", "comp", "", "dil", ""].map((x) => x || rest.shift() || "").map((id, i) => el("div", { class: id ? "seat" : "seat dark", style: `--d:${-i * 1.37}s`, html: id ? CAST[id].svg : DARK }, el("div", { class: "plate" }, id ? CAST[id].first : "?")))); };
seats();
const face = (id) => CAST[id].svg.replace('viewBox="0 0 160 200"', 'viewBox="22 8 116 104"');
const say = (id, text) => el("li", { html: face(id) }, el("div", {}, el("b", {}, CAST[id].first), el("p", {}, text)));
const you = (text) => el("li", { class: "you" }, el("p", {}, text));
/* one story at a time, as in the room: a card opens it in the reading panel, another card swaps it, the same card shuts it */
const story = el("li", { class: "story", hidden: true });
const paras = (t) => t.includes("\n") ? t : t.replace(/((?:[^.?!]+[.?!]+\s+){3})/g, "$1\n\n");
const meetThem = (id, li) => {
  const shut = li.classList.contains("open");
  [$("five"), $("shut")].flatMap((l) => [...l.querySelectorAll(".open")]).forEach((x) => { x.classList.remove("open"); x.querySelector("button").setAttribute("aria-expanded", "false"); });
  story.hidden = shut; if (shut) return;
  li.classList.add("open"); li.querySelector("button").setAttribute("aria-expanded", "true");
  put(story, el("h3", {}, CAST[id].first, el("em", {}, "Looks at: " + PR.role[id])), el("p", {}, paras(PR.intro[id][1]))); li.after(story); story.scrollIntoView({ block: "nearest" });
};
const card = (id) => el("li", {}, el("button", { type: "button", "aria-expanded": "false", onclick: (e) => meetThem(id, e.currentTarget.parentNode) }, el("span", { class: "face", html: CAST[id].svg }), el("span", { class: "who" }, el("b", {}, CAST[id].first), el("span", { class: "eye" }, "Looks at: " + PR.role[id]), el("span", { class: "quote" }, PR.intro[id][0]), el("u", {}, CAST[id].first + "'s story"))));
put("five", Object.keys(PR.intro).map(card));
put("shut", Array.from({ length: 5 }, () => el("li", {}, el("div", { class: "face", html: DARK }), el("p", {}, "Shark for round 2"))));
/* both rounds played in this browser: the other five come out of the shadows, each under the shark of the same family. Only the server holds them, and it gives them only for a personal key. */
const unlock = (m) => {
  const partner = Object.keys(PR.intro).map((id) => m.sides[Object.keys(PR.sides).find((k) => PR.sides[k][1].includes(id))]);
  meet(m); seats(partner);
  $("shut").classList.remove("shut"); $("shut").classList.add("met"); put("shut", partner.map(card));
  put("panel-note", "You have played both rounds, so all ten sharks are here. The second row came in round 2.");
};
const key = store.get("pr-key"), dev = store.get("pr-dev");
if (key && dev) api("enter", {}, { "x-pass": key, "x-device": dev }).then((x) => { if (x.me.past.length >= 2 && x.more) unlock(x.more); }).catch(() => {});   // on any trouble the shadows stay
put("talk",
  say("hisaab", "500 rupaye ki ek online class. Teacher aur payment ki fees ke baad haath mein kya bachta hai?"),
  you("Margin achha hai, aur volume badhne par aur badhega."),
  say("hisaab", "Maine rupaye pooche the, umeed nahi. Ek class. Kitna?"),
  you("110 rupaye bachte hain. Ads abhi isme nahi jude."),
  el("li", { class: "rev" }, el("strong", {}, "6/10"), el("div", {}, el("b", {}, "Review"), el("p", {}, "Number doosri baar mein aaya. Agli baar 110 rupaye se shuru kijiye, phir boliye ki ads jodna baaki hai."))));

const TRY = /^#try=([0-9a-f]{64})$/.exec(location.hash)?.[1]; if (TRY) history.replaceState(null, "", location.pathname);   // the owner's test link
/* a lost link: only a group takes messages (a channel does not), so only a group link replaces the line in the page */
if (/chat\.whatsapp\.com/.test(PR.groupUrl)) put("lost", "Already sent the form and lost your link? ", el("a", { href: PR.groupUrl, target: "_blank", rel: "noopener noreferrer" }, "Join our WhatsApp community"), " and leave a message.");
/* this browser has sent the form before: say so first, keep the form one press away */
const mine = store.get("pr-status") || store.get("pr-key");
if (mine && !TRY) {
  const col = $("col"), card = el("div", { class: "done back" }, el("h2", {}, "Welcome back"), el("p", {}, "This browser has already sent the form."),
    el("p", {}, el("a", { class: "btn", href: PR.site + "/room/" }, store.get("pr-key") ? "Open your room" : "See your status")),
    el("div", { class: "other" }, el("p", {}, el("button", { type: "button", class: "plain", onclick: () => { col.classList.remove("known"); card.remove(); } }, "Filling the form for someone else? Show the form")),
      el("p", { class: "small" }, "A second person's room will replace your room in this browser, so save your own room link first.")));
  col.prepend(card); col.classList.add("known");
}
api("site").then((s) => {
  $("load").hidden = true; $("f").hidden = false;
  must = !!s.fileMust; if (must) $("bizwhy").textContent = "Required. Make your business file with the template and upload the file. The sharks read your file before they ask you questions."; setDates(s.formClosesAt, s.closesAt); $("rounds").textContent = `${s.rounds} rounds`;
  if (s.video) {
    $("video").hidden = false;                                  // YouTube loads only after a press
    const b = el("button", { type: "button", "aria-label": "Play the demo video", style: `cursor:pointer;background:var(--night);color:#fff;font-weight:700;font-size:20px`, onclick: () => put("film", el("iframe", { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(s.video)}?autoplay=1`, title: "Demo video", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true })) }, "Play the demo video");
    put("film", b);
  }
  if (s.form && TRY) { $("f").prepend(el("p", { class: "note" }, "Test form. This form is open only from your test link. It is closed for everyone else.")); $("form").scrollIntoView(); return; }
  if (late() && s.form === "paused") s.form = "early";
  if (s.form) { document.querySelector(".back .other")?.remove(); $("f").hidden = true; $("until").hidden = true; over(s.form !== "paused" ? "The form is closed" : "We are not taking new forms right now", s.form === "ended" ? dates("The Pitch Room form was open until {formEn}. Thank you for coming.") : s.form === "early" ? "All the forms for this gift have come in. Thank you for coming." : "We are still going through the forms that came in earlier. Please look again later."); }
}).catch(() => { $("load").hidden = $("f").hidden = true; if (Date.now() > new Date(PR.ends)) return over("The Pitch Room gift is over", "Thank you for coming."); over("Could not reach the server", "Check your internet, then try again."); $("done").append(el("button", { type: "button", class: "btn", onclick: () => { if (TRY) location.hash = "try=" + TRY; location.reload(); } }, "Try again")); });
const over = (h, p) => { const d = $("done"); d.hidden = false; put(d, el("h2", {}, h), el("p", {}, p)); };

const kindOf = () => document.querySelector("[name=kind]:checked")?.value || "";
const KIND = { founder: ["Name of your startup, shop, class or channel", "In one line: what are you building, and who is your customer?"], idea: ["Name of your idea (optional)", "In one line: what is your idea, and who would use your idea? Do not write secrets."], investor: ["Name of your fund or firm", "In one line: what kind of startups do you look at?"], other: ["Name of your project (optional)", "In one line: what is your proposal, and who is your proposal for?"] };
$("kind").addEventListener("change", (e) => { [$("l-company").textContent, $("l-about").textContent] = KIND[e.target.value]; err("kind", ""); err("company", ""); $("biz").hidden = e.target.value === "investor"; $("wel").hidden = e.target.value !== "other"; $("send").textContent = sendWord(); });
/* the business: one Markdown file made from the template. It goes up after the form, so a broken upload never loses the form. */
const FILE = { file_big: "The file is bigger than 100 KB. Keep only the important points.", file_type: "Only a .md file works. Upload the file your AI made from the template.", file_guide: "You uploaded the template itself. Give the template to your AI, then upload the file the AI makes.", file_short: "This file looks empty. Make your business file with the template first.", file_long: "The file has too much text. Keep only the important points.", file: "Upload the .md file about your business.", no_room: "We are not taking more files right now. You can still get access without a file; write the main points in your pitch.", no_access: "It is too late to upload your file. You can still get access without a file; write the main points in your pitch." };
let doc = null, must = false;
const chosen = (f) => { doc = f; $("picked").hidden = !f; err("file", ""); if (f) put("picked", f.name + ", " + (f.size < 1e6 ? Math.max(1, Math.round(f.size / 1024)) + " KB. " : (f.size / 1048576).toFixed(1) + " MB. "), el("button", { type: "button", class: "plain", onclick: () => chosen(null) }, "Remove")); $("file").value = ""; };
$("file").onchange = () => { const f = $("file").files[0]; if (!f) return; const bad = f.size > 102400 ? "file_big" : !/\.(md|markdown)$/i.test(f.name) ? "file_type" : ""; if (bad) return chosen(null), err("file", FILE[bad]); chosen(f); f.slice(0, 200).text?.().then((t) => { if (doc === f && t.includes("pitch-room-guide")) { chosen(null); err("file", FILE.file_guide); } }); };
$("pick").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); } };
const business = () => ($("biz").hidden ? null : doc);
async function sendFile(f, key) {
  let r; try { r = await fetch(PR.api, { method: "POST", headers: { "x-upload": key, "x-name": encodeURIComponent(f.name), "content-type": "application/octet-stream" }, body: f, signal: AbortSignal.timeout(140000) }); } catch { throw new Error("net"); }
  const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "server");
}
const fileLine = (f, key) => { const box = el("div", { class: "sent", role: "status" }), go = async () => {
  put(box, el("p", { class: "dots" }, "Your file is going up. Do not close the page"));
  for (let i = 0; i < 2; i++) { try { await sendFile(f, key); return put(box, el("p", {}, "Your file has arrived too. If the AI can read your file, the sharks' notes will show in your room.")); } catch (e) { if (FILE[e.message]) return put(box, el("p", {}, "The form arrived, but the file did not. " + FILE[e.message])); if (i === 0) await new Promise((r) => setTimeout(r, 4000)); } }
  put(box, el("p", {}, "The form arrived, but the file could not go up."), el("button", { class: "btn", type: "button", onclick: go }, "Send the file again")); }; go(); return box; };
const sendWord = () => "Ask for access";
/* the page after the form: its words stand in config.js */
const after = (v, kind, extra, link) => {
  const f = (t) => dates(t).replace(/\{(name|email|by)\}/g, (_, k) => ({ name: v.name.split(" ")[0], email: v.email, by: PR.by })[k]), d = $("done"); d.hidden = false;
  put(d, el("h2", {}, f("Thank you, {name}!")), extra, el("ul", { class: "next" }, PR.after[kind].map((t) => el("li", {}, f(t)))), link ? el("div", { class: "row" }, el("a", { class: "btn", href: link }, "See your status"), el("button", { type: "button", class: "btn ghost", onclick: (e) => navigator.clipboard.writeText(link).then(() => { e.target.textContent = "Link copied"; }, () => { e.target.textContent = link; }) }, "Copy the link")) : null,
    el("p", { class: "safe" }, f(PR.safe)),
    kind !== "investor" ? [el("ol", { class: "five" }, PR.five.map(([a, b]) => el("li", {}, el("div", {}, el("b", {}, a), b)))), el("p", {}, f(PR.fiveEnd))] : null,
    kind !== "investor" && PR.linkedin ? [el("p", {}, PR.after.join), el("a", { class: "btn", href: PR.linkedin, target: "_blank", rel: "noopener noreferrer" }, "Connect on LinkedIn")] : null);
};
const MSG = { kind: "Choose who you are.", adult: "Tick this box to confirm your age.", name: "Write your name.", email: "Write a valid email.", linkedin: "Add your profile link, like linkedin.com/in/your-name. A company page will not work.", company: "Write the name of your startup or firm.", about: "At least 10 characters, at most 200." };
const ALL = { net: "The internet stopped. What you wrote is still here; send the form again.", server: "Something went wrong on our side. Send your form again in a minute.", too_many_here: "Too many forms have come from this internet connection. Send your form again in an hour.", paused: "We are not taking new forms right now, so your form did not arrive. Send your form again later.", early: "The form is closed, so your form did not arrive.", ended: "The form was open until {formEn}, so your form did not arrive." };
const late = () => Date.now() >= new Date(PR.formEnds) - 18 * 36e5;   // a form closed by hand on the last day does not open again
const err = (k, t) => { $("e-" + k).textContent = t; const i = $(k); if (i) t ? (i.setAttribute("aria-invalid", "true"), i.setAttribute("aria-describedby", "e-" + k)) : i.removeAttribute("aria-invalid"); };
const F = ["name", "email", "linkedin", "company", "about"];
$("adult").addEventListener("change", () => err("adult", ""));
F.forEach((k) => $(k).addEventListener("input", () => err(k, "")));
$("f").addEventListener("submit", async (e) => {
  e.preventDefault(); const v = Object.fromEntries(F.map((k) => [k, $(k).value.trim()])); err("all", "");
  const bad = F.filter((k) => ({ name: v.name.length < 2, email: !/^\S+@\S+\.\S{2,}$/.test(v.email), linkedin: !/linkedin\.com\/in\/[^\s/?#]{3,}/i.test(v.linkedin), company: !["other", "idea"].includes(kindOf()) && v.company.length < 2, about: v.about.length < 10 })[k]);
  const kind = kindOf(); const f = business(), fb = f && f.size < 200 ? "file_short" : must && !f && !$("biz").hidden ? "file" : ""; err("file", fb ? FILE[fb] : ""); if (!kind) bad.unshift("kind"); if (!$("adult").checked) bad.push("adult"); ["kind", ...F, "adult"].forEach((k) => err(k, bad.includes(k) ? MSG[k] : "")); if (fb && !bad.length) return $("pick").focus(); if (bad.length) return (bad[0] === "kind" ? document.querySelector("[name=kind]") : $(bad[0])).focus();
  const b = $("send"); b.disabled = true; b.textContent = "Sending";
  try {
    const x = await api("request", { ...v, later: $("later").checked, file: !!f, investors: false, adult: $("adult").checked, kind, website: $("website").value, ...(TRY ? { try: TRY } : {}) });
    if (x.care) { $("f").hidden = true; over("Wait a minute", x.care); $("done").focus(); return; }
    if (x.status) store.set("pr-status", x.status); document.querySelector(".back")?.remove(); $("f").hidden = true; after(v, kind, f && x.upload ? fileLine(f, x.upload) : null, x.status ? `${PR.site}/room/#s=${x.status}` : null); $("done").focus();
  } catch (x) { FILE[x.message] ? err("file", FILE[x.message]) : MSG[x.message] ? (err(x.message, MSG[x.message]), $(x.message).focus()) : err("all", dates(ALL[x.message === "paused" && late() ? "early" : x.message] || ALL.server)); }
  b.disabled = false; b.textContent = sendWord();
});
}
