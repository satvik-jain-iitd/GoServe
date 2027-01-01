// CR-0108: no with one tap on a reason. The words the customer will read stand there before the tap; a dish that is sold out leaves the menu in the same moment.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import type { Order } from "../lib/kitchen";
import { customerReads, NO_REASONS, no4, OWN_MAX, type NoCode } from "../lib/kitchenDay";
import { useSheetFit } from "../ui";
import { Pair } from "../ui/Pair";
import { Sign } from "../ui/Staff";

export function DeclineSheet({ order, onDecline, onClose }: { order: Order; onDecline: (code: NoCode, dishes: string[], words: string) => Promise<string | null>; onClose: () => void }) {
  const dishes = [...new Map(order.items.map((i) => [i.menu_item_id, i.name])).entries()];
  const fit = useSheetFit(), box = useRef<HTMLElement>(null);
  const [code, setCode] = useState<NoCode | null>(null), [out, setOut] = useState<string[]>([]), [words, setWords] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const waits = useRef(false); waits.current = busy;
  const close = () => { if (!waits.current) onClose(); };
  useBackCloses(true, close);
  useEffect(() => { box.current?.focus({ preventScroll: true }); const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const names = dishes.filter(([id]) => out.includes(id)).map(([, n]) => n), reads = code && customerReads(code, names, words);
  const pick = (c: NoCode) => { setCode(c); setError(null); if (c === "sold_out" && dishes.length === 1) setOut([dishes[0][0]]); };
  const go = async () => { if (!code || !reads) return; setBusy(true); setError(null); const failed = await onDecline(code, out, words); setBusy(false); if (failed) setError(failed); else onClose(); };
  return (
    <div ref={fit} className="ui-sheet-back" onClick={close}>
      <section ref={box} tabIndex={-1} className="ui-sheet ks-sheet" role="dialog" aria-modal="true" aria-label={`Decline order ${no4(order.id)}`} onClick={(e) => e.stopPropagation()}>
        <div className="ks-over"><span>No. {no4(order.id)}</span></div>
        <h2>Why can you not make it?</h2>
        <div className="ui-say-grid" role="group" aria-label="Why can you not make it?">{NO_REASONS.map(([id, sign, text]) => <button key={id} type="button" aria-pressed={code === id} onClick={() => pick(id)}><Sign name={sign} size={21} /><span>{text}</span></button>)}</div>
        {code === "sold_out" && <><p className="ks-ask" id="which-out">Which one? It leaves the menu too.</p>
          <div className="ui-say-grid" role="group" aria-labelledby="which-out">{dishes.map(([id, name]) => <button key={id} type="button" aria-pressed={out.includes(id)} onClick={() => setOut((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))}><span>{name}</span></button>)}</div></>}
        {code === "other" && <textarea aria-label="Your words to the customer" placeholder="Write it as the customer will read it." rows={2} maxLength={OWN_MAX} value={words} onChange={(e) => setWords(e.target.value)} />}
        {reads && <p className="ks-reads" aria-live="polite"><small>The customer reads</small>{reads}</p>}
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <Pair parts={[{ icon: "close", word: "Decline", say: `Decline ${no4(order.id)}`, kind: reads ? "danger" : "asleep", off: !reads, busy, onClick: () => void go() }, { icon: "prev", word: "Go back", onClick: close }]} />
      </section>
    </div>
  );
}
