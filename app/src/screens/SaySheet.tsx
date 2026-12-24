// CR-0103, 0141, 0142: Share feedback. The food first, then the rider; the question follows the stars. What is chosen is saved step by step, so a phone that goes dark loses nothing that was sent.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import { askFor, type About, type Said, type Say } from "../lib/orderEnd";
import { Pair } from "../ui/Pair";
import { useSheetFit } from "../ui";
import { Camera, ReasonSign } from "../ui/ReasonIcons";

export type SayDish = { id: string; name: string; photo: string | null };
type Mine = { reasons: string[]; words: string; open: boolean; dishes: string[]; photo: string | null; shown: string | null };
const start = (s?: Said): Mine => ({ reasons: s?.reasons ?? [], words: s?.words ?? "", open: !!s?.words, dishes: s?.dishes ?? [], photo: s?.photos[0] ?? null, shown: null });
const flip = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
export const WORDS_MAX = 500;

type Props = { stars: Record<About, number | null>; hasRider: boolean; riderName: string | null; dishes: SayDish[]; said: Partial<Record<About | "cancel", Said>>; onSay: (s: Say) => Promise<void>; onPhoto: (f: File) => Promise<string>; onClose: () => void };
export function SaySheet({ stars, hasRider, riderName, dishes, said, onSay, onPhoto, onClose }: Props) {
  const fit = useSheetFit(), box = useRef<HTMLElement>(null), file = useRef<HTMLInputElement>(null), area = useRef<HTMLTextAreaElement>(null);
  const [step, setStep] = useState<About>("food"), [all, setAll] = useState({ food: start(said.food), rider: start(said.rider) });
  const [busy, setBusy] = useState<null | "send" | "photo">(null), [error, setError] = useState<string | null>(null);
  const back = () => (step === "rider" ? setStep("food") : onClose());
  useBackCloses(true, onClose);
  useEffect(() => { box.current?.focus({ preventScroll: true }); setError(null); }, [step]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { const u = all.food.shown; if (u) URL.revokeObjectURL(u); }, [all.food.shown]);
  const mine = all[step], put = (m: Partial<Mine>) => setAll((a) => ({ ...a, [step]: { ...a[step], ...m } }));
  const ask = askFor(step, stars[step] ?? 5, dishes.length), last = step === "rider" || !hasRider;
  async function go() {
    setBusy("send"); setError(null);
    try {
      const ok = new Set(ask.reasons.map((r) => r[0]));   // stars changed since: a reason of the other list is not sent
      await onSay({ about: step, reasons: mine.reasons.filter((r) => ok.has(r)), words: mine.words.trim(), ...(step === "food" ? { dishes: ask.dish ? mine.dishes : [], photos: ask.photo && mine.photo ? [mine.photo] : [] } : {}) });
      setBusy(null);
      if (last) onClose(); else setStep("rider");
    } catch { setBusy(null); setError("Could not send. Check your internet and try again."); }
  }
  async function photo(f: File | undefined) {
    if (!f) return;
    setBusy("photo"); setError(null);
    try { const name = await onPhoto(f); setAll((a) => ({ ...a, food: { ...a.food, photo: name, shown: URL.createObjectURL(f) } })); } catch { setError("Could not add the photo. Try again."); }
    setBusy(null);
  }
  const words = <button type="button" className="ui-say-more" onClick={() => { put({ open: true }); requestAnimationFrame(() => area.current?.focus()); }}><i aria-hidden="true">+</i><u>Add a few words</u></button>;
  const picture = !ask.photo ? null : mine.photo ? (
    <span className="ui-say-got">{mine.shown && <img src={mine.shown} alt="" />}<b>1 photo</b><button type="button" aria-label="Remove the photo" onClick={() => put({ photo: null, shown: null })}>×</button></span>
  ) : <button type="button" className="ui-say-more" aria-busy={busy === "photo" || undefined} onClick={() => { if (!busy) file.current?.click(); }}><Camera /><u>{busy === "photo" ? "Adding…" : "Add a photo"}</u></button>;
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section ref={box} tabIndex={-1} className="ui-sheet ui-say" role="dialog" aria-modal="true" aria-label={ask.question} onClick={(e) => e.stopPropagation()}>
        <div className="ui-say-top"><span>{step === "food" ? "The food" : riderName ? `${riderName}, your rider` : "Your rider"}</span>{hasRider && <span className="mono">{step === "food" ? "1 of 2" : "2 of 2"}</span>}</div>
        <h2>{ask.question}</h2>
        <div className="ui-say-grid" role="group" aria-label={ask.question}>
          {ask.reasons.map(([id, icon, text]) => <button key={id} type="button" aria-pressed={mine.reasons.includes(id)} onClick={() => put({ reasons: flip(mine.reasons, id) })}><ReasonSign name={icon} /><span>{text}</span></button>)}
        </div>
        {ask.dish && <><p className="ui-say-which" id="say-which">{ask.dish}</p>
          <div className="ui-say-grid dishes" role="group" aria-labelledby="say-which">
            {dishes.map((d) => <button key={d.id} type="button" aria-pressed={mine.dishes.includes(d.id)} onClick={() => put({ dishes: flip(mine.dishes, d.id) })}>{d.photo && <img src={d.photo} alt="" />}<span>{d.name}</span></button>)}
          </div></>}
        {mine.open && <textarea ref={area} aria-label="A few words" rows={2} maxLength={WORDS_MAX} value={mine.words} onChange={(e) => put({ words: e.target.value })} />}
        {(!mine.open || picture) && <div className="ui-say-two">{!mine.open && words}{picture}</div>}
        <input ref={file} hidden type="file" accept="image/*" aria-label="Photo of the food" onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = ""; }} />
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <Pair parts={[step === "rider" ? { icon: "prev", word: "Back", onClick: back } : { icon: "close", word: "Close", onClick: onClose },
          { icon: last ? "send" : "next", word: last ? "Send" : "Next", kind: "main", busy: busy === "send", onClick: () => { if (!busy) void go(); } }]} />
      </section>
    </div>
  );
}
