// golden v0, 11 Dec 2026, made up. A2-S10: the written test set for the reason sorter.
// Made-up rows, written without reading the keyword file. Real rows replace them in A2-S23. Never change a row to fit a rule.
import type { StopActor, StopCode } from "../stopReason";

export type ReasonScript = "en" | "hi-Latn" | "hi-Deva";
export type ReasonGoldenRow = { words: string; actor: StopActor; code: StopCode; script: ReasonScript; hard: boolean; madeUp: boolean };

type Two = readonly [string, string];
const rows = (actor: StopActor, code: StopCode, en: Two, hiLatn: Two, hiDeva: Two): ReasonGoldenRow[] => [
  ...en.map((words) => ({ words, actor, code, script: "en" as const, hard: false, madeUp: true })),
  ...hiLatn.map((words) => ({ words, actor, code, script: "hi-Latn" as const, hard: false, madeUp: true })),
  ...hiDeva.map((words) => ({ words, actor, code, script: "hi-Deva" as const, hard: false, madeUp: true })),
];
const hard = (words: string, actor: StopActor, code: StopCode, script: ReasonScript): ReasonGoldenRow => ({ words, actor, code, script, hard: true, madeUp: true });
const junk = (words: string, actor: StopActor, script: ReasonScript): ReasonGoldenRow => ({ words, actor, code: "unknown", script, hard: false, madeUp: true });

