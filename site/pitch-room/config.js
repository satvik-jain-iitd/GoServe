if (/\.in$/.test(location.hostname)) location.replace("https://" + location.hostname.replace(/\.in$/, ".com") + location.pathname + location.hash);   // one address only
/* the name, the person, the server address and every word people get after the form. Change them here only.
   {name} {city} {email} {by} are filled in, and so are the dates {form} {formDay} {formEnglish} {formEn} {end} {endDay} {endEn} {last} {lastEn} {gone}. gone: the day by which everything is deleted, said everywhere; the database deletes on its own wipe_at, which has to come before it. linkedin: the owner's own profile address; while it is empty, no button shows. */
window.PR = { name: "Pitch Room", by: "Satvik", linkedin: "", goserveSite: "https://justgoserve.com", api: "https://tmxyizmkpwwfyazvrfhw.supabase.co/functions/v1/pitch-room", site: "https://innovate.justgoserve.com/pitch-room", formEnds: "2026-12-29T20:00:00+05:30", ends: "2026-12-30T10:00:00+05:30", gone: "2 January 2027" };   // the two ends stand here only until the server has said its own.
const got = "{by} will read your proposal himself. The answer comes here, by the night of {formDay}. This link is only yours. Come back with it tomorrow.", till = "Until then, these 5 questions work for any idea. Try saying them out loud.";
PR.after = { founder: [got, till], idea: [got, till], other: [got, till], investor: [got, "One thing {by} will want to know: where do founders get stuck the most in front of you?"], join: "And it would be good to connect with you too." };
PR.investors = "Your interest is noted. There is no investor fixed yet, so do not wait for it. If a chance comes, it will not be for everyone. Your idea will not be shown to any investor without asking you.";
PR.goserve = { patna: "GoServe will send you an email when it starts taking orders in Patna.", else: "GoServe is being prepared in Patna right now. If it comes to {city}, we will email you." };
/* the five sharks of round 1, one from each family. Their partners, who come in round 2, are not here on purpose: the server sends them when a person gets there. */
PR.sides = {"money":["The Vault",["hisaab"],"Checks where the money stopped and where it went."],"customer":["The Customer Detective",["cust"],"Spots the difference between a friend and a real customer."],"work":["The Maker",["tech"],"Tells whether it is built or only said."],"market":["The Telescope",["comp"],"Sees the competitor you cannot see."],"team":["The Pulse",["dil"],"Tells from the pulse who is doing the work and how much is done."]};
PR.lines = {"hisaab":"The maths of one order, right now.","cust":"Don't worry, dear. Just one small question.","tech":"Boss, show me the demo.","comp":"Give me the number, not the story.","dil":"Quickly. One name. Fine, forget it."};
PR.role = {"hisaab":"one customer's numbers","cust":"customer","tech":"technology","comp":"competition","dil":"founder and deal"};
/* who they are, in their own words. Invented, like the companies in it. */
PR.intro = {"hisaab":["Story later. First show me the maths of one order.","I am Nirupama. Twenty years ago I opened a bakery, Paune Nau Bakery. There was a crowd every day. The money never stayed. In the third year I locked it up. Then I became a finance head, and I wrote the final accounts for three loss-making companies. All three had the same mistake: nobody had done the maths of one order. So I start there. Hundred rupees came in; where did it go? And one more thing. Say a different number twice, and my red pen stops."],"cust":["Fine, dear, everyone praised it. But who paid, and who came back?","Come, dear, sit, drink some water. I am Sudha. I started making spices in my own kitchen and named it Dobara Masale. The neighbours said, wow, what a smell! But nobody came back to buy again. That is when I understood, dear: praise is free. I changed the taste, and one day a sister came to buy a second packet. I cried. Even today I answer the customer's phone myself. I will ask you only one name: who paid? Do not call friends' praise a customer, dear. It hurts me."],"tech":["Boss, built, live, and used every day. Three different things.","I am Zubin. I built payment systems for twenty years, boss. One was my own, Athanni Switch, for small shops. In the demo it was perfectly smooth. Then on Diwali night it stayed down for four hours. The phone rang at three in the morning, and kept ringing till morning. I sold it later. I sleep properly now. That night I learned one thing: built, live, and used every day are three different things. I will ask how many people used it yesterday. And if you say AI, first tell me what it does."],"comp":["Nine competitors came, nine went. How many days will you last, brother?","Wait, wait, listen to me first. I am Bikram. My first shop closed in six months. The shop opposite sold two rupees cheaper. That was it, finished! Then I started Khula Shutter, a full retail chain. Nine competitors came, nine went. I sold at my own price too. I remember the names of all nine; should I tell you? Forget it, no time. You tell me this: if tomorrow I open a shop in front of yours, cheaper than you, what will you do? And do not say \"our quality is good\", brother. Everyone says that. Bring the number, not the story."],"dil":["You just said 'we'. We means who? Quickly, one name.","Quickly. I am Tanya. I built my first company with a friend, Aadha Aadha Studio. The mistake was in the name itself. Who would have the final say was never written anywhere. In two years both the company and the friendship were gone. Okay, leave that. Then I built Teesri Kursi, where I taught people to bargain. There I saw that the truth comes out only under pressure. So I change the subject in the middle, then come back and ask the same thing again. If even one word changes, I know."]};
/* after the first review, one shark says who is still outside */
PR.partner = {"hisaab":"My partner speaks even less than I do. Do not be scared of silence.","cust":"My partner claps a lot, dear. Then suddenly goes quiet.","tech":"My partner will become your friend, boss. He will still ask.","comp":"My partner does not shout. He just sighs. That feels worse.","dil":"Do not say 'will do' to my partner. Say 'have done'."};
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
PR.group = ["Join our WhatsApp community. We'll let you know when Pitch Room opens again, or when we have more apps for you.", "Follow on WhatsApp"];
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
