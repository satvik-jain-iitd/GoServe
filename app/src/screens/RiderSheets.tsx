// The rider's questions, one tap each (CR-0119 to 0121): still at the door? why could you not deliver? why is there no money? A no asks first and sleeps until a reason is tapped.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useBackCloses } from "../lib/back";
import type { Order } from "../lib/kitchen";
import { no4 } from "../lib/kitchenDay";
import { formatRupees } from "../lib/money";
import { riderMoneyNotCollected } from "../lib/rider";
import { MONEY_REASONS, REFUSE_REASONS, type RefuseCode } from "../lib/riderDay";
import { getClient } from "../lib/supabase";
import { useSheetFit } from "../ui";
import { Pair, type Part } from "../ui/Pair";
import { Sign, type StaffSign } from "../ui/Staff";

function Ask({ over, right, title, children, parts, busy, error, onClose }: { over: string; right?: string; title: string; children?: ReactNode; parts: Part[]; busy?: boolean; error?: string | null; onClose: () => void }) {
  const fit = useSheetFit(), box = useRef<HTMLElement>(null), waits = useRef(false); waits.current = !!busy;
  const close = () => { if (!waits.current) onClose(); };
  useBackCloses(true, close);
  useEffect(() => { box.current?.focus({ preventScroll: true }); const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={fit} className="ui-sheet-back" onClick={close}>
      <section ref={box} tabIndex={-1} className="ui-sheet ks-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ks-over"><span>{over}</span>{right && <span>{right}</span>}</div>
        <h2>{title}</h2>
        {children}
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <Pair parts={parts} />
      </section>
    </div>
  );
}
function Reasons<K extends string>({ title, list, now, onPick }: { title: string; list: [K, StaffSign, string][]; now: K | null; onPick: (k: K) => void }) {
  return <div className="ui-say-grid" role="group" aria-label={title}>{list.map(([id, sign, text]) => <button key={id} type="button" aria-pressed={now === id} onClick={() => onPick(id)}><Sign name={sign} size={21} /><span>{text}</span></button>)}</div>;
}
const Words = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => <textarea aria-label="Say why" placeholder="Say why, in a few words." rows={2} maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} />;

export const StillThere = ({ order, away, onYes, onClose }: { order: Order; away: string; onYes: () => void; onClose: () => void }) => (
  <Ask over={`No. ${no4(order.id)}`} title={`You are ${away} away. Still at the door?`} onClose={onClose} parts={[{ icon: "prev", word: "Back", onClick: onClose }, { icon: "check", word: "Yes", kind: "main", onClick: onYes }]} />
);

export function NotDeliveredSheet({ order, onSend, onClose }: { order: Order; onSend: (code: RefuseCode, note: string) => Promise<string | null>; onClose: () => void }) {
  const title = "Why could you not deliver?", [why, setWhy] = useState<RefuseCode | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const go = async () => { if (!why) return; setBusy(true); setError(null); const e = await onSend(why, note); setBusy(false); if (e) setError(e); else onClose(); };
  return (
    <Ask over={`No. ${no4(order.id)}`} title={title} busy={busy} error={error} onClose={onClose}
      parts={[{ icon: "close", word: "Not delivered", kind: why ? "danger" : "asleep", off: !why, busy, onClick: () => void go() }, { icon: "prev", word: "Go back", onClick: onClose }]}>
      <Reasons title={title} list={REFUSE_REASONS} now={why} onPick={(k) => { setWhy(k); setError(null); }} />
      {why === "other" && <Words value={note} onChange={setNote} />}
      <p className="ks-reads"><small>What happens next</small>The customer is told. Take the food back to the kitchen.</p>
    </Ask>
  );
}

/** Story 1319: the food was handed over, the money did not come: the order ends Delivered with a money-due mark. needCode: the customer's code comes first. */
export function MoneySheet({ order, needCode, onCode, onDone, onClose }: { order: Order; needCode: boolean; onCode: (reason: string, note: string | null, notice: boolean) => void; onDone: () => void; onClose: () => void }) {
  const title = "Money not collected. Why?", [why, setWhy] = useState<string | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const words = why === "other" ? note.trim() : null, ready = why !== null && (why !== "other" || !!words);
  const go = async () => {
    if (!ready) return;
    if (needCode) return onCode(why, words, false);
    setBusy(true); setError(null);
    const e = await riderMoneyNotCollected(getClient(), order.id, why, words);
    setBusy(false);
    if (e === "code_required") return onCode(why, words, true);
    if (e === null) onDone(); else setError(e === "not_ready" ? "This order is not on the way any more." : "Could not save. Tap Not collected again.");
  };
  return (
    <Ask over={`No. ${no4(order.id)}`} right={formatRupees(order.total_paise)} title={title} busy={busy} error={error} onClose={onClose}
      parts={[{ icon: "close", word: "Not collected", kind: ready ? "danger" : "asleep", off: !ready, busy, onClick: () => void go() }, { icon: "prev", word: "Go back", onClick: onClose }]}>
      <Reasons title={title} list={MONEY_REASONS} now={why} onPick={(k) => { setWhy(k); setError(null); }} />
      {why === "other" && <Words value={note} onChange={setNote} />}
    </Ask>
  );
}
