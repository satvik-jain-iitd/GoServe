// Whom an order goes to: name, number, address, place. They are asked for apart from the order, because not everybody who sees the order may see the person:
// the server answers the customer, an admin, and the rider while the order runs and for a day after. Anybody else gets no row (20261225140000_people_and_log.sql).
export type Person = { order_id: string; customer_name: string | null; customer_phone: string | null; address: string | null; pin_code: string | null; drop_lat: number | null; drop_lng: number | null; money_due_note: string | null };
type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> };
const PAGE = 200;   // the server's own limit for one question

export async function withPeople<T extends { id: string }>(client: Rpc, rows: T[]): Promise<(T & Partial<Person>)[]> {
  const people = new Map<string, Person>();
  for (let at = 0; at < rows.length; at += PAGE) {
    const { data, error } = await client.rpc("order_people_v1", { p_orders: rows.slice(at, at + PAGE).map((r) => r.id) });
    if (error) return rows;   // the person could not be read: the order itself still shows, and the next read (30 s at most) asks again. What was known of him stays (mergeOrder)
    for (const p of (Array.isArray(data) ? data : []) as Person[]) people.set(p.order_id, p);
  }
  return rows.map((r) => {
    const p = people.get(r.id);
    if (!p) return r;
    const { order_id: _, ...who } = p;
    return { ...r, ...who };
  });
}
