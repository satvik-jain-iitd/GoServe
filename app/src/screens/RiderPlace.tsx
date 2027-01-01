// CR-0185: the rider's place, in Google's own words, on a page of its own, before the phone asks. Without I agree the phone is never asked and he cannot go online.
import { useState } from "react";
import { useBackCloses } from "../lib/back";
import { Pair } from "../ui/Pair";
import { Row, StaffFoot, StaffPage, StaffTop } from "../ui/Staff";

export function RiderPlace({ onAgree, onNo }: { onAgree: () => Promise<boolean>; onNo: () => void }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  useBackCloses(true, () => { if (!busy) onNo(); });
  return (
    <section className="ui-page ks-place" role="dialog" aria-modal="true" aria-label="Your location">
      <StaffTop title="Your location" sub="Read this once, before your phone asks." />
      <StaffPage>
        <div className="ks-card" style={{ marginTop: 0 }}>GoServe Rider collects location data to show the customer where the food is, and to give you the nearest delivery, even when the app is closed or not in use.</div>
        <div className="ks-list">
          <Row sign="clock" title="Only while you are online" sub="Every 10 seconds. Go offline, and it stops at once." />
          <Row sign="eye" title="Who sees it" sub="The customer of this delivery, the kitchen and the admin. Nobody else." />
          <Row sign="slip" title="How long we keep it" sub="30 days, then it is deleted." />
          <Row sign="close" title="If you say no" sub="You can still see your past days and your money. You cannot go online." />
        </div>
      </StaffPage>
      <StaffFoot text={failed ? "Could not save. Tap I agree again." : null} loud>
        <Pair parts={[{ icon: "close", word: "Not now", off: busy, onClick: onNo }, { icon: "check", word: "I agree", kind: "main", busy, onClick: () => { setBusy(true); setFailed(false); void onAgree().then((ok) => { setBusy(false); setFailed(!ok); }); } }]} />
      </StaffFoot>
    </section>
  );
}
