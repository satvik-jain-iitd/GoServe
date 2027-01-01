// Stories 1129 and 1563: the words of the co-founder's letter, kept in one place. The screen (NoKitchen.tsx) and the shared text are both made from this list,
// so they cannot drift apart. The promise is always there (CR-0093, owner, 24 Dec 2026): with the early friend offer on, the stored row holds it (offerPaise) and the
// letter names the amount; with it off, the promise is the message itself. So the words are always true.
export const SITE = "https://justgoserve.com/";
export const KICKER = "A letter from co-founder Satvik Jain";
export const TITLE = ["You found us early.", "Thank you."];
export const RULE = "At GoServe we have one rule.";
export const MOTTO = ["Pahle banda, phir dhanda.", "People first, business after."];
export const SIGN = "Satvik";

/** The paragraphs before the rule. `off` is the bold part of the promise: "₹100 off", or "we will message you first" when the offer is off. */
export function letterParas(place: string, offerPaise: number | null) {
  const off = offerPaise ? `₹${Math.round(offerPaise / 100)} off` : "we will message you first";
  return { off, paras: [
    `We don't reach ${place} yet. I am sorry you came all this way for nothing today.`,
    "We are a small, new kitchen, and we are growing fast. You trusted us first. That means a lot to me.",
    `So here is my promise: the day we open in ${place}, ${offerPaise ? `your first order is ${off}. We will message you.` : `${off}.`}`,
  ] };
}

/** The letter as text for a share sheet: one blank line between paragraphs, the site's address last. WhatsApp bold (stars, never next to a space) on the title and the motto's first line only. */
export function letterText(place: string, offerPaise: number | null) {
  return [KICKER, `*${TITLE.join(" ")}*`, ...letterParas(place, offerPaise).paras, RULE, `*${MOTTO[0]}*\n${MOTTO[1]}`, SIGN, SITE].join("\n\n");
}

/** The place the letter names: the first part of the address that is a place's name. Never a house number, and never "Pin on the map": then the postal code says it. */
export const letterPlace = (address: string, pin: string | null): string => address.split(",").map((x) => x.trim()).find((x) => x && !HOUSE.test(x)) ?? (pin || "your area");
const HOUSE = /^(flat|house|h\.? ?no|plot|shop|floor)\b|^[a-z]{0,3}[-/ ]?\d+[a-z]?([-/]\d+[a-z]?)*$/i;   // "H-12", "4/3", "Flat 9"; "Sector 14" is a place
