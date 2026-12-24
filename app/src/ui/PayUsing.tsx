// CR-0076, CR-0104 (24 Dec 2026): how you pay. The line in the bill's bar, and the sheet "Pay using" with every way that is on. The three UPI apps carry their own logos, as the companies made them.
import { useEffect, useRef } from "react";
import { useBackCloses } from "../lib/back";
import { formatRupees } from "../lib/money";
import { groups, isOnline, WAY, type Way, type Ways } from "../lib/payWays";
import { Icon, type IconName } from "./icons";
import { useSheetFit } from "./index";

const MARK: Partial<Record<Way, string>> = { phonepe: "phonepe", google_pay: "google-pay", paytm: "paytm" };   // the files in public/brand, untouched; the frame shows only the mark
const ICON: Partial<Record<Way, IconName>> = { upi: "upi", card: "card", wallet: "wallet", netbanking: "bank", cash: "cash", upi_door: "qr" };
export function WayMark({ way }: { way: Way }) {
  const mark = MARK[way];
  return <span className={mark === "paytm" ? "ui-way-mark on-white" : "ui-way-mark"} aria-hidden="true">{mark ? <span className={`ui-logo ${mark}`}><img src={`/brand/${mark}.svg`} alt="" /></span> : <Icon name={ICON[way]!} size={27} stroke={1.7} />}</span>;
}

/** The line: the way on the left with a small arrow, the amount on the right. way null: we were never told which ways there are, so none is named. rests: the order is being sent. */
export function PayLine({ way, label = "Pay using", amount, onOpen, rests }: { way: Way | null; label?: string; amount: string; onOpen?: () => void; rests?: boolean }) {
  const words = way ? WAY[way].line : "At the door";
  return (
    <button type="button" className="ui-payline" disabled={!onOpen} aria-disabled={rests || undefined} aria-label={`${label} ${words}, ${amount}${onOpen ? ". Change" : ""}`} onClick={() => { if (!rests) onOpen?.(); }}>
      <WayMark way={way ?? "cash"} />
      <span className="t"><small>{label}</small><b>{words}{onOpen && <Icon name="up" size={14} stroke={2.6} />}</b></span>
      <span className="a" data-testid="bill-foot-total">{amount}</span>
    </button>
  );
}

export function PaySheet({ ways, value, last, total, onPick, onClose }: { ways: Ways; value: Way | null; last: Way | null; total: number | null; onPick: (w: Way) => void; onClose: () => void }) {
  const fit = useSheetFit(), box = useRef<HTMLElement>(null);
  useBackCloses(true, onClose);
  useEffect(() => {
    (box.current?.querySelector<HTMLElement>("[aria-checked=true]") ?? box.current)?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section ref={box} tabIndex={-1} className="ui-sheet ui-pay-sheet" role="dialog" aria-modal="true" aria-label="Pay using" onClick={(e) => e.stopPropagation()}>
        <div className="ui-sheet-head"><h2>Pay using</h2>{total !== null && <span className="mono">{formatRupees(total)}</span>}</div>
        <div role="radiogroup" aria-label="Pay using">
          {groups(ways, last).map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <h3>{g.title}</h3>
              <div className="ui-pay-rows">
                {g.ways.map((w) => {
                  const on = w === value, sub = g.title === "Last used" ? WAY[w].kind : WAY[w].sub, page = isOnline(w) && WAY[w].kind !== "UPI";   // page: the payment company's own page comes next, so an arrow stands there
                  return (
                    <button key={w} type="button" role="radio" aria-checked={on} onClick={() => onPick(w)}>
                      <WayMark way={w} />
                      <span className="t">{WAY[w].row}{sub && <small>{sub}</small>}</span>
                      {page && !on ? <Icon name="go" size={18} stroke={2.2} className="ui-pay-go" /> : <span className={on ? "ui-pay-dot on" : "ui-pay-dot"} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
