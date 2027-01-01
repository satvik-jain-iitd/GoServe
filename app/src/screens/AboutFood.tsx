// CR-0187: who cooks the food, under which licence, what the marks mean, what can cause an allergy, and how to complain. Opened from the quiet line at the end of the menu.
// Every kitchen has its own number and its own list; the server does not open a kitchen to customers without them.
import { useBackCloses } from "../lib/back";
import type { KitchenFood } from "../lib/kitchenPage";
import { VegMark } from "../ui";
import { Icon } from "../ui/icons";

/** "milk, wheat and soy" */
export const listed = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const WHEAT = <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21V9M12 9c-2-1-2-4 0-6 2 2 2 5 0 6zM12 14c-3 0-5-2-5-4 3 0 5 1.500 5 4zM12 14c3 0 5-2 5-4-3 0-5 1.500-5 4zM12 19c-3 0-5-2-5-4 3 0 5 1.500 5 4zM12 19c3 0 5-2 5-4-3 0-5 1.500-5 4z" /></svg>;
const HOUSE = <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-5 9 5zM5 9v8M9.500 9v8M14.500 9v8M19 9v8M3 20h18" /></svg>;

export function AboutFood({ food, onBack }: { food: KitchenFood; onBack: () => void }) {
  useBackCloses(true, onBack);
  const row = (icon: React.ReactNode, title: string, words: string) => <li><i aria-hidden="true">{icon}</i><span><b>{title}</b>{words}</span></li>;
  return (
    <section className="ui-page ui-about" aria-label="About your food">
      <div className="ui-page-top" aria-hidden="true" style={{ height: 130 }} />
      <header className="ui-tall-head"><button type="button" className="ui-back" aria-label="Back" onClick={onBack}><Icon name="prev" size={24} /></button><div><h1>About your food</h1><p>Who cooks it, and under which licence.</p></div></header>
      <div className="ui-about-in">
        <div className="ui-about-card"><b>{food.name}</b><span>{food.address ? `${food.address.replace(/\.$/, "")}. ` : ""}Cooks for GoServe.</span>{food.fssai && <span className="mono">FSSAI {food.fssai}</span>}</div>
        <ul>
          {row(<VegMark veg size={24} />, "Veg", "The green dot. No meat, fish or egg.")}
          {row(<VegMark veg={false} size={24} />, "Not veg", "The brown triangle. Meat, fish or egg.")}
          {food.allergens.length > 0 && row(WHEAT, "Allergies", `This kitchen uses ${listed(food.allergens)}. We cannot promise a dish without traces.`)}
          {row(<Icon name="chat" size={24} stroke={1.8} />, "Something wrong with the food?", "Tell us the same day. A person calls you.")}
          {row(HOUSE, "Food Safety Connect", "The government’s app for food complaints.")}
        </ul>
      </div>
    </section>
  );
}
