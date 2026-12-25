if (/\.in$/.test(location.hostname)) location.replace("https://" + location.hostname.replace(/\.in$/, ".com") + location.pathname + location.hash);   // one address only
/* the name, the person, the server address and every word people get after the form. Change them here only.
   {name} {city} {email} {by} are filled in, and so are the dates {form} {formDay} {formEnglish} {end} {endDay} {last}. linkedin: the owner's own profile address; while it is empty, no button shows. */
window.PR = { name: "Pitch Room", by: "Satvik", linkedin: "", goserveSite: "https://justgoserve.com", api: "https://vpuumnslnionplrxmqlf.supabase.co/functions/v1/pitch-room", site: "https://innovate.justgoserve.com/pitch-room", opens: "2026-12-28T17:00:00+05:30", formEnds: "2026-12-29T20:00:00+05:30", ends: "2026-12-30T10:00:00+05:30" };   // the two ends stand here only until the server has said its own. opens: the latest hour at which the form opens for the first time
PR.after = {
  founder: ["{by} aapki request khud padhenge. Room khula to aapka link {formDay} ki raat tak {email} par aayega. Spam bhi dekh lijiye. Har room nahi khul paata, par na khule to bhi jawab aayega. Tab tak, ye 5 sawaal zor se bol kar dekhiye."],
  idea: ["Abhi launch nahi hua, koi baat nahi. {by} aapka idea khud padhenge. Room khula to aapka link {formDay} ki raat tak {email} par aayega. Spam bhi dekh lijiye. Har room nahi khul paata, par na khule to bhi jawab aayega. Tab tak, ye 5 sawaal apne idea par zor se bol kar dekhiye."],
  investor: ["{by} aapki request khud padhenge. Ek baat wo zaroor jaanna chahenge: founders aapke saamne sabse zyada kahan atakte hain?"],
  other: ["Achha laga ki aap aaye. Practice room abhi founders aur startup idea walon ke liye hai, isliye uska link nahi aayega. Par ye 5 sawaal aapke liye hain. Kisi bhi idea par aazmaiye, apna ho ya dost ka."],
  join: "Aur aapse judna achha lagega.",
};
PR.investors = "Aapki dilchaspi note ho gayi. Abhi koi investor tay nahi hai, isliye iska intezaar mat kijiye. Kabhi mauka bana bhi, to wo sabke liye nahi hoga. Aapse poochhe bina aapka idea kisi investor ko nahi dikhaya jaayega.";
PR.goserve = { patna: "GoServe Patna mein order lena shuru karega, to aapko ek email aayega.", else: "GoServe abhi Patna ki taiyari mein hai. Kabhi {city} aaya, to aapko email karenge." };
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
  other: ["Shukriya {name}, Pitch Room mein aane ke liye", `Namaste {name},

Pitch Room ka form bharne ke liye shukriya.

Practice room abhi founders aur startup idea walon ke liye hai, isliye uska link nahi bhej raha hoon. Par aapse judna mujhe achha lagega. ${askJoin}

Agar mann mein koi idea hai, chhota ya adhoora bhi, to isi mail par ek line mein likh dijiye. Aur jis din kuch shuru karein, mujhe zaroor bataiye. Main padhunga.`],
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
PR.usual = { founder: "Do line aur maango", idea: "Do line aur maango", investor: "Investor ka mail", other: "Shukriya, room nahi" };