export const STOP_REASON_GOLDEN: readonly ReasonGoldenRow[] = Object.freeze([
  // customer
  ...rows("customer", "ordered_by_mistake", ["I placed this order by mistake", "Ordered the wrong thing, sorry"], ["galti se order ho gaya", "galat order daal diya"], ["गलती से ऑर्डर हो गया", "गलत ऑर्डर कर दिया"]),
  ...rows("customer", "too_slow", ["It is taking too long", "Order is very late, cancel please"], ["bahut der ho gayi", "itna time lag raha hai"], ["बहुत देर हो गई", "खाना आने में बहुत समय लग रहा है"]),
  ...rows("customer", "changed_mind", ["I changed my mind", "Don't want it anymore"], ["ab nahi chahiye", "plan change ho gaya, mann badal gaya"], ["अब नहीं चाहिए", "मेरा मन बदल गया"]),
  // kitchen
  ...rows("kitchen", "dish_finished", ["Paneer is sold out", "Dal is finished for today"], ["paneer khatam ho gaya", "roti khatam hai aaj"], ["पनीर ख़त्म हो गया", "आज दाल खत्म है"]),
  ...rows("kitchen", "too_busy", ["Too many orders right now", "Kitchen is very busy, cannot take"], ["bahut order aa gaye hai", "abhi rush bahut hai"], ["बहुत ऑर्डर हैं अभी", "किचन बहुत व्यस्त है"]),
  ...rows("kitchen", "closing", ["We are closing now", "Kitchen closed for the day"], ["kitchen band ho raha hai", "aaj jaldi band kar rahe"], ["किचन बंद हो रहा है", "आज जल्दी बंद है"]),
  ...rows("kitchen", "kitchen_problem", ["Gas cylinder is empty", "No power in the kitchen"], ["bijli chali gayi", "staff nahi aaya aaj"], ["गैस सिलेंडर नहीं है", "बिजली नहीं है"]),
  // admin
  ...rows("admin", "customer_asked", ["Customer asked to cancel", "Customer called and wants to cancel"], ["customer ne cancel bola", "customer ne phone karke mana kiya"], ["ग्राहक ने रद्द करने को कहा", "ग्राहक ने फोन करके मना किया"]),
  ...rows("admin", "kitchen_cannot_cook", ["Kitchen cannot make this order", "Kitchen can not prepare it"], ["kitchen nahi bana payega", "kitchen ne mana kar diya"], ["किचन नहीं बना सकता", "किचन ने मना कर दिया"]),
  ...rows("admin", "no_rider", ["No rider available", "No delivery boy free"], ["koi rider nahi mila", "rider nahi hai abhi"], ["कोई राइडर नहीं मिला", "राइडर नहीं है"]),
  ...rows("admin", "not_a_real_order", ["This was a test order", "Fake order, cancel it"], ["ye test order tha", "nakli order hai"], ["यह टेस्ट ऑर्डर था", "नकली ऑर्डर है"]),
  // rider
  ...rows("rider", "refused_at_door", ["Customer refused to take the order", "Customer denied the food at the door"], ["customer ne lene se mana kar diya", "customer ne order nahi liya"], ["ग्राहक ने लेने से मना कर दिया", "ग्राहक ने खाना नहीं लिया"]),
  ...rows("rider", "not_at_home", ["Nobody came to the door", "Customer not at home, door locked"], ["ghar pe koi nahi hai", "customer ghar par nahi tha"], ["घर पर कोई नहीं था", "दरवाज़ा किसी ने नहीं खोला"]),
  ...rows("rider", "address_not_found", ["Could not find the address", "Wrong address given"], ["address nahi mila", "location galat thi"], ["पता नहीं मिला", "सही पता नहीं मिल रहा"]),
  // junk: no reason in the words
  junk("ok", "customer", "en"),
  junk("ok ok ok ok", "kitchen", "en"),
  junk(".....", "rider", "en"),
  junk("test", "customer", "en"),
  junk("hmm", "kitchen", "hi-Latn"),
  junk("acha", "admin", "hi-Latn"),
  junk("theek hai", "rider", "hi-Latn"),
  junk("ठीक है", "customer", "hi-Deva"),
  junk("हम्म", "kitchen", "hi-Deva"),
  junk("अच्छा", "rider", "hi-Deva"),
  // A2-S29: hard rows. A "not", two reasons in one line, or a spelling slip. Coded as a careful person would; "unknown" when no one could tell.
  hard("Paneer is not finished, the gas is off", "kitchen", "kitchen_problem", "en"),
  hard("Not busy at all, but no power since noon", "kitchen", "kitchen_problem", "en"),
  hard("Too many orders and the dal is also over", "kitchen", "unknown", "en"),
  hard("kichen bizy, cant take", "kitchen", "too_busy", "en"),
  hard("I did not order this, my son pressed it", "customer", "ordered_by_mistake", "en"),
  hard("Not late, I just dont want it now", "customer", "changed_mind", "en"),
  hard("its takin forevr", "customer", "too_slow", "en"),
  hard("Customer was home but said no to the food", "rider", "refused_at_door", "en"),
  hard("adress wrng, could not reach", "rider", "address_not_found", "en"),
  hard("No rider, and the customer also called to cancel", "admin", "unknown", "en"),
  hard("Not a test, the customer wants it cancelled", "admin", "customer_asked", "en"),
  hard("Paneer hai, par gas khatam ho gayi", "kitchen", "kitchen_problem", "hi-Latn"),
  hard("Paneer khatam nahi hua, gas band hai", "kitchen", "kitchen_problem", "hi-Latn"),
  hard("roti khtm ho gyi", "kitchen", "dish_finished", "hi-Latn"),
  hard("rush nahi hai, bas aaj jaldi band kar rahe", "kitchen", "closing", "hi-Latn"),
  hard("der bhi ho gayi aur mann bhi badal gaya", "customer", "unknown", "hi-Latn"),
  hard("galti se nahi, soch samajh ke cancel kiya, ab nahi chahiye", "customer", "changed_mind", "hi-Latn"),
  hard("bht late ho gya", "customer", "too_slow", "hi-Latn"),
  hard("ghar pe tha, par lene se mana kar diya", "rider", "refused_at_door", "hi-Latn"),
  hard("darwaza band, phone bhi nahi utha raha", "rider", "not_at_home", "hi-Latn"),
  hard("rider mil gaya tha, par kitchen nahi bana payega", "admin", "kitchen_cannot_cook", "hi-Latn"),
  hard("ordr nakli lag raha", "admin", "not_a_real_order", "hi-Latn"),
  hard("पनीर खत्म नहीं हुआ, गैस बंद है", "kitchen", "kitchen_problem", "hi-Deva"),
  hard("बिजी नहीं हैं, बस आज जल्दी बंद कर रहे", "kitchen", "closing", "hi-Deva"),
  hard("दाल ख़तम", "kitchen", "dish_finished", "hi-Deva"),
  hard("बहुत ऑर्डर हैं और गैस भी नहीं है", "kitchen", "unknown", "hi-Deva"),
  hard("गलती से नहीं किया, बस अब नहीं चाहिए", "customer", "changed_mind", "hi-Deva"),
  hard("बहोत देर हो गयी", "customer", "too_slow", "hi-Deva"),
  hard("ग्राहक घर पर था पर खाना नहीं लिया", "rider", "refused_at_door", "hi-Deva"),
  hard("पता सही था पर कोई दरवाज़ा नहीं खोला", "rider", "not_at_home", "hi-Deva"),
  hard("राइडर है, पर ग्राहक ने फोन करके मना किया", "admin", "customer_asked", "hi-Deva"),
  hard("टेस्ट नहीं है, किचन ने मना कर दिया", "admin", "kitchen_cannot_cook", "hi-Deva"),
  hard("गड़बड़ है", "rider", "unknown", "hi-Deva"),
]);
