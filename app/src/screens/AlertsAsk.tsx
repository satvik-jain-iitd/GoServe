// Story #1049 part 2: first open, after the code, the customer is asked for order alerts once (CUSTOMER-007), so they never have to find the switch in the profile.
// Turn on asks the phone's permission and moves on either way; Not now moves on and the switch in You stays off. Look: CR-0067 (24 Dec 2026), one sample alert on the photo.
import { Ask, FoodPhoto } from "../ui/Ask";
import { Icon } from "../ui/icons";
import { Pair } from "../ui/Pair";

type Props = { busy: boolean; error?: string | null; onTurnOn: () => void; onNotNow: () => void };   // error: card CR-0028, a set-up that failed after Allow

export function AlertsAsk({ busy, error, onTurnOn, onNotNow }: Props) {
  return (
    <Ask label="Order alerts" title="Get order alerts" sub="Whenever there is news about your order." busy={busy}
      photo={<FoodPhoto food="tray" deep shade="linear-gradient(to bottom, rgba(10,12,10,.35), rgba(10,12,10,0) 40%)">
        <div className="ui-ask-alert"><i><Icon name="bell" size={24} /></i><span><b>Your rider is at your door.</b><small>GoServe · now</small></span></div>
      </FoodPhoto>}>
      {error ? <p role="alert" className="ui-ask-line">{error}</p> : <p className="ui-ask-small">You can turn this on later in settings.</p>}
      <Pair label="Order alerts" parts={[{ icon: "later", word: "Not now", onClick: onNotNow }, { icon: "bell", word: "Turn on", say: "Turn on alerts", kind: "main", busy, onClick: onTurnOn }]} />
    </Ask>
  );
}
