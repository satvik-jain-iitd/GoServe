// CR-0186: Set up this phone, once, so no order and no delivery is missed. Only in our installed app (lib/setUpPhone.ts); Set opens the right page of the phone.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import { askSet, leftOver, leftWords, openPart, type Part, type PhoneSet, type StaffApp, PARTS } from "../lib/setUpPhone";
import { Pair } from "../ui/Pair";
import { Row, Sign, StaffFoot, StaffPage, StaffTop, type StaffSign } from "../ui/Staff";

const ROWS: Record<StaffApp, Partial<Record<Part, [StaffSign, string, string]>>> = {
  kitchen: {
    alerts: ["ring", "Alerts", "A new order can reach this phone."], lock: ["locked", "Over the lock screen", "The order shows on a dark, locked phone."],
    battery: ["batt", "No battery saver", "Else the phone puts GoServe to sleep."], start: ["play", "Starts by itself", "After the phone was off. Xiaomi, Realme, Vivo and Oppo ask for it."],
    silent: ["loud", "Rings on silent too", "At the loudness of an alarm."],
  },
  rider: {
    place: ["place", "Location, precise", "Only while you are online."], alerts: ["ring", "Alerts", "A new delivery makes a sound."],
    battery: ["batt", "No battery saver", "Else the phone stops sending your place."], bubble: ["bubble", "The bubble over the map", "If you want it. Without it everything works."],
  },
};

export function SetUpPhone({ app, first, onLater, onRing, onGo }: { app: StaffApp; first: PhoneSet; onLater: () => void; onRing?: () => Promise<string | null>; onGo?: () => void }) {
  const [set, setSet] = useState(first), [busy, setBusy] = useState(false), [failed, setFailed] = useState<string | null>(null), alive = useRef(true);
  useBackCloses(true, onLater);
  const read = () => void askSet(app).then((s) => { if (s && alive.current) setSet(s); });
  useEffect(() => {   // he comes back from the phone's own page: what he changed there shows at once
    alive.current = true;
    const back = () => { if (document.visibilityState === "visible") read(); };
    document.addEventListener("visibilitychange", back);
    return () => { alive.current = false; document.removeEventListener("visibilitychange", back); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const left = leftOver(set);
  const ring = async () => { setBusy(true); setFailed(null); const no = await onRing!().catch(() => "Could not ring. Tap Ring once again."); if (alive.current) { setBusy(false); setFailed(no); } };
  return (
    <section className="ui-page ks-place ks-setup" role="dialog" aria-modal="true" aria-label="Set up this phone">
      <StaffTop title="Set up this phone" sub={app === "kitchen" ? "Once. Then no order is missed." : "Once. Then no delivery is missed."} onBack={onLater} />
      <StaffPage>
        <div className="ks-card" style={{ marginTop: 0 }}><span role="status">{leftWords(left)}</span>{left > 0 && <small>Each Set opens the right page of this phone.</small>}</div>
        <div className="ks-list">
          {PARTS[app].filter((p) => p in set).map((p) => {
            const [sign, title, sub] = ROWS[app][p]!;
            return <Row key={p} sign={sign} title={title} sub={sub} right={set[p] ? <span className="ks-done" role="img" aria-label="Set already"><Sign name="check" size={20} stroke={2.6} /></span>
              : <button type="button" className="ks-set" aria-label={`Set: ${title}`} onClick={() => void openPart(p).then(read)}>Set</button>} />;
          })}
        </div>
      </StaffPage>
      <StaffFoot text={failed ?? (app === "kitchen" ? "Ring once sends a real message from our server." : null)} loud={!!failed}>
        <Pair parts={[{ icon: "later", word: "Later", onClick: onLater }, app === "kitchen" ? { icon: "bell", word: "Ring once", kind: "main", busy, onClick: () => void ring() } : { icon: "check", word: "Go online", kind: "main", onClick: onGo }]} />
      </StaffFoot>
    </section>
  );
}
