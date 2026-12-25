// CR-0147: three parts that sleep until something is there: the photo of the packed food, tomorrow's shopping, and asking by voice. What wakes each one stands in its library.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { VoiceBatchIn } from "../brain/voiceBatchLines";
import type { VoiceDish } from "../brain/voiceDish";
import type { VoiceLine } from "../brain/voiceLine";
import { useBackCloses } from "../lib/back";
import { sendPack, skipPack } from "../lib/packPhoto";
import { shoppingText, type Shopping } from "../lib/shopping";
import { getClient } from "../lib/supabase";
import { askByVoice, keepVoice, sayAloud, type Said } from "../lib/voice";
import { useSheetFit } from "../ui";
import { Pair, type Part } from "../ui/Pair";
import { Row, Sign, StaffPage, StaffTop } from "../ui/Staff";

function Sheet({ label, onClose, children, parts }: { label: string; onClose: () => void; children: ReactNode; parts: Part[] }) {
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
export function ShoppingPage({ s, onClose }: { s: Shopping; onClose: () => void }) {
  const [note, setNote] = useState<string | null>(null), day = new Date(`${s.day}T12:00:00+05:30`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).replace(/^(\w+),? /, "$1, ");
  useBackCloses(true, onClose);
  const share = async () => { const text = shoppingText(s, `Shopping for ${day}`); try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setNote("Copied. Send it to the shop."); } } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNote("Could not share it. Try again."); } };
  return (
    <section className="ui-page ks-left" role="dialog" aria-modal="true" aria-label="Tomorrow's shopping">
      <StaffTop title="Tomorrow's shopping" sub={day} onBack={onClose} />
      <StaffPage>
        <div className="ks-card ks-lead" style={{ marginTop: 0 }}>{s.orders ? `For about ${s.orders} ${s.orders === 1 ? "order" : "orders"}` : "From what you bought before"}<small>What is still in the store is taken off.</small></div>
        {s.shops.map((x) => <div key={x.shop} className="ks-shop"><h2 className="ks-group">{x.shop}</h2><div className="ks-list">{x.lines.map((l) => <Row key={l.item} bare title={l.item} right={<span className="m">{l.amount}</span>} />)}</div></div>)}
        {s.count.length > 0 && <div className="ks-shop"><h2 className="ks-group">Count these first</h2><div className="ks-list">{s.count.map((c) => <Row key={c} bare title={c} sub="No count in the last 2 days" />)}</div></div>}
      </StaffPage>
      {s.shops.length > 0 && <div className="ks-foot">{note && <p role="status">{note}</p>}<Pair parts={[{ icon: "send", word: "Share the list", kind: "main", onClick: () => void share() }]} /></div>}
    </section>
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
