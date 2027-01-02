// #2077 (owner, 2 Jan 2027): an online order that is not paid was never placed.
type Pay = { payment_method?: string | null; paid_at?: string | null };
export const unpaidOnline = (o: Pay): boolean => o.payment_method === "online" && !o.paid_at;
/** `money`: a payment row says money came (it may have come after the order ended, with no paid_at). */
export const inHistory = <T extends Pay & { money?: boolean }>(orders: T[]): T[] => orders.filter((o) => !unpaidOnline(o) || o.money);
