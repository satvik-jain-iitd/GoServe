// 8-S06: a count said in Hindi or English words, or digits, to a number. No speech model here; words come in as text.
// ponytail: compound words (ikkis, bawan) are not in v1; add them when the golden set shows they are needed.

export const VOICE_NUMBER_WORDS: Readonly<Record<string, number>> = Object.freeze({
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20,
  pachchis: 25, tees: 30, chalis: 40, pachas: 50, sau: 100,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, hundred: 100,
});

export function voiceNumberOf(word: string): number | null {
  const w = word.trim().toLowerCase();
  if (/^\d{1,4}$/.test(w)) return Number(w);
  return Object.hasOwn(VOICE_NUMBER_WORDS, w) ? VOICE_NUMBER_WORDS[w] : null;
}
