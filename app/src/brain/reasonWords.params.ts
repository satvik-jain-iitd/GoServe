// A2-S25: the keywords of the reason sorter (A2-S07). English, Hinglish and Devanagari for each code a person can pick.
// Each keyword is already in the sorter's normal form. A change of any word is a new version number.
// Do not tune these to the golden set here; that is A2-S13.
import type { StopCode } from "./stopReason";

export type ReasonWordList = Readonly<{ en: readonly string[]; hiLatn: readonly string[]; hiDeva: readonly string[] }>;
// ponytail: written by hand until F2's Params type lands; then `Params & Readonly<{ words: ... }>`.
export type ReasonWordsParams = Readonly<{ version: string; words: Readonly<Partial<Record<StopCode, ReasonWordList>>> }>;

const w = (en: string[], hiLatn: string[], hiDeva: string[]): ReasonWordList => Object.freeze({ en: Object.freeze(en), hiLatn: Object.freeze(hiLatn), hiDeva: Object.freeze(hiDeva) });

export const REASON_WORDS_PARAMS: ReasonWordsParams = Object.freeze({
  version: "reason_words@1",
  words: Object.freeze({
    // customer
    ordered_by_mistake: w(["by mistake", "mistake", "wrong order"], ["galti", "galti se"], ["गलती", "ग़लती"]),
    too_slow: w(["too long", "taking long", "slow", "late"], ["der", "bahut der", "late ho"], ["देर", "देरी"]),
    changed_mind: w(["changed my mind", "change of mind", "dont want", "do not want"], ["mann badal", "nahi chahiye"], ["मन बदल", "नहीं चाहिए"]),
    // kitchen
    dish_finished: w(["sold out", "finished", "out of stock"], ["khatam", "khtm"], ["खत्म", "ख़त्म"]),
    too_busy: w(["too many orders", "busy", "rush"], ["bahut order", "bahut orders"], ["बहुत ऑर्डर", "व्यस्त"]),
    closing: w(["closing", "closed"], ["band", "band ho"], ["बंद"]),
    kitchen_problem: w(["gas", "power", "staff"], ["bijli", "light nahi"], ["गैस", "बिजली"]),
    // admin
    customer_asked: w(["customer asked", "customer wants", "customer called"], ["customer ne bola", "customer ne kaha"], ["ग्राहक ने"]),
    kitchen_cannot_cook: w(["kitchen cannot", "kitchen can not", "kitchen declined"], ["kitchen nahi bana", "kitchen mana"], ["किचन नहीं"]),
    no_rider: w(["no rider", "rider not available", "no delivery boy"], ["rider nahi", "koi rider nahi"], ["राइडर नहीं"]),
    not_a_real_order: w(["test order", "fake", "test"], ["nakli", "jhootha order"], ["नकली", "टेस्ट"]),
    // rider
    refused_at_door: w(["refused", "did not take", "denied"], ["mana kar", "mana kiya", "nahi liya"], ["मना"]),
    not_at_home: w(["not at home", "nobody", "no one", "door locked"], ["ghar par nahi", "ghar pe nahi", "koi nahi"], ["घर पर नहीं", "कोई नहीं"]),
    address_not_found: w(["address not found", "wrong address", "could not find"], ["address nahi mila", "pata nahi mila", "location galat"], ["पता नहीं मिला"]),
  }),
});
