if (/\.in$/.test(location.hostname)) location.replace("https://" + location.hostname.replace(/\.in$/, ".com") + location.pathname + location.hash);   // one address only
/* the name, the person, the server address and every word people get after the form. Change them here only.
   {name} {city} {email} {by} are filled in, and so are the dates {form} {formDay} {formEnglish} {end} {endDay} {last} {gone}. gone: the day by which everything is deleted, said everywhere; the database deletes on its own wipe_at, which has to come before it. linkedin: the owner's own profile address; while it is empty, no button shows. */
window.PR = { name: "Pitch Room", by: "Satvik", linkedin: "", goserveSite: "https://justgoserve.com", api: "https://vpuumnslnionplrxmqlf.supabase.co/functions/v1/pitch-room", site: "https://innovate.justgoserve.com/pitch-room", opens: "2026-12-28T17:00:00+05:30", formEnds: "2026-12-29T20:00:00+05:30", ends: "2026-12-30T10:00:00+05:30", gone: "2 January 2027" };   // the two ends stand here only until the server has said its own. opens: the latest hour at which the form opens for the first time
const got = "{by} aapka proposal khud padhenge. Jawab yahin milega, {formDay} ki raat tak. Ye link sirf aapka hai. Kal isi se wapas aaiye.", till = "Tab tak, ye 5 sawaal kisi bhi idea par kaam aate hain. Zor se bol kar dekhiye.";
PR.after = { founder: [got, till], idea: [got, till], other: [got, till], investor: [got, "Ek baat {by} zaroor jaanna chahenge: founders aapke saamne sabse zyada kahan atakte hain?"], join: "Aur aapse judna achha lagega." };
PR.investors = "Aapki dilchaspi note ho gayi. Abhi koi investor tay nahi hai, isliye iska intezaar mat kijiye. Kabhi mauka bana bhi, to wo sabke liye nahi hoga. Aapse poochhe bina aapka idea kisi investor ko nahi dikhaya jaayega.";
PR.goserve = { patna: "GoServe Patna mein order lena shuru karega, to aapko ek email aayega.", else: "GoServe abhi Patna ki taiyari mein hai. Kabhi {city} aaya, to aapko email karenge." };
/* the five families, two sharks in each, and one line for each shark when the cards turn */
PR.sides = { money: ["Tijori", ["hisaab", "paisa"], "Rupaya kahan ruka, kahan gaya, dekh lete hain."], customer: ["Grahak ke Jasoos", ["cust", "sale"], "Dost aur asli customer ka farak pakad lete hain."], work: ["Mistri", ["tech", "rider"], "Bana hai ya sirf bola hai, samajh jaate hain."], market: ["Doorbeen", ["comp", "innov"], "Jo competitor aapko nahi dikha, inhe dikhta hai."], team: ["Nabz", ["dil", "grow"], "Kaun kar raha hai, kitna hua, nabz se bata dete hain."] };
PR.lines = { hisaab: "Ek order ka hisaab, abhi.", tech: "Boss, demo dikhao.", innov: "Achha hai. Achha to sab ka hota hai.", comp: "Number bolo, kahani nahi.", paisa: "Mera ek rupya. Kab, kitna?", cust: "Ghabrao mat beta. Bas ek chhota sa sawaal.", rider: "Main aapki taraf hoon, yaar. Sawaal phir bhi aayega.", dil: "Jaldi. Ek naam. Achha, wo chhodo.", sale: "Arre wah! Ab bataiye, ye bikega kaise?", grow: "Jald hi? Ye kaunsi tareekh hai?" };
/* after the first review, one shark says who is still outside */
PR.partner = { hisaab: "Meri saathi mujhse bhi kam bolti hain. Chuppi se ghabraiyega mat.", paisa: "Meri saathi calculator nahi rakhti. Zaroorat nahi padti.", cust: "Mere saathi taali bahut bajate hain, beta. Phir achanak chup ho jaate hain.", sale: "Meri saathi itne pyaar se poochti hain ki pata hi nahi chalta kab phans gaye.", tech: "Mera saathi aapka dost ban jaayega, boss. Phir bhi poochega.", rider: "Mera saathi demo maangega, yaar. Taiyar rehna.", comp: "Mera saathi chillata nahi. Bas aah bharta hai. Wo aur bura lagta hai.", innov: "Mera saathi zor se bolta hai, dost. Sawaal suniye, awaaz nahi.", dil: "Meri saathi se karenge mat boliye. Kiya hai boliye.", grow: "Meri saathi baat badalti hai. Phir usi baat par lautti hai." };
/* a blank mind: the same shark waits once, the question stays */
PR.blank = { hisaab: "Koi baat nahi. Paani pijiye, main ruki hoon.", tech: "Aaram se, boss. Server bhi kabhi hang hota hai.", innov: "Hota hai, dost. Ek saans lijiye.", comp: "Theek hai bhai, das second le lo. Main ginunga nahi.", paisa: "Waqt lijiye.", cust: "Arre beta, koi jaldi nahi. Aaram se.", rider: "Koi na yaar, sabke saath hota hai. Main yahin hoon.", dil: "Ruk jaiye. Saans. Ab dobara dekhiye.", sale: "Stage par mera bhi hua hai. Aaram se.", grow: "Koi baat nahi. Ye calendar mein nahi likhungi." };
/* the game: the visitor is the shark. Only what stands on GoServe's public site; no figures of the company. */
PR.ours = "Main {by}, GoServe se. Hum ghar jaisi thali banayenge: dal, sabzi, chawal, roti. Order aane par banegi, do kilometre ke andar ki kitchen mein. Ek veg thali 125 rupaye. Shuruaat Patna se. Poochiye.";
PR.dares = [
  ["cust", "Beta, customer ban kar poocho.", ["Main ye kyun mangwaun, jab", "Roz khana ho, to"], "Achha beta. Itne pyaar se poocha, ab {by} bachenge kaise?"],
  ["hisaab", "Ek number maangiye.", ["Ek thali par kitna", "Roz kitni thali"], "Hmm. Likh rahi hoon."],
  ["comp", "Ab competition se darao.", ["Koi badi company yahi kare, to", "Mohalle ka tiffin wala"], "Ruko ruko. Ye to mera sawaal tha."],
  ["grow", "Poochiye, aaj tak kiya kya hai.", ["Ab tak sach mein kya", "Sabse mushkil kaam jo"], "Haan. Ab {by} calendar kholenge."],
  ["rider", "Aakhri wala, yaar. Jo {by} sunna nahi chahte.", ["{by}, sach bataiye", "Jis din barish ho"], "Bas yaar, ab koi {by} ko paani pilao."],
];
/* the link from the end of the form. The same words for everybody who waits, so that nobody can find out here who wrote to us. */
PR.wait = {
  wait: ["{by} aapka proposal padhne wale hain", "Jawab yahan aur email par, {formDay} ki raat tak. Room isi page par khulega, bas yahin dobara dekh lijiye."],
  over: ["Ye gift khatam ho gaya", "Naye round band ho chuke hain. Aane ke liye shukriya."],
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
PR.fiveEnd = "Jis sawaal par aap ruke, shuruaat wahin se kijiye. Aur koi dost hai jo har chai par apna idea sunata hai? Ye page use bhi bhej dijiye, form {form} tak khula hai.";
const askJoin = "LinkedIn par request bhej dijiye" + (PR.linkedin ? ": " + PR.linkedin : ".");
PR.reply = {
  other: ["Pitch Room: do line aur chahiye, {name}", `Namaste {name},

Pitch Room ka form bharne ke liye shukriya.

Aapka room abhi nahi khola hai, kyunki ek line se main nahi samajh paya ki aapka proposal kya hai aur kiske liye. Isi mail par do line likh dijiye. Startup hona zaroori nahi: dukaan, class, channel, side kaam, ya bas ek idea bhi chalega.

Main dobara dekhunga. Jawab {form} tak aa jaye, to room isi gift mein khul sakta hai.

Aapse judna bhi mujhe achha lagega. ${askJoin}

In English: I could not tell yet what your proposal is. Please reply with two lines: what is it, and who is it for? A rough idea is fine. Until {formEnglish}.`],
  investor: ["Shukriya {name}, Pitch Room mein aane ke liye", `Namaste {name},

Pitch Room ka form bharne ke liye shukriya. Yahan founders aur startup idea wale log AI sharks ke saamne practice karte hain, asli investor se milne se pehle.

Khud ek round dekhna chahein, to {form} tak isi mail par "haan" likh dijiye. Main aapke liye room khol dunga, free, {endDay} tak.

Ek baat jaanna chahta hoon: founders aapke saamne sabse zyada kahan atakte hain? Ek line kaafi hai, main padhunga.

Ek baat pehle hi: kisi ki pitch, jawab ya score main kisi ko nahi dikhata.

Aapse judna mujhe achha lagega. ${askJoin}`],
  founder: ["Pitch Room: do line aur chahiye, {name}", `Namaste {name},

Pitch Room ka form bharne ke liye shukriya.

Aapka room abhi nahi khola hai, kyunki ek line se main nahi samajh paya ki aap kya bana rahe hain aur kiske liye. Isi mail par do line likh dijiye: kya bana rahe hain, aur ye kiski problem hai. Website ya app ho to uska link bhi.

Main dobara dekhunga. Jawab {form} tak aa jaye, to room isi gift mein khul sakta hai. {formDay} ki raat tak link na aaye, to is baar room nahi khul paya.

Aapse judna bhi mujhe achha lagega. ${askJoin}

In English: I could not tell yet what you are building. Please reply with two lines: what is it, and whose problem is it? A link to your website or app helps too. Until {formEnglish}.`],
  idea: ["Pitch Room: do line aur chahiye, {name}", `Namaste {name},

Apna startup idea likhne ke liye shukriya.

Aapka room abhi nahi khola hai, kyunki ek line se main nahi samajh paya ki idea kya hai aur kiske liye. Isi mail par do line likh dijiye: kya banana chahte hain, aur ye kiski problem hai. Kachcha idea bhi chalega.

Main dobara dekhunga. Jawab {form} tak aa jaye, to room isi gift mein khul sakta hai. {formDay} ki raat tak link na aaye, to is baar room nahi khul paya.

Aapse judna bhi mujhe achha lagega. ${askJoin}

In English: I could not tell yet what you want to build. Please reply with two lines: what is it, and whose problem is it? A rough idea is fine. Until {formEnglish}.`],
};
/* other answers that the owner can pick on the card */
const five = "Form ke baad jo 5 sawaal khule the, wo aapke hi hain.", try5 = five + " Unhe kisi aise insaan ke saamne aazmaiye jiski ye problem hai.", thanks = "Shukriya {name}, Pitch Room mein aane ke liye";
const full = (first, what, en) => [thanks, `Namaste {name},

${first}

Is baar jitne room khul sakte the, sab khul chuke hain, isliye aapka room nahi khol pa raha hoon. Ye aapke ${what} par faisla nahi hai. ${try5}

Aapse judna bhi mujhe achha lagega. ${askJoin}

In English: all the rooms I could open are taken, so I can't open one for you this time. That says nothing about your ${en}.`];
PR.more = {
  no: ["Chhoti na", { all: [thanks, `Namaste {name},

Pitch Room ka form bharne ke liye shukriya.

Maine aapka form padha. Is baar main aapka room nahi khol raha hoon.

Form ke baad jo 5 sawaal khule the, wo aapke hi hain.

Mujhse samajhne mein galti hui ho, to isi mail par ek line likh dijiye. Main padhunga.

In English: I read your form, and I'm not opening a room for you this time. If I got something wrong, reply with one line and I'll read it.`] }],
  full: ["Saare room bhar gaye", { idea: full("Apna startup idea likhne ke liye shukriya.", "idea", "idea"), founder: full("Pitch Room ka form bharne ke liye shukriya.", "startup", "startup") }],
  broken: ["Technical dikkat", { all: ["Pitch Room: aapka room abhi nahi khul pa raha", `Namaste {name},

Maine aapka form padha, aur aapka room khulna tha. Par meri taraf se ek technical dikkat aa gayi hai, isliye abhi room nahi khol pa raha hoon.

Galti meri hai, aapke startup ya idea ki nahi. {endDay} tak theek ho gaya, to aapka link isi mail par aayega. Nahi hua, to is baar room nahi khul payega, aur iske liye maafi chahta hoon.

${try5}

In English: something broke on my side, so I can't open your room right now. It says nothing about your startup or idea. If it works again by {endDay}, your link comes to this address.`] }],
};
PR.usual = { founder: "Do line aur maango", idea: "Do line aur maango", investor: "Investor ka mail", other: "Do line aur maango" };
