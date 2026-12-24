// CR-0121 (before: story 1669): the rider types the customer's code at the door. The last digit checks it; there is no button for it. A wrong code empties the boxes and turns them walnut;
// without internet the digits stay and Try again sends them once more. The right code ends the sheet and the order is Delivered. The way out is a call: only an admin can do it without the code.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import { codeWords, riderDeliver, useCodeLength, type CodeAnswer } from "../lib/handoverCode";
import { useSheetFit } from "../ui";
import { CodeBoxes } from "../ui/CodeBoxes";
import { Pair, type Part } from "../ui/Pair";

const LINES = {
  wrong: "That is not the code for this order. Ask the customer to read it again.",
  locked: "Too many wrong codes. Call support: they mark this order delivered.",
  net: "We could not check the code. Check your internet and try again.",
  off: "The code is switched off now. Close this and tap how it was paid.",
} as const;
export const askFor = (len: number) => `Ask for the ${len} digits on the order screen.`;
export const switchedOn = (len: number) => `The customer's code is switched on now. Ask the customer for the ${codeWords(len)} on their order screen.`;

export function DoorCodeSheet({ orderId, no, name, method, verify, notice, supportPhone, onDelivered, onClose }: { orderId: string; no: string; name: string; method?: string; verify?: (code: string) => Promise<CodeAnswer>; notice?: boolean; supportPhone?: string | null; onDelivered: () => void; onClose: () => void }) {
  const len = useCodeLength(orderId), fit = useSheetFit();   // 6; 4 for an order made before story 1942
  const [line, setLine] = useState<string | null>(null), [kind, setKind] = useState<"idle" | "checking" | "wrong" | "locked" | "net" | "other">("idle"), [reset, setReset] = useState(0);
  const last = useRef(""), live = useRef(true);
  useBackCloses(true, onClose);
  useEffect(() => { live.current = true; const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => { live.current = false; document.removeEventListener("keydown", k); }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const check = async (code: string) => {
    last.current = code; setKind("checking"); setLine(null);
    const a = await (verify ? verify(code) : riderDeliver(orderId, code, method ?? "cash"));
    if (!live.current) return;
    if (a.kind === "ok") { onDelivered(); return; }
    setKind(a.kind === "off" ? "other" : a.kind); setLine(a.kind === "other" ? a.message : LINES[a.kind]);
    if (a.kind === "wrong" || a.kind === "other") setReset((n) => n + 1);
  };
  const call: Part[] = supportPhone ? [{ icon: "call", word: "Call support", href: `tel:${supportPhone}` }] : [], bad = kind === "wrong" || kind === "locked";
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section className="ui-sheet ks-sheet ks-code" role="dialog" aria-modal="true" aria-label="Customer's code" onClick={(e) => e.stopPropagation()}>
        <div className="ks-over"><span>No. {no}</span><span>{name}</span></div>
        <h2>Customer&apos;s code</h2>
        <CodeBoxes length={len} resetKey={reset} disabled={kind === "locked" || kind === "checking"} invalid={bad} onFull={(c) => void check(c)} />
        <p role={line ? "alert" : notice ? "status" : undefined} className={bad ? "ks-msg bad" : "ks-msg"}>{line ?? (notice ? switchedOn(len) : askFor(len))}</p>
        <Pair parts={kind === "net" ? [...call, { icon: "retry", word: "Try again", kind: "main", onClick: () => void check(last.current) }] : [{ icon: "close", word: "Close", onClick: onClose }, ...call]} />
      </section>
    </div>
  );
}
