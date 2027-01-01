// Story 1548 (owner, 15 Nov 2026), CUSTOMER-017: the phone is far from every saved address and every place this customer confirmed before. One box over the menu asks where
// the food goes. It must be answered: no close button, no tap outside, no Escape, no Back step of its own. The same box for every customer: it names no address.
// CR-0086: one bar. Where we do not reach, a yellow line says so, Use my location sleeps and Addresses is the filled half.
import { useEffect, useRef } from "react";
import { useSheetFit } from "../ui";
import { Pair } from "../ui/Pair";

export function WhereToDeliver({ served, onOther, onCurrent }: { served: boolean; onOther: () => void; onCurrent: () => void }) {
  const fit = useSheetFit();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);   // the page behind is inert: the focus goes into the box, so a screen reader is told it opened
  return (
    <div ref={fit} className="ui-sheet-back">
      <section className="ui-sheet" role="dialog" aria-modal="true" aria-label="Where should we deliver?">
        <h2 ref={title} tabIndex={-1}>Where should we deliver?</h2>
        {!served && <p className="ui-yellow" role="status">We don't reach here yet</p>}
        <Pair label="Where should we deliver?" parts={[{ icon: "list", word: "Addresses", say: "Use another address", kind: served ? undefined : "main", onClick: onOther }, { icon: "here", word: "Use my location", say: "Use current location", kind: "main", off: !served, onClick: onCurrent }]} />
      </section>
    </div>
  );
}
