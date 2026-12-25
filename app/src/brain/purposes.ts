// Why we use a person's data. Every keep rule and every consent line points here (F6).
// needed: no order runs without it, so there is no yes or no to ask.

export type PurposeId = "P1" | "P2" | "P3" | "P4" | "P5" | "P6";
export type Purpose = { id: PurposeId; name: string; needed: boolean };
export type Purposes = Readonly<{ version: string; list: readonly Purpose[] }>;

export const PURPOSES_V1: Readonly<{ version: "purposes@1.0.0"; list: readonly Purpose[] }> = Object.freeze({
  version: "purposes@1.0.0",
  list: Object.freeze<Purpose[]>([
    { id: "P1", name: "Run your order", needed: true },
    { id: "P2", name: "Deliver your order", needed: true },
    { id: "P3", name: "The rider's live place while online", needed: true },
    { id: "P4", name: "Learn from past orders, with no name in them", needed: false },
    { id: "P5", name: "Alerts on your phone", needed: false },
    { id: "P6", name: "Feedback and stars", needed: false },
  ]),
});

export function purposeOf(id: string, purposes: Purposes = PURPOSES_V1): Purpose | null {
  return purposes.list.find((p) => p.id === id) ?? null;
}
