// The small pages as plain HTML, written by the build (vite.config.ts, smallPages): they open without the app, on any phone, also from Google's and Apple's shop pages.
// Privacy and Terms on one screen each (CR-0155, CR-0156), their full texts and the pages Refunds, Delivery and Contact (CR-0189), and Get GoServe (CR-0152).
// The markup is the drawings' own (boards 071, 076, 077, ph-c-help, ph-l-full); the rules are in small.css. A fact nobody has given yet shows as the yellow mark, as drawn.
import { FACTS, type Facts } from "./facts.ts";
import { DELIVERY, PRIVACY, REFUNDS, TERMS, type Block, type Text } from "./texts.ts";
import { QR_SOURCE } from "./qrSource.ts";

const IX: Record<string, string> = {
  prev: '<path d="M19 12H5M11 6l-6 6 6 6"/>', down2: '<path d="M6 9l6 6 6-6"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5"/>', pin2: '<path d="M12 21s-6.5-5.600-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.400 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.300"/>',
  slip: '<path d="M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z"/><path d="M9 8.5h6M9 12.5h6"/>', star2: '<path d="M12 3.5l2.600 5.5 6 .8-4.400 4.200 1.100 6-5.300-2.900L6.700 20l1.100-6L3.400 9.800l6-.8z"/>',
  sms: '<path d="M4 5.5h16v11H10l-4.5 3.5v-3.5H4z"/>', where: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5"/>',
  bell: '<path d="M6 16.5h12l-1.5-2.5v-3.5a4.5 4.5 0 0 0-9 0V14zM10 19.5h4M12 4v2"/>', base: '<ellipse cx="12" cy="6" rx="7" ry="2.800"/><path d="M5 6v12c0 1.5 3 2.800 7 2.800s7-1.300 7-2.800V6M5 12c0 1.5 3 2.800 7 2.800s7-1.300 7-2.800"/>',
  map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>', card: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M3.5 10h17"/>', law: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z"/>',
  bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>', mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="M4 7l8 6 8-6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  later: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', flame: '<path d="M12 3c1 4 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 11 8 9.5 9 8c.5 1.5 1.200 2 2 2.200C11.5 8 11 5.5 12 3z"/>',
  back: '<path d="M7.5 5.5L4 9l3.5 3.5"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11H8"/>', bowl: '<path d="M3.5 11h17a8.5 8 0 0 1-17 0zM8 19.5h8"/><path d="M7 8c1-2 3-3 5-3s4 1 5 3"/>',
  hat2: '<path d="M7 14.5A4 4 0 0 1 7.5 6.5a5 5 0 0 1 9 0A4 4 0 0 1 17 14.5V20H7zM7 17h10"/>', call: '<path d="M6.200 4h3l1.5 4-2 1.5a11 11 0 0 0 5.800 5.800l1.5-2 4 1.5v3a1.800 1.800 0 0 1-2 1.800A15.5 15.5 0 0 1 4.400 6 1.800 1.800 0 0 1 6.200 4z"/>',
  phone2: '<path d="M7 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 2-2z"/>', gov: '<path d="M4 9.5L12 5l8 4.5zM5.5 19.5h13M7 9.5v8M12 9.5v8M17 9.5v8"/>',
  num: '<path d="M9 4L7.5 20M16.5 4L15 20M4.5 9h15M4 15h15"/>', dots: '<circle cx="6" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="18" cy="12" r="1.5" fill="currentColor"/>',
  addsq: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>', down: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
};
const ic = (k: string, s = 22, w = 2) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${IX[k]}</svg>`;
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const Y = (t: string) => `<span class="sp-y">${esc(t)}</span>`;
const mailTo = (f: Facts) => `<a href="mailto:${f.mail}">${f.mail}</a>`;
const tel = (n: string) => `<a href="tel:+91${n}">${n.slice(0, 5)} ${n.slice(5)}</a>`;
const officer = (f: Facts) => (f.officer ? `${esc(f.officer.name)}, ${esc(f.officer.title)}. ${tel(f.officer.phone)}, <a href="mailto:${esc(f.officer.email)}">${esc(f.officer.email)}</a>` : null);
const changed = (f: Facts) => `Last changed: ${f.live ? esc(f.live) : "the day it goes live"}`;
const starts = (f: Facts) => `Version 1. Starts on ${f.live ? esc(f.live) : "the day it goes live"}.`;

const head = (t: string, s: string, back: string) => `<header class="sp-h"><a class="sp-bk" href="${back}" aria-label="Back">${ic("prev", 24, 2.4)}</a><div><h1>${t}</h1><p>${s}</p></div></header>`;
const row = (i: string, t: string, s: string, e = "") => `<div class="sp-r"><i>${ic(i, 23, 1.9)}</i><div><b>${t}</b>${s ? `<span>${s}</span>` : ""}${e ? `<em>${e}</em>` : ""}</div></div>`;
const SEE = `<div class="sp-sb" hidden>${ic("down2", 18, 2.4)}See below</div>`;
const full = (href: string, parts: number) => `${row("slip", `<a href="${href}">The full text</a>`, `All ${parts} parts.`)}`;

// One script for every page, so one mark in the page rules. Look: the app's own key. Back: where you came from, if that was us. See below: while there is more than 30 px under the fold.
const HEAD_SCRIPT = `(function(){var d=document.documentElement,p=null;try{p=localStorage.getItem("gs-theme")}catch(e){}var n=p==="night";d.setAttribute("data-theme",n?"night":"day");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",n?"#1c2740":"#45654e");var k=d.getAttribute("data-get");if(k!==null){var u=navigator.userAgent||"",i=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);d.setAttribute("data-kind",i?(k?"store":"ios"):/Android/.test(u)?"android":"wide")}})();`;
const FOOT_SCRIPT = `(function(){var s=document.querySelector(".sp-s"),b=document.querySelector(".sp-sb");function see(){if(s&&b)b.hidden=s.scrollHeight-s.clientHeight-s.scrollTop<=30}if(s){s.addEventListener("scroll",see,{passive:true});addEventListener("resize",see);see();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(see);if(location.hash){var t=document.getElementById(location.hash.slice(1));if(t)t.scrollIntoView()}}var k=document.querySelector(".sp-bk");if(k)k.addEventListener("click",function(e){var r=document.referrer||"";if(r.indexOf(location.origin+"/")===0&&history.length>1){e.preventDefault();history.back()}})})();`;
const QR_SCRIPT = `${QR_SOURCE}
(function(){var b=document.querySelector(".sp-qr");if(!b||document.documentElement.getAttribute("data-kind")!=="wide")return;var m=gsQr(location.origin+"/get/");if(!m)return;var n=m.length,r="";for(var y=0;y<n;y++)for(var x=0;x<n;x++)if(m[y][x])r+='<rect x="'+x+'" y="'+y+'" width="1.02" height="1.02"/>';b.setAttribute("viewBox",(-2)+" "+(-2)+" "+(n+4)+" "+(n+4));b.innerHTML=r})();`;

export type Page = { path: string; html: string };
const doc = (o: { title: string; about: string; css: string; fonts: string; body: string; get?: string | null; frame?: string; scripts?: string[] }) => `<!doctype html>
<html lang="en"${o.get !== undefined ? ` data-get="${o.get ? "1" : ""}"` : ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#45654E">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.about)}">
<link rel="icon" href="/icons/customer-192.png">
<link rel="apple-touch-icon" href="/icons/customer-192.png">${o.get !== undefined ? `\n<link rel="manifest" href="/manifests/customer.webmanifest">` : ""}
<link rel="preload" href="/fonts/bricolage-grotesque-latin-1.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/anek-latin-latin-0.woff2" as="font" type="font/woff2" crossorigin>
<script>${HEAD_SCRIPT}</script>
<style>${o.fonts}${o.css}</style>
</head>
<body class="sp">
<main class="sp-f${o.frame ? ` ${o.frame}` : ""}">${o.body}</main>
${[FOOT_SCRIPT, ...(o.scripts ?? [])].map((s) => `<script>${s}</script>`).join("\n")}
</body>
</html>
`;

// ── Privacy, on one screen (board 076) ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const privacyBody = (f: Facts = FACTS) => `${head("Privacy", changed(f), "/customer/")}<div class="sp-s"><div class="sp-u"></div><div class="sp-c">We keep only what brings your food.<small>We do not sell it, and we send no ads. This page says what, why, and how long.</small></div>
<h2 id="keep">What we keep</h2>${row("user", "Your number and name", "So you can sign in, and the rider can call you.", "Until you delete your account")}${row("pin2", "Your addresses", "So the food comes to your door.", "Until you remove them")}${row("slip", "Your orders and bills", "For your history, and for tax.", "Bills: 8 financial years")}${row("star2", "Stars and notes", "So the food gets better. The kitchen and the rider see them without your name.", "Until you delete your account")}${row("sms", "What you send us", "Reports and ideas: your words, a picture if you add one, your phone's type.", "Until you delete your account")}${row("where", "Where your phone is", "Only when you tap Use my location, to find your address.", "Not kept")}${row("pin2", "Where we could not come", "The rough area, without your name. It shows us where to open next.", "Not tied to you")}${row("bell", "Order alerts", "Only if you turn them on: your phone's address for alerts.", "Until you turn them off")}
<h2 id="riders">If you ride with us</h2>${row("where", "Where you are", "Every 10 seconds, only while you are online. The customer sees you on the way.", "30 days")}${row("star2", "What customers said", "Stars and reasons, without the customer's name.", "While you ride with us")}
<h2 id="helpers">Who helps us</h2>${row("base", "Supabase", "Keeps our data.")}${row("map", "Google", "The map, the alerts, our staff's sign-in, and the pictures you send us.")}${row("bell", "Apple", "The alerts, if you have an iPhone.")}${row("sms", f.sms ? esc(f.sms) : "The SMS company", "Sends your 6 digit code.")}${row("card", "Razorpay", "Takes the money when you pay online. We never see your card.")}${row("where", "Cloudflare", "Brings the app to your phone.")}
<h2 id="choices">Your choices</h2>${row("law", "Learn from my orders", "On or off in the app: You, then Your data.")}${row("bin", "Delete your account", "In the app: You, then Delete my account. Your name, number and addresses go at once.").replace('<div class="sp-r">', '<div class="sp-r" id="delete">')}${row("mail", "No app any more?", `Write to us from your number or email. We delete it for you: ${mailTo(f)}`)}
<h2 id="complaint">A complaint</h2>${row("user", "Our grievance officer", officer(f) ?? Y("Name, phone and email: yours to fill"), "We answer in 48 hours")}${row("law", "Still not right?", "You can go to the Data Protection Board of India.")}${full("/privacy/full/", 10)}</div>${SEE}`;

// ── Terms, on one screen (board 077) ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const termsBody = (f: Facts = FACTS) => `${head("Terms", changed(f), "/customer/")}<div class="sp-s"><div class="sp-u"></div><div class="sp-c">You pick a dish. We cook it and bring it.<small>The bill shows the price and the delivery charge before you order.</small></div>
<h2 id="order">Your order</h2>${row("check", "When it counts", "When the kitchen accepts it. Until then nothing is owed.")}${row("later", "How long it takes", "The minutes are our best guess. If it gets late, the order page says so.")}${row("pin2", "Where we come", `Only where a kitchen reaches. The address and the number must be right. If nobody comes to the door, the rider takes the food back.`)}
<h2 id="cancel">If you cancel</h2>${row("x", "Before cooking starts", "One tap in the app. You pay nothing.")}${row("flame", "After cooking has started", "Call the kitchen. The food is being made for you.")}
<h2 id="money-back">Money back</h2>${row("back", "Cancelled in time, or we cannot cook it", "You pay nothing. Paid online? It comes back the same way.", "Your bank may take 5 to 7 days")}${row("bowl", "Wrong, missing or bad food", `Tell us the same day and add a photo. A person looks at it and calls you. If we got it wrong, you get all your money back.`)}
<h2 id="fair">Be fair</h2>${row("user", "One person, one account", "No made-up orders. Our cooks and riders are people.")}
<h2 id="who">Who we are</h2>${row("hat2", esc(f.company), `GoServe is our name. ${f.address ? esc(f.address) : Y("Registered address: yours to fill")}`)}${row("slip", "Food licence, FSSAI", f.fssai ? esc(f.fssai) : Y("14 digits: yours to fill"), "Food safety complaints: the Food Safety Connect app")}${row("call", "Support", `${f.phone ? tel(f.phone) : "The number in the app"}, and ${f.mail}`)}
<h2 id="complaint">A complaint</h2>${row("user", "Our grievance officer", officer(f) ?? Y("Name, phone and email: yours to fill"), "We answer in 48 hours and settle it within a month")}${full("/terms/full/", 17)}</div>${SEE}`;

// ── Contact and complaints (ph-c-help) ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const threeNumbers = (f: Facts) => (f.cin && f.gstin && f.fssai ? `CIN ${esc(f.cin)}. GSTIN ${esc(f.gstin)}. FSSAI ${esc(f.fssai)}.` : null);
export const contactBody = (f: Facts = FACTS) => `<div class="sp-pp"></div>${head("Contact and complaints", "A person answers.", "/customer/")}<div class="sp-s"><div class="sp-c">Every complaint gets a number.<small>We answer in 48 hours and settle it within a month.</small></div>${row("phone2", f.phone ? `<a href="tel:+91${f.phone}">Call support</a>` : "Call support", "For an order that is running.")}${row("mail", "Write to us", mailTo(f))}${row("user", "Our grievance officer", officer(f) ?? Y("Name, phone and email: yours to fill"))}
<h2 id="not-settled">Not settled?</h2>${row("gov", "National Consumer Helpline", `Call <a href="tel:1915">1915</a>. It is free.`)}
<h2 id="who">Who we are</h2>${row("hat2", esc(f.company), `GoServe is our name. ${f.address ? esc(f.address) : Y("Registered address: yours to fill")}`)}${row("num", "CIN, GSTIN, FSSAI", threeNumbers(f) ?? Y("Three numbers: yours to fill"))}</div>${SEE}`;

// ── A full text (ph-l-full) ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const LINKS: [RegExp, string][] = [[/The page Delivery/, 'The page <a href="/delivery/">Delivery</a>'], [/The page Cancelling and refunds/, 'The page <a href="/refunds/">Cancelling and refunds</a>'], [/the Privacy policy/, 'the <a href="/privacy/full/">Privacy policy</a>'], [/see refunds/, 'see <a href="/refunds/">refunds</a>'], [/Complaints: /, '<a href="/contact/">Complaints</a>: ']];
const fill = (s: string, f: Facts) => LINKS.reduce((t, [r, to]) => t.replace(r, to), esc(s)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/support@justgoserve\.com/g, mailTo(f)).replace(/\{(\w+)\}/g, (_, k: string) =>
  k === "cin" ? (f.cin ? esc(f.cin) : Y("CIN: yours to fill")) : k === "gstin" ? (f.gstin ? esc(f.gstin) : Y("GSTIN: yours to fill")) : k === "fssai" ? (f.fssai ? esc(f.fssai) : Y("14 digits: yours to fill"))
    : k === "address" ? (f.address ? esc(f.address) : Y("Registered address: yours to fill")) : k === "officer" ? (officer(f) ?? Y("Grievance officer, with name, title, phone and email: yours to fill"))
      : k === "phone" ? (f.phone ? tel(f.phone) : "the number in the app") : k === "sms" ? (f.sms ? esc(f.sms) : "The SMS company") : "");
const slug = (h: string) => { const n = /^(\d+)\./.exec(h); return n ? `part-${n[1]}` : h.toLowerCase().replace(/[^a-z]+/g, "-"); };
const block = (b: Block, f: Facts): string => b[0] === "h" ? `<h3 id="${slug(b[1])}">${fill(b[1], f)}</h3>` : b[0] === "p" ? `<p>${fill(b[1], f)}</p>`
  : b[0] === "t" ? `<table><thead><tr>${b[1][0].map((c) => `<th scope="col">${fill(c, f)}</th>`).join("")}</tr></thead><tbody>${b[1].slice(1).map((r) => `<tr>${r.map((c) => `<td>${fill(c, f)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
    : `<${b[0]}>${b[1].map((l) => `<li>${fill(l, f)}</li>`).join("")}</${b[0]}>`;
export const fullBody = (t: Text, back: string, f: Facts = FACTS) => `<div class="sp-pp"></div>${head(esc(t.title), starts(f), back)}<div class="sp-s"><div class="sp-c" style="font-size:16px">${esc(t.lead)}<small>${esc(t.short)}</small></div><div class="sp-tx">${t.blocks.map((b) => block(b, f)).join("")}</div></div>${SEE}`;

// ── Get GoServe (board 071) ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const SAYS = "Hot meals, brought to your door";   // CR-0188, a day after the drawing: no promise in minutes, in the app or on the web. The drawing still had the old line with a number of minutes.
const step = (i: string, t: string, s: string) => `<div class="sp-stp"><i>${ic(i, 30, 2)}</i><div><b>${t}</b><span>${s}</span></div></div>`;
const phoneTop = (t: string, s: string) => `<div class="sp-pp"></div><header class="sp-h"><div><h1>${t}</h1><p>${s}</p></div></header>`;
const shop = (word: string, href: string) => `<div class="sp-p"><img src="/food/tray.webp" alt="" style="object-position:50% 40%"></div><div class="sp-b"><p class="sp-q">Free. Your code fills itself in, and alerts tell you when the food is close.</p><div class="sp-j"><a href="/customer/">${ic("bowl", 22, 1.9)}Order here</a><a class="sp-m" href="${esc(href)}">${ic("down", 22, 2)}${word}</a></div></div>`;
export const getBody = (f: Facts = FACTS) => `<section class="sp-get android sp-g">${phoneTop("Get GoServe", SAYS)}${shop("Google Play", f.play)}</section>
<section class="sp-get ios sp-g">${phoneTop("GoServe on your iPhone", "Three taps. Then order alerts reach you too.")}<div class="sp-st">${step("dots", "Tap the three dots", "Beside the address, in Safari. Then Share.")}${step("addsq", "Add to Home Screen", "In the list that opens. Scroll down a little.")}${step("check", "Tap Add", "GoServe stands beside your other apps.")}</div><div class="sp-fill"></div><div class="sp-p"><img src="/food/roti.webp" alt="" loading="lazy" style="object-position:50% 62%"></div><div class="sp-b"><div class="sp-j"><a class="sp-m" href="/customer/">${ic("bowl", 22, 1.9)}Order here</a></div></div></section>
<section class="sp-get store sp-g">${phoneTop("Get GoServe", SAYS)}${shop("App Store", f.appStore ?? "/customer/")}</section>
<section class="sp-get wide"><div class="sp-w1"><h1>Get GoServe</h1><p>${SAYS}</p><div class="sp-w2"><svg class="sp-qr" role="img" aria-label="A code to scan with your phone" width="200" height="200" fill="#263528" shape-rendering="crispEdges"></svg><div><b>Scan with your phone's camera</b><span>Android opens Google Play. An iPhone shows three taps.</span></div></div><div class="sp-w3"><a href="/customer/">${ic("bowl", 22, 1.9)}Order here</a></div></div><div class="sp-w4"><img src="/food/dal.webp" alt="" loading="lazy"></div></section>`;

/** The bare address opens the customer app at once (CR-0151), with whatever came after it. The page does it itself, so it works the same on every host and nothing after the address is lost. */
export const rootPage = () => `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GoServe</title>
<meta name="description" content="${SAYS}">
<link rel="icon" href="/icons/customer-192.png">
<script>location.replace("/customer/" + location.search + location.hash);</script>
<noscript><meta http-equiv="refresh" content="0; url=/customer/"></noscript>
</head>
<body><p><a href="/customer/">Open GoServe</a> · <a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a></p></body>
</html>
`;

/** Every small page of the build: its address in dist and its HTML. */
export function smallPagesOf(css: string, fonts: string, f: Facts = FACTS): Page[] {
  const page = (path: string, title: string, about: string, body: string, frame = "", extra: Partial<Parameters<typeof doc>[0]> = {}): Page => ({ path: `${path}/index.html`, html: doc({ title: `${title} · GoServe`, about, css, fonts, body, frame, ...extra }) });
  return [
    page("privacy", "Privacy", "What GoServe keeps, why, and how long. How to delete your account.", privacyBody(f)),
    page("privacy/full", "Privacy policy", "The privacy policy of GoServe, word for word.", fullBody(PRIVACY, "/privacy/", f), "sp-ph"),
    page("terms", "Terms", "Your order, cancelling, money back, and who we are.", termsBody(f)),
    page("terms/full", "Terms and conditions", "The terms and conditions of GoServe, word for word.", fullBody(TERMS, "/terms/", f), "sp-ph"),
    page("refunds", "Cancelling and refunds", "When you pay nothing, and how the money comes back.", fullBody(REFUNDS, "/terms/", f), "sp-ph"),
    page("delivery", "Delivery", "Where GoServe delivers, when, what it costs, and what happens at the door.", fullBody(DELIVERY, "/terms/", f), "sp-ph"),
    page("contact", "Contact and complaints", "Call or write to GoServe, our grievance officer, and where to go if it is not settled.", contactBody(f), "sp-ph"),
    { path: "get/index.html", html: doc({ title: "Get GoServe", about: SAYS, css, fonts, body: getBody(f), get: f.appStore, scripts: [QR_SCRIPT] }) },
  ];
}
