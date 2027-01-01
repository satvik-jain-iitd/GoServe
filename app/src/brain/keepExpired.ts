// Is a row past its keep time? Same maths as the web jobs: a row goes only
// after its full keep time (otp_purge_v2, pilot_prune). now comes in; no clock read.
import type { KeepRule } from "./keepRule";
import { isIsoTime } from "./time";

const KEEP_EXPIRED_DAY_MS = 86_400_000;

export function keepExpired(rule: Pick<KeepRule, "keepDays">, rowAt: string, now: string): boolean | null {
  if (rule.keepDays === "until_account_delete") return false;
  if (typeof rule.keepDays !== "number") return null;
  if (!isIsoTime(rowAt) || !isIsoTime(now)) return null;
  return Date.parse(now) - Date.parse(rowAt) > rule.keepDays * KEEP_EXPIRED_DAY_MS;
}
