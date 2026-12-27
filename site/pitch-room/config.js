if (/\.in$/.test(location.hostname)) location.replace("https://" + location.hostname.replace(/\.in$/, ".com") + location.pathname + location.hash);   // one address only
/* the name, the person, the server address and every word people get after the form. Change them here only.
   {name} {city} {email} {by} are filled in, and so are the dates {form} {formDay} {formEnglish} {formEn} {end} {endDay} {endEn} {last} {lastEn} {gone}. gone: the day by which everything is deleted, said everywhere; the database deletes on its own wipe_at, which has to come before it. linkedin: the owner's own profile address; while it is empty, no button shows. */
window.PR = { name: "Pitch Room", by: "Satvik", linkedin: "", goserveSite: "https://justgoserve.com", api: "https://tmxyizmkpwwfyazvrfhw.supabase.co/functions/v1/pitch-room", site: "https://innovate.justgoserve.com/pitch-room", formEnds: "2026-12-29T20:00:00+05:30", ends: "2026-12-30T10:00:00+05:30", gone: "2 January 2027" };   // the two ends stand here only until the server has said its own.
const got = "{by} will read your proposal himself. The answer comes here, by the night of {formDay}. This link is only yours. Come back with it tomorrow.", till = "Until then, these 5 questions work for any idea. Try saying them out loud.";
PR.after = { founder: [got, till], idea: [got, till], other: [got, till], investor: [got, "One thing {by} will want to know: where do founders get stuck the most in front of you?"], join: "And it would be good to connect with you too." };
PR.investors = "Your interest is noted. There is no investor fixed yet, so do not wait for it. If a chance comes, it will not be for everyone. Your idea will not be shown to any investor without asking you.";
PR.goserve = { patna: "GoServe will send you an email when it starts taking orders in Patna.", else: "GoServe is being prepared in Patna right now. If it comes to {city}, we will email you." };
/* the five sharks of round 1, one from each family. Their partners, who come in round 2, are not here on purpose: the server sends them when a person gets there. */
PR.sides = {"money":["Tijori",["hisaab"],"Rupaya kahan ruka, kahan gaya, dekh lete hain."],"customer":["Grahak ke Jasoos",["cust"],"Dost aur asli customer ka farak pakad lete hain."],"work":["Mistri",["tech"],"Bana hai ya sirf bola hai, samajh jaate hain."],"market":["Doorbeen",["comp"],"Jo competitor aapko nahi dikha, inhe dikhta hai."],"team":["Nabz",["dil"],"Kaun kar raha hai, kitna hua, nabz se bata dete hain."]};
PR.lines = {"hisaab":"Ek order ka hisaab, abhi.","cust":"Ghabrao mat beta. Bas ek chhota sa sawaal.","tech":"Boss, demo dikhao.","comp":"Number bolo, kahani nahi.","dil":"Jaldi. Ek naam. Achha, wo chhodo."};
PR.role = {"hisaab":"ek customer ka hisaab","cust":"customer","tech":"technology","comp":"competition","dil":"founder aur deal"};
/* who they are, in their own words. Invented, like the companies in it. */
PR.intro = {"hisaab":["Kahani baad mein. Pehle ek order ka hisaab dikhaiye.","Main Nirupama. Bais saal pehle maine ek bakery kholi thi, Paune Nau Bakery.\n\nBheed roz lagti thi. Paisa kabhi nahi bacha.\n\nTeesre saal taala laga diya. Phir finance head bani, aur ghaate mein doobi teen companies ka aakhri hisaab maine hi likha.\n\nTeeno mein galti ek hi thi: kisi ne ek order ka hisaab nahi kiya tha. Isliye main wahin se shuru karti hoon.\n\nSau rupaye aaye, to kahan kahan gaye? Aur ek baat.\n\nDo baar alag number boliye, to meri laal pen ruk jaati hai."],"cust":["Achha beta, taareef sabne ki. Par paisa kisne diya, aur dobara kaun aaya?","Aao beta, baitho, paani piyo. Main Sudha.\n\nApni rasoi se masala banana shuru kiya tha, naam rakha Dobara Masale. Padosiyon ne kaha, wah, kya khushboo hai!\n\nPar dobara lene koi nahi aaya. Tab samjhi beta, taareef muft hoti hai.\n\nMaine swaad badla, aur ek din ek didi doosra packet lene aayin. Main ro padi thi.\n\nAaj bhi customer ka phone main khud uthati hoon. Tumse bas ek naam poochungi: kisne paisa diya?\n\nDoston ki taareef ko customer mat kehna, beta. Dil dukhta hai mera."],"tech":["Boss, bana hua, live, aur roz use hone wala. Teen alag cheezein hain.","Main Zubin. Bees saal payment systems banaye, boss.\n\nEk mera apna tha, Athanni Switch, chhoti dukaanon ke liye. Demo mein ekdum smooth.\n\nPhir Diwali ki raat chaar ghante band raha. Teen baje phone baja, aur subah tak bajta raha.\n\nBaad mein maine use bech diya. Ab neend theek aati hai.\n\nUs raat ek baat seekhi: bana hua, live, aur roz use hone wala, teen alag cheezein hain. Main poochunga ki kal kitne logon ne use kiya.\n\nAur AI bolna ho, to pehle bataiye wo karta kya hai."],"comp":["Nau competitor aaye, nau gaye. Tum kitne din tikoge, bhai?","Ruko ruko, pehle meri suno. Main Bikram.\n\nMeri pehli dukaan chhe mahine mein band hui thi. Saamne wale ne do rupaye sasta bech diya.\n\nBas, khatam! Phir maine Khula Shutter khadi ki, poori retail chain.\n\nNau competitor aaye, nau gaye. Bechi bhi apne daam par.\n\nNau ke naam yaad hain, sunaun? Chhodo, time nahi hai.\n\nTum ye batao: kal main tumhare saamne dukaan khol doon, tumse sasti, to kya karoge? Aur \"hamari quality achhi hai\" mat bolna, bhai.\n\nWo sab bolte hain. Number lao, kahani nahi."],"dil":["Aapne abhi hum bola. Hum matlab kaun? Jaldi, ek naam.","Jaldi se. Main Tanya.\n\nPehli company ek dost ke saath banayi thi, Aadha Aadha Studio. Naam mein hi gadbad thi.\n\nAakhri faisla kiska hoga, ye kahin likha hi nahi. Do saal mein company bhi gayi, dosti bhi.\n\nAchha, wo chhodiye. Phir maine Teesri Kursi banayi, jahan logon ko mol bhaav sikhati thi.\n\nWahan dekha ki sach dabaav mein hi bahar aata hai. Isliye main baat beech mein badal deti hoon, phir laut kar wahi poochti hoon.\n\nEk shabd bhi badla, to mujhe pata chal jaata hai."]};
/* after the first review, one shark says who is still outside */
PR.partner = {"hisaab":"Meri saathi mujhse bhi kam bolti hain. Chuppi se ghabraiyega mat.","cust":"Mere saathi taali bahut bajate hain, beta. Phir achanak chup ho jaate hain.","tech":"Mera saathi aapka dost ban jaayega, boss. Phir bhi poochega.","comp":"Mera saathi chillata nahi. Bas aah bharta hai. Wo aur bura lagta hai.","dil":"Meri saathi se karenge mat boliye. Kiya hai boliye."};
/* a blank mind: the same shark waits once, the question stays */
PR.blank = {"hisaab":"Koi baat nahi. Paani pijiye, main ruki hoon.","cust":"Arre beta, koi jaldi nahi. Aaram se.","tech":"Aaram se, boss. Server bhi kabhi hang hota hai.","comp":"Theek hai bhai, das second le lo. Main ginunga nahi.","dil":"Ruk jaiye. Saans. Ab dobara dekhiye."};
/* the game: the visitor is the shark. Only what stands on GoServe's public site; no figures of the company. */
PR.ours = "Main {by}, GoServe se. Hum ghar jaisi thali banayenge: dal, sabzi, chawal, roti. Order aane par banegi, do kilometre ke andar ki kitchen mein. Ek veg thali 125 rupaye. Shuruaat Patna se. Poochiye.";
PR.dares = [
  ["cust", "Beta, customer ban kar poocho.", ["Main ye kyun mangwaun, jab", "Roz khana ho, to"], "Achha beta. Itne pyaar se poocha, ab {by} bachenge kaise?"],
  ["hisaab", "Ek number maangiye.", ["Ek thali par kitna", "Roz kitni thali"], "Hmm. Likh rahi hoon."],
  ["comp", "Ab competition se darao.", ["Koi badi company yahi kare, to", "Mohalle ka tiffin wala"], "Ruko ruko. Ye to mera sawaal tha."],
];
/* the link from the end of the form. The same words for everybody who waits, so that nobody can find out here who wrote to us. */
PR.wait = {
  wait: ["{by} will read your proposal", "The answer comes here and by email, by the night of {formDay}. The room opens on this page; just look here again."],
  over: ["This gift is over", "New rounds are closed. Thank you for coming."],
};
/* the owner's WhatsApp channel or group. Its link stands in the settings of the server, never here. */
PR.group = ["We'll let you know when Pitch Room opens again, or when we have more apps for you.", "Join our WhatsApp community"];
PR.groupUrl = "https://whatsapp.com/channel/0029VbDXkBe8KMqkBL9c1C2m";   // the Builder Community channel; empty = no button. This file is public.
PR.round3 = false;  // Part One: the third round is switched off, its code stays
PR.goserveSiteIn = "https://justgoserve.in";
PR.five = [
  ["Ye problem kiski hai?", "Ek asli insaan sochiye, \"sab log\" nahi."],
  ["Wo aaj iska kya karte hain?", "Unka aaj ka jugaad hi aapka pehla competitor hai."],
  ["Wo iske paise kyun denge?", "Aaj unka kitna paisa ya waqt ja raha hai, ek number boliye."],
  ["Koi badi company kal yahi shuru kare, to?", "Log phir bhi aapke paas kyun rukenge?"],
  ["Is hafte 500 rupaye mein kya test karenge?", "Ek chhota kadam, poora plan nahi."],
];
PR.fiveEnd = "Start with the question where you got stuck. And is there a friend who tells their idea at every cup of tea? Send this page to them too; the form is open until {formEn}.";
const askJoin = "Send me a connection request on LinkedIn" + (PR.linkedin ? ": " + PR.linkedin : ".");
PR.reply = {
  other: ["Pitch Room: two more lines needed, {name}", `Hello {name},

Thank you for filling the Pitch Room form.

Your room is not open yet because I could not tell from one line what your proposal is and who it is for. Please reply to this email with two lines. It does not have to be a startup: a shop, a class, a channel, a side project, or just an idea is fine too.

I will read it again. If your reply comes by {formEn}, the room can open in this gift.

It would be good to connect with you too. ${askJoin}`],
  investor: ["Thank you {name} for joining Pitch Room", `Hello {name},

Thank you for filling the Pitch Room form. Here founders and people with startup ideas practise in front of AI sharks, before meeting a real investor.

If you would like to see a round yourself, reply "yes" to this email by {formEn}. I will open a room for you, free, until {endDay}.

One thing I would like to know: where do founders get stuck the most in front of you? One line is enough; I will read it.

One thing first: I do not show anyone's pitch, answers or score to anyone else.

It would be good to connect with you too. ${askJoin}`],
  founder: ["Pitch Room: two more lines needed, {name}", `Hello {name},

Thank you for filling the Pitch Room form.

Your room is not open yet because I could not tell from one line what you are building and who it is for. Please reply to this email with two lines: what you are building and whose problem it is. If it is a website or app, include its link too.

I will read it again. If your reply comes by {formEn}, the room can open in this gift. If the link does not arrive by the night of {formDay}, the room did not open this time.

It would be good to connect with you too. ${askJoin}`],
  idea: ["Pitch Room: two more lines needed, {name}", `Hello {name},

Thank you for writing your startup idea.

Your room is not open yet because I could not tell from one line what the idea is and who it is for. Please reply to this email with two lines: what you want to build and whose problem it is. A rough idea is fine too.

I will read it again. If your reply comes by {formEn}, the room can open in this gift. If the link does not arrive by the night of {formDay}, the room did not open this time.

It would be good to connect with you too. ${askJoin}`],
};
/* other answers that the owner can pick on the card */
const five = "The 5 questions that opened after the form are yours too.", try5 = five + " Try them in front of someone who has this problem.", thanks = "Thank you {name} for coming to Pitch Room";
const full = (first, what, en) => [thanks, `Hello {name},

${first}

All the rooms I could open this time are already open, so I cannot open your room now. This is not a decision about your ${what}. ${try5}

It would be good to connect with you too. ${askJoin}`];
PR.more = {
  no: ["A short no", { all: [thanks, `Hello {name},

Thank you for filling the Pitch Room form.

I read your form. I am not opening a room for you this time.

The 5 questions that opened after the form are yours too.

If I misunderstood something, reply to this email with one line. I will read it.`] }],
  full: ["All rooms are full", { idea: full("Thank you for writing your startup idea.", "idea", "idea"), founder: full("Thank you for filling the Pitch Room form.", "startup", "startup") }],
  broken: ["Technical problem", { all: ["Pitch Room: your room is not opening right now", `Hello {name},

I read your form, and your room was to open. But a technical problem happened on my side, so I cannot open the room right now.

The mistake is mine, not your startup's or idea's. If it is fixed by {endDay}, your link will come to this email. If not, the room will not open this time, and I am sorry about that.

${try5}`] }],
};
PR.usual = { founder: "Ask for two more lines", idea: "Ask for two more lines", investor: "Investor email", other: "Ask for two more lines" };
/* the partners have come: from the server, once */
const meet = (m) => { if (!m || CAST[Object.keys(m.cast)[0]]) return; for (const [id, [first, o]] of Object.entries(m.cast)) addShark(id, first, o); for (const k in m.sides) PR.sides[k][1].push(m.sides[k]); for (const k of ["lines", "role", "blank", "intro"]) Object.assign(PR[k], m[k]); PR.dares.push(...m.dares); };
