// Story 1668 (layer B), story 1941: the customer's drop code, read from the server while the order is on the way.
// Any answer that is not a code (switch off, no_code, a failed or slow read) gives null: the screen shows no box and no error.
// A read that finds no code is tried again every 30 s until one comes (the code may appear after the screen opened).
import { useEffect, useState } from "react";
import { getClient } from "./supabase";

export const CODE_EVERY_MS = 30_000;

// Reads at once, then every CODE_EVERY_MS until a code comes; a failed read just waits for the next turn. Returns stop().
export function pollCode(read: () => Promise<string | null>, give: (code: string) => void): () => void {
  let live = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const turn = async () => {
    let c: string | null = null;
    try { c = await read(); } catch { /* no box yet */ }
    if (!live) return;
    if (c) { give(c); return; }
    timer = setTimeout(turn, CODE_EVERY_MS);
  };
  void turn();
  return () => { live = false; clearTimeout(timer); };
}

export function useDeliveryCode(orderId: string, status: string): string | null {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    setCode(null);
    if (status !== "out_for_delivery") return;
    return pollCode(async () => {
      const { data, error } = await getClient().rpc("order_code_v1", { p_order_id: orderId });
      const c = (data as { ok?: boolean; drop_code?: unknown } | null)?.drop_code;
      return !error && (data as { ok?: boolean } | null)?.ok === true && typeof c === "string" && /^\d{4,6}$/.test(c) ? c : null;
    }, setCode);
  }, [orderId, status]);
  return code;
}
