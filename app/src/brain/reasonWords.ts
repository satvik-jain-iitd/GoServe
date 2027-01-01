// A2-S07: the rule that sorts typed stop words into a code. One code hit gives that code; none or two gives unknown,
// because a wrong code is worse than no code.
// ponytail: no "not" or "nahi" handling; the hard golden rows show the gap, a model or v2 words fix it.
import type { ReasonWordsParams } from "./reasonWords.params";
import { stopReasonsFor, type StopActor, type StopCode } from "./stopReason";

export type ReasonSeen = { words: string; actor: StopActor };
export type ReasonChose = { code: StopCode; hits: StopCode[] };

/** Lower case; every run of marks that are not letters, digits or vowel signs becomes one space; trimmed. */
export function reasonNormal(words: string): string {
  return words.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
}

export function sortReasonWords(seen: ReasonSeen, params: ReasonWordsParams): { chose: ReasonChose; ruleVersion: string } {
  const text = ` ${reasonNormal(seen.words)} `;
  const hits = stopReasonsFor(seen.actor)
    .map((r) => r.code)
    .filter((code) => {
      const w = params.words[code];
      return !!w && [...w.en, ...w.hiLatn, ...w.hiDeva].some((kw) => text.includes(` ${kw} `));
    })
    .sort();
  return { chose: { code: hits.length === 1 ? hits[0] : "unknown", hits }, ruleVersion: params.version };
}
