// CR-0147: two parts that sleep until something is there: the photo of the packed food, and asking by voice. What wakes each one stands in its library.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { VoiceBatchIn } from "../brain/voiceBatchLines";
import type { VoiceDish } from "../brain/voiceDish";
import type { VoiceLine } from "../brain/voiceLine";
import { useBackCloses } from "../lib/back";
import { sendPack, skipPack } from "../lib/packPhoto";
import { getClient } from "../lib/supabase";
import { askByVoice, keepVoice, sayAloud, type Said } from "../lib/voice";
import { useSheetFit } from "../ui";
import { Pair, type Part } from "../ui/Pair";
import { Sign } from "../ui/Staff";

export function Sheet({ label, onClose, children, parts }: { label: string; onClose: () => void; children: ReactNode; parts: Part[] }) {
  const fit = useSheetFit(), box = useRef<HTMLElement>(null);
  useBackCloses(true, onClose);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  return <div ref={fit} className="ui-sheet-back"><section ref={box} tabIndex={-1} className="ui-sheet ks-sheet" role="dialog" aria-modal="true" aria-label={label} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>{children}<Pair parts={parts} /></section></div>;
}
/** After Ready, never before it: the order is already on its way to a rider. */
export function PackSheet({ kitchen, order, no, ticket, onClose }: { kitchen: string; order: string; no: string; ticket: string; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const skip = () => { void skipPack(getClient(), order).catch(() => undefined); onClose(); };
  const send = async (f?: File) => { if (!f) return; setBusy(true); setError(null); const e = await sendPack(getClient(), kitchen, order, f); setBusy(false); if (e) setError(e); else onClose(); };
  return (
    <Sheet label="Photo of the packed food" onClose={() => { if (!busy) skip(); }} parts={[{ icon: "next", word: "Skip", off: busy, onClick: skip }, { mark: <Sign name="cam" size={21} stroke={2} />, word: "Take photo", kind: "main", busy, onClick: () => file.current?.click() }]}>
      <div className="ks-over"><span>No. {no}</span><span>{ticket}</span></div><h2>Photo of the packed food</h2>
      <img className="ks-shot" src="/food/tray.webp" alt="" /><p className={error ? "ks-msg bad" : "ks-msg"} role={error ? "alert" : undefined}>{error ?? "From the top. No face, no name."}</p>
      <input ref={file} hidden type="file" accept="image/*" capture="environment" aria-label="Photo of the packed food" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void send(f); }} />
    </Sheet>
  );
}
export function VoiceSheet({ kitchen, menu, pots, cooked, onClose }: { kitchen: string; menu: VoiceDish[]; pots: VoiceBatchIn[]; cooked: Record<string, number>; onClose: () => void }) {
  const [said, setSaid] = useState<Said | null>(null), [busy, setBusy] = useState(true), last = useRef<VoiceLine | null>(null), on = useRef(true);
  const ask = async () => { setBusy(true); const s = await askByVoice(menu, pots, cooked, last.current); if (!on.current) return; last.current = s.answer; setSaid(s); setBusy(false); sayAloud(s.answer.text); keepVoice(getClient(), kitchen, s, menu); };
  useEffect(() => { on.current = true; void ask(); return () => { on.current = false; }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet label="Ask by voice" onClose={onClose} parts={[{ icon: "close", word: "Close", onClick: onClose }, { mark: <Sign name="mic" size={21} stroke={2} />, word: "Ask again", busy, onClick: () => void ask() }]}>
      <div className="ks-mic" aria-hidden="true"><Sign name="mic" size={46} stroke={1.8} /></div>
      <div className="ks-heard" aria-live="polite"><small>{busy ? "Listening" : "You said"}</small><b>{busy ? "Agla batch?" : said?.heard || "Nothing"}</b></div>
      {!busy && said && <p className="ks-reads" role="status"><small>GoServe says</small>{said.answer.text}</p>}
    </Sheet>
  );
}
