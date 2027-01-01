// 12-S04: what the handover does with the photo step. It never changes the handover code itself
// (web d7bd1305 supabase/migrations/20261124120000_kitchen_handover_code.sql:15-53; the photo step sits before that call).
import type { Decision } from "./diary";
import type { PackFreshAnswer } from "./packFresh";
import type { PackPhotoMode, PackPhotoParams } from "./packPhoto.params";

export type PackHandoverSeen = { now: string; orderId: string; kitchenId: string; mode: PackPhotoMode | null; check: PackFreshAnswer | null; skipped: boolean };
export type PackHandoverChose = { mode: PackPhotoMode; answer: "go" | "ask_with_skip" | "need_photo"; showStep: boolean; skipped: boolean };

const MODES: readonly string[] = ["off", "ask", "must"];

export function packHandover(seen: PackHandoverSeen, params: PackPhotoParams): Decision<PackHandoverChose> {
  const mode = seen.mode !== null && MODES.includes(seen.mode) ? seen.mode : params.defaultMode;
  const chose = (answer: PackHandoverChose["answer"], skipped = false): Decision<PackHandoverChose> =>
    ({ chose: { mode, answer, showStep: mode !== "off", skipped }, ruleVersion: params.version });
  if (mode === "off" || seen.check === "ok") return chose("go");
  if (mode === "ask") return seen.skipped ? chose("go", true) : chose("ask_with_skip");
  return chose("need_photo"); // must: a Skip is not enough
}
