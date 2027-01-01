// CR-0110 (before: story 1667): the cook types the code the rider reads to him. The last digit checks it; there is no button for it. A wrong code empties the boxes and turns them walnut;
// without internet the digits stay and Try again sends them once more. After a right one the sheet says so and goes by itself.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import { kitchenHandover, useCodeLength } from "../lib/handoverCode";
import { useSheetFit } from "../ui";
import { CodeBoxes } from "../ui/CodeBoxes";
import { Pair, type Part } from "../ui/Pair";

const LINES = {
  wrong: "That is not the code for this order. Ask him to read it again.",
  locked: "Too many wrong codes. Ask your admin to hand this order over.",
  net: "We could not check the code. Check your internet and try again.",
  off: "The code is switched off now. He taps Picked up on his phone.",
} as const;

export function PickupCodeSheet({ orderId, no, ticket, rider, phone, onHandedOver, onClose }: { orderId: string; no: string; ticket: string; rider: string; phone: string | null; onHandedOver: () => void; onClose: () => void }) {
  const len = useCodeLength(orderId), fit = useSheetFit();   // 6; 4 for an order made before story 1942
  const [line, setLine] = useState<string | null>(null), [kind, setKind] = useState<"idle" | "checking" | "wrong" | "locked" | "net" | "other" | "done">("idle"), [reset, setReset] = useState(0);
  const last = useRef(""), live = useRef(true);
  useBackCloses(true, onClose);
  useEffect(() => { live.current = true; const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => { live.current = false; document.removeEventListener("keydown", k); }; }, [onClose]);
  const check = async (code: string) => {
    last.current = code; setKind("checking"); setLine(null);
    const a = await kitchenHandover(orderId, code);
    if (!live.current) return;
    if (a.kind === "ok") { setKind("done"); onHandedOver(); return; }
    setKind(a.kind === "off" ? "other" : a.kind); setLine(a.kind === "other" ? a.message : LINES[a.kind]);
    if (a.kind === "wrong" || a.kind === "other") setReset((n) => n + 1);   // empty boxes to type again
  };
  useEffect(() => { if (kind !== "done") return; const t = setTimeout(onClose, 1800); return () => clearTimeout(t); }, [kind, onClose]);
  const call: Part[] = phone ? [{ icon: "call", word: `Call ${rider}`, href: `tel:${phone}` }] : [], bad = kind === "wrong" || kind === "locked";
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section className="ui-sheet ks-sheet ks-code" role="dialog" aria-modal="true" aria-label={kind === "done" ? "Handed over" : `${rider}'s code`} onClick={(e) => e.stopPropagation()}>
        {kind === "done" ? (
          <div role="status" className="ks-ok"><i aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg></i><div><b>Given to {rider}</b><span>No. {no} is on the way.</span></div></div>
        ) : <>
          <div className="ks-over"><span>No. {no}</span>{kind !== "net" && <span>{ticket}</span>}</div>
          <h2>{rider}&apos;s code</h2>
          <CodeBoxes length={len} resetKey={reset} disabled={kind === "locked" || kind === "checking"} invalid={bad} onFull={(c) => void check(c)} />
          <p role={line ? "alert" : undefined} className={bad ? "ks-msg bad" : "ks-msg"}>{line ?? "He reads it to you from his phone."}</p>
          <Pair parts={kind === "net" ? [...call, { icon: "retry", word: "Try again", kind: "main", onClick: () => void check(last.current) }] : [{ icon: "close", word: "Close", onClick: onClose }, ...call]} />
        </>}
      </section>
    </div>
  );
}
