// A2-S28: take every digit (any script) out of typed stop words, so no phone number is kept or sent on.
export function scrubReasonWords(words: string): string {
  return words.replace(/\p{Nd}+/gu, "").replace(/ {2,}/g, " ").replace(/ ,/g, ",").trim();
}
