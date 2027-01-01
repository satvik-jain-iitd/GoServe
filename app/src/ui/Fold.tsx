// CR-0055 (24 Dec 2026): on a screen whose job is something else, an optional extra is one row with a +. A tap opens the field with the cursor in it. A field with something in it stays open;
// emptied and left, it folds back.
import { useEffect, useRef, useState, type ReactNode } from "react";

export function Fold({ words, filled, children }: { words: string; filled: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) box.current?.querySelector<HTMLElement>("input, textarea")?.focus(); }, [open]);
  if (!open && !filled) return <button type="button" className="ui-link ui-fold" aria-expanded={false} onClick={() => setOpen(true)}><span aria-hidden="true">+</span><u>{words}</u></button>;
  return <div ref={box} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>{children}</div>;
}
