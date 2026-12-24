// CR-0142: a cancelled order asks once why, with four answers on one tap. The answer can be changed; nothing else on the page waits for it.
import { useState } from "react";
import { WHY_CANCEL } from "../lib/orderEnd";
import type { OrderEnd } from "./RateCard";

export function WhyCancel({ end }: { end: OrderEnd }) {
  const [tapped, setTapped] = useState<string | null>(null), [state, setState] = useState<null | "ok" | "bad">(null);
  if (!end.ready || end.failed) return null;
  const now = tapped ?? end.saved?.said.cancel?.reasons[0] ?? null;
  const pick = async (id: string) => {
    if (id === now) return;
    setTapped(id); setState(null);
    try { await end.say({ about: "cancel", reasons: [id] }); setState("ok"); } catch { setTapped(null); setState("bad"); }
  };
  return (
    <section className="ui-why" aria-labelledby="ui-why-h">
      <div className="h"><h2 id="ui-why-h">Why did you cancel?</h2><span role="status">{state === "bad" ? "Not saved. Tap again." : now && (state === "ok" || !tapped) ? "Noted. Thank you." : ""}</span></div>
      <div className="ui-say-grid">{WHY_CANCEL.map(([id, words]) => <button key={id} type="button" aria-pressed={now === id} onClick={() => void pick(id)}><span>{words}</span></button>)}</div>
    </section>
  );
}
