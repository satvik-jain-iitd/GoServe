// CR-0090 (before: story 1227): Cancel asks first, in one line: the order goes, and what happens to the money. Only "Yes, cancel" cancels; Keep order, Back, Escape and a tap outside keep the order.
import { useEffect, useRef } from "react";
import { useBackCloses } from "../lib/back";
import { formatRupees } from "../lib/money";
import { useSheetFit } from "../ui";
import { Pair } from "../ui/Pair";

type Props = { paid: number | null; unsure?: boolean; busy: boolean; onKeep: () => void; onYes: () => void };   // paid: what was taken online already. unsure (CR-0196): money may have left, so nothing is said about it. busy: the server is asked; the sheet waits and nothing on it closes it

export function CancelSheet({ paid, unsure, busy, onKeep: keepIt, onYes }: Props) {
  const onKeep = () => { if (!waits.current) keepIt(); }, waits = useRef(busy);
  waits.current = busy;
  const fit = useSheetFit(), keep = useRef<HTMLButtonElement>(null);
  useBackCloses(true, onKeep);   // story 1415: Back keeps the order
  useEffect(() => {
    keep.current?.focus();   // the safe answer has the focus
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onKeep(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onKeep}>
      <section className="ui-sheet ui-ask-sheet" role="dialog" aria-modal="true" aria-label="Cancel this order?" onClick={(e) => e.stopPropagation()}>
        <h2>Cancel this order?</h2>
        <p>{unsure ? "Cooking has not started." : paid === null ? "Cooking has not started. You pay nothing." : <>Cooking has not started.<br />Your {formatRupees(paid)} comes back in 5 to 7 days.</>}</p>
        <Pair parts={[{ icon: "close", word: "Yes, cancel", kind: "danger", busy, onClick: onYes }, { icon: "check", word: "Keep order", ref: keep, onClick: onKeep }]} />
      </section>
    </div>
  );
}
