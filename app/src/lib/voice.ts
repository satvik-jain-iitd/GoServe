// Stage 9, sleeping part 8 (CR-0147): the cook asks with his hands full. It wakes only in our installed app, when the phone itself can turn speech into words ("setup" says hear=1); no sound is kept or sent by us.
// "hear" listens once and answers "<words>" or "" when nothing was understood. An order never changes by voice, and a count is never saved from it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { VOICE_PARAMS } from "../brain/voice.params";
import { voiceBatchLines, type VoiceBatchIn } from "../brain/voiceBatchLines";
import { voiceCommandOf } from "../brain/voiceCommand";
import type { VoiceDish } from "../brain/voiceDish";
import { voiceReplyOf } from "../brain/voiceReply";
import type { VoiceLine } from "../brain/voiceLine";
import { askShell } from "./shellBridge";

type Ask = (call: string, ms?: number) => Promise<string | null>;
export const canHear = async (ask: Ask = askShell): Promise<boolean> => /(^|,)\s*hear=1(,|$)/.test((await ask("setup")) ?? "");
export type Said = { heard: string; answer: VoiceLine };
export async function askByVoice(menu: VoiceDish[], pots: VoiceBatchIn[], cooked: Record<string, number>, last: VoiceLine | null, ask: Ask = askShell, now = new Date().toISOString()): Promise<Said> {
  const heard = ((await ask("hear", 15_000)) ?? "").trim(), c = voiceCommandOf(heard, menu, VOICE_PARAMS), planned: Record<string, number> = {};
  pots.forEach((p) => { planned[p.dishId] = (planned[p.dishId] ?? 0) + p.portions; });
  const tap: VoiceLine = { kind: "answer", key: "answer:tap", text: VOICE_PARAMS.tapText, madeAt: now };
  return { heard, answer: (heard && voiceReplyOf(c, { lastSaid: last, batches: voiceBatchLines(pots, now, VOICE_PARAMS), planned, cooked }, now, VOICE_PARAMS)) || tap };
}
/** The phone says it aloud, where it can; else the words stand on the page. */
export function sayAloud(text: string): void { try { const u = new SpeechSynthesisUtterance(text); u.lang = VOICE_PARAMS.language; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* read it */ } }
export const keepVoice = (c: Pick<SupabaseClient, "from">, kitchen: string, s: Said, menu: VoiceDish[]): void => { const cmd = voiceCommandOf(s.heard, menu, VOICE_PARAMS); if (s.heard) void c.from("voice_lines").insert({ kitchen_id: kitchen, transcript: s.heard.slice(0, 200), command: cmd.cmd, params_version: VOICE_PARAMS.version, heard_by: "phone@1" }).then(() => undefined, () => undefined); };
