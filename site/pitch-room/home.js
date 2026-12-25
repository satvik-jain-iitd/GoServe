{
put("seats", Object.keys(CAST).map((id, i) => el("div", { class: "seat", style: `--d:${-i * 1.37}s`, html: CAST[id].svg }, el("div", { class: "plate" }, CAST[id].first))));
const face = (id) => CAST[id].svg.replace('viewBox="0 0 160 200"', 'viewBox="22 8 116 104"');
const say = (id, text) => el("li", { html: face(id) }, el("div", {}, el("b", {}, CAST[id].first), el("p", {}, text)));
const you = (text) => el("li", { class: "you" }, el("p", {}, text));
put("talk",
  say("hisaab", "500 rupaye ki ek online class. Teacher aur payment ki fees ke baad haath mein kya bachta hai?"),
  you("Margin achha hai, aur volume badhne par aur badhega."),
  say("hisaab", "Maine rupaye pooche the, umeed nahi. Ek class. Kitna?"),
  you("110 rupaye bachte hain. Ads abhi isme nahi jude."),
  el("li", { class: "rev" }, el("strong", {}, "6/10"), el("div", {}, el("b", {}, "Review"), el("p", {}, "Number doosri baar mein aaya. Agli baar 110 rupaye se shuru kijiye, phir boliye ki ads jodna baaki hai."))));

api("site").then((s) => {
  must = !!s.fileMust; if (must) $("bizwhy").textContent = "Ek file dijiye, ya yahin likhiye. AI ise padhkar sharks ke liye notes banata hai, phir wo pitch se milakar sawaal poochte hain."; $("until").textContent = lastDay(s.closesAt); $("rounds").textContent = `${s.rounds} rounds`;
  if (s.video) {
    $("video").hidden = false;                                  // YouTube loads only after a press
    const b = el("button", { type: "button", "aria-label": "Demo video chalaiye", style: `cursor:pointer;background:var(--night);color:#fff;font-weight:700;font-size:20px`, onclick: () => put("film", el("iframe", { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(s.video)}?autoplay=1`, title: "Demo video", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true })) }, "Demo video chalaiye");
    put("film", b);
  }
  if (late() && s.form === "paused") s.form = "early";
  if (s.form) { $("f").hidden = true; over(s.form !== "paused" ? "Form band ho chuka hai" : "Form abhi band hai", s.form === "ended" ? "Pitch Room ke form 30 December, shaam 6 baje tak the. Aane ke liye shukriya." : s.form === "early" ? "Is gift ke saare form aa chuke hain. Aane ke liye shukriya." : Date.now() < new Date(PR.opens) ? "Form 28 December ko khulega. Us din dobara aaiye." : "Pehle aaye hue form ke jawab ja rahe hain. Baad mein dobara dekhiye."); }
}).catch(() => { $("f").hidden = true; Date.now() > new Date(PR.ends) ? over("Ye gift khatam ho gaya", "Aane ke liye shukriya.") : over("Form abhi nahi khula", "Server tak baat nahi pahunchi. Thodi der mein page dobara kholiye."); });
const over = (h, p) => { const d = $("done"); d.hidden = false; put(d, el("h2", {}, h), el("p", {}, p)); };

const kindOf = () => document.querySelector("[name=kind]:checked")?.value || "";
const KIND = { founder: ["Startup ka naam", "Ek line mein, kya bana rahe hain aur kiske liye?"], idea: ["Idea ka naam (zaroori nahi)", "Ek line mein, idea kya hai aur kiske liye? Raaz mat likhiye."], investor: ["Fund ya firm ka naam", "Ek line mein, kis tarah ke startup dekhte hain?"], other: ["Company ya college (zaroori nahi)", "Ek line mein, aap kya karte hain?"] };
$("kind").addEventListener("change", (e) => { [$("l-company").textContent, $("l-about").textContent] = KIND[e.target.value]; err("kind", ""); err("company", ""); $("inv").hidden = $("biz").hidden = !["founder", "idea"].includes(e.target.value); $("wel").hidden = e.target.value !== "other"; $("send").textContent = sendWord(); });
/* the business: one file, or the same thing typed here. It goes up after the form, so a broken upload never loses the form. */
const SAMPLE = ["Hum kya karte hain, aur kiske liye:", "Ye log aaj iske liye kya karte hain:", "Paisa kaise aata hai (daam, aur ek order ya ek customer ka kharcha):", "Ab tak asli mein kya hua (kitne log, kitne dobara aaye, kitne chhod gaye, ya kis se poocha aur unhone kya kaha):", "Aage kya karna hai, aur kitna paisa chahiye:", "Hamari sabse kamzor jagah:"].join("\n\n\n") + "\n";
const FILE = { file_big: "File 10 MB se badi hai. Chhoti file chuniye, ya Yahin likhiye dabaiye.", file_type: "Sirf PDF, Markdown ya text file chalegi. Word file ko PDF bana lijiye.", file_short: "Thoda aur likhiye, kam se kam 200 akshar. Ya ise khaali chhod dijiye.", file_long: "Text bahut lamba hai. Zaroori baatein hi rakhiye.", file: "Apne business ki file dijiye, ya yahin likhiye.", no_room: "Abhi aur files nahi li ja rahi. Access iske bina bhi milta hai, apni baat pitch mein likh dijiye.", no_access: "Is file ka waqt nikal gaya. Access iske bina bhi milta hai, apni baat pitch mein likh dijiye." };
let doc = null, must = false;
const chosen = (f) => { doc = f; $("picked").hidden = !f; err("file", ""); if (f) put("picked", f.name + ", " + (f.size < 1e6 ? Math.max(1, Math.round(f.size / 1024)) + " KB. " : (f.size / 1048576).toFixed(1) + " MB. "), el("button", { type: "button", class: "plain", onclick: () => chosen(null) }, "Hata dijiye")); $("file").value = ""; };
$("file").onchange = () => { const f = $("file").files[0]; if (!f) return; const bad = f.size > 10485760 ? "file_big" : !/\.(pdf|md|markdown|txt)$/i.test(f.name) ? "file_type" : ""; if (bad) return chosen(null), err("file", FILE[bad]); $("words").hidden = true; chosen(f); };
$("pick").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); } };
$("type").onclick = () => { chosen(null); $("words").hidden = false; if (!$("details").value) $("details").value = SAMPLE; $("details").focus(); $("details").setSelectionRange(SAMPLE.indexOf("\n") + 1, SAMPLE.indexOf("\n") + 1); $("details").scrollTop = 0; };
$("details").addEventListener("input", () => err("file", ""));
const business = () => { if ($("biz").hidden) return null; if (doc) return doc; const t = $("details").value.trim(); return $("words").hidden || !t || t === SAMPLE.trim() ? null : new File([t], "business.md", { type: "text/markdown" }); };
async function sendFile(f, key) {
  let r; try { r = await fetch(PR.api, { method: "POST", headers: { "x-upload": key, "x-name": encodeURIComponent(f.name), "content-type": "application/octet-stream" }, body: f, signal: AbortSignal.timeout(140000) }); } catch { throw new Error("net"); }
  const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "server");
}
const fileLine = (f, key) => { const box = el("div", { class: "sent", role: "status" }), go = async () => {
  put(box, el("p", { class: "dots" }, "Aapki file ja rahi hai. Page band mat kijiye")); 
  for (let i = 0; i < 2; i++) { try { await sendFile(f, key); return put(box, el("p", {}, "Aapki file bhi pahunch gayi. AI ise padh paya, to notes room mein dikhenge.")); } catch (e) { if (FILE[e.message]) return put(box, el("p", {}, "Form pahunch gaya, par file nahi. " + FILE[e.message])); if (i === 0) await new Promise((r) => setTimeout(r, 4000)); } }
  put(box, el("p", {}, "Form pahunch gaya, par file nahi ja paayi."), el("button", { class: "btn", type: "button", onclick: go }, "File dobara bhejiye")); }; go(); return box; };
const sendWord = () => kindOf() === "other" ? "Bhejiye" : "Access maangiye";
const cityOf = () => { const r = document.querySelector("[name=city]:checked"); return !$("goserve").checked || !r ? "" : r.value || $("city").value.trim(); };
$("goserve").addEventListener("change", (e) => { $("where").hidden = !e.target.checked; err("city", ""); });
$("where").addEventListener("change", (e) => { if (e.target.name === "city") { $("city").hidden = !!e.target.value; if (!e.target.value) $("city").focus(); err("city", ""); } });
$("city").addEventListener("input", () => err("city", ""));
/* the page after the form: its words stand in config.js */
const after = (v, kind, city, extra) => {
  const f = (t) => t.replace(/\{(name|city|email|by)\}/g, (_, k) => ({ name: v.name.split(" ")[0], city, email: v.email, by: PR.by })[k]), d = $("done"); d.hidden = false;
  put(d, el("h2", {}, f("Shukriya, {name}!")), extra, PR.after[kind].map((t) => el("p", {}, f(t))),
    !$("inv").hidden && $("investors").checked ? el("p", {}, PR.investors) : null,
    city ? el("p", {}, f(city.toLowerCase() === "patna" ? PR.goserve.patna : PR.goserve.else)) : null,
    kind !== "investor" ? [el("ol", { class: "five" }, PR.five.map(([a, b]) => el("li", {}, el("div", {}, el("b", {}, a), b)))), el("p", {}, PR.fiveEnd)] : null,
    kind !== "investor" && PR.linkedin ? [el("p", {}, PR.after.join), el("a", { class: "btn", href: PR.linkedin, target: "_blank", rel: "noopener noreferrer" }, "LinkedIn par judiye")] : null);
};
const MSG = { kind: "Ek chuniye.", city: "Sheher bataiye, ya upar ka tick hata dijiye.", adult: "Ye tick zaroori hai.", name: "Apna naam likhiye.", email: "Sahi email likhiye.", linkedin: "Apni profile ka link daaliye, jaise linkedin.com/in/aapka-naam. Company page nahi chalega.", company: "Naam likhiye.", about: "Kam se kam 10 akshar, zyada se zyada 200." };
const ALL = { net: "Internet ruk gaya. Aapka likha yahin hai, dobara bhejiye.", server: "Humari taraf se gadbad hui. Ek minute baad dobara bhejiye.", too_many_here: "Is internet se bahut saare form aa chuke hain. Ek ghante baad bhejiye.", paused: "Form abhi band hai, isliye aapka form nahi pahuncha. Baad mein dobara bhejiye.", early: "Form band ho chuka hai, isliye aapka form nahi pahuncha.", ended: "Form 30 December, shaam 6 baje tak tha, isliye aapka form nahi pahuncha." };
const late = () => Date.now() >= new Date(PR.formEnds) - 18 * 36e5;   // a form closed by hand on the last day does not open again
const err = (k, t) => { $("e-" + k).textContent = t; const i = $(k); if (i) t ? (i.setAttribute("aria-invalid", "true"), i.setAttribute("aria-describedby", "e-" + k)) : i.removeAttribute("aria-invalid"); };
const F = ["name", "email", "linkedin", "company", "about"];
$("adult").addEventListener("change", () => err("adult", ""));
F.forEach((k) => $(k).addEventListener("input", () => err(k, "")));
$("f").addEventListener("submit", async (e) => {
  e.preventDefault(); const v = Object.fromEntries(F.map((k) => [k, $(k).value.trim()])); err("all", "");
  const bad = F.filter((k) => ({ name: v.name.length < 2, email: !/^\S+@\S+\.\S{2,}$/.test(v.email), linkedin: !/linkedin\.com\/in\/[^\s/?#]{3,}/i.test(v.linkedin), company: !["other", "idea"].includes(kindOf()) && v.company.length < 2, about: v.about.length < 10 })[k]);
  const city = cityOf(), goserve = $("goserve").checked, kind = kindOf(); const f = business(), fb = f && f.size < 200 ? "file_short" : must && !f && !$("biz").hidden ? "file" : ""; err("file", fb ? FILE[fb] : ""); if (goserve && city.length < 2) bad.push("city"); if (!kind) bad.unshift("kind"); if (!$("adult").checked) bad.push("adult"); ["kind", ...F, "city", "adult"].forEach((k) => err(k, bad.includes(k) ? MSG[k] : "")); if (fb && !bad.length) return $(doc || $("words").hidden ? "pick" : "details").focus(); if (bad.length) return (bad[0] === "kind" ? document.querySelector("[name=kind]") : bad[0] === "city" && $("city").hidden ? document.querySelector("[name=city]") : $(bad[0])).focus();
  const b = $("send"); b.disabled = true; b.textContent = "Bhej rahe hain";
  try {
    const x = await api("request", { ...v, city, goserve, later: $("later").checked, file: !!f, investors: !$("inv").hidden && $("investors").checked, adult: $("adult").checked, kind, website: $("website").value });
    $("f").hidden = true; after(v, kind, city, f && x.upload ? fileLine(f, x.upload) : null); $("done").focus();
  } catch (x) { FILE[x.message] ? err("file", FILE[x.message]) : MSG[x.message] ? (err(x.message, MSG[x.message]), $(x.message).focus()) : err("all", ALL[x.message === "paused" && late() ? "early" : x.message] || ALL.server); }
  b.disabled = false; b.textContent = sendWord();
});
}
