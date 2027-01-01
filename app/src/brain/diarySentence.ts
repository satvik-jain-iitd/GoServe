// F2-S14: one plain sentence for a line. Words follow the web Ops line style
// (suggestionText in apps/admin-ops/src/screens/OpsScreen.tsx, a port of web app/src/screens/OpsScreen.tsx).
import type { DecisionLine } from "./diary";
import { versionParts } from "./params";

const short = (x: unknown) => String(x).slice(0, 8);

function middle(line: DecisionLine): string | null {
  const c = line.chose;
  switch (line.kind) {
    case "rider_choice": return `picked rider ${short(c.riderId)}`;
    case "promise": return `promised ${c.promisedMin} min`;
    case "kitchen_pick": return `picked kitchen ${short(c.kitchenId)}`;
    case "ready_time": return `guessed ${c.readyMin} min`;
    default: return null;
  }
}

function end(o: Record<string, unknown> | undefined): string {
  if (!o) return "Not finished yet.";
  const parts: string[] = [];
  if (o.endedAs === "cancelled") parts.push("Cancelled.");
  if (typeof o.readyToPickupMin === "number") parts.push(`Picked up ${o.readyToPickupMin} min after ready.`);
  if (typeof o.tookMin === "number") parts.push(`Took ${o.tookMin} min.`);
  if (o.late === false) parts.push("On time.");
  if (o.late === true) parts.push(`${o.lateByMin} min late.`);
  return parts.join(" ");
}

export function diarySentence(line: DecisionLine): string {
  const p = versionParts(line.ruleVersion);
  const head = p
    ? `Rule ${p.rule}, version ${p.n === "unknown" ? "not saved" : p.n}`
    : `Rule ${line.ruleVersion}, version not saved`;
  const mid = middle(line);
  if (!mid) return `${head}, made a ${line.kind.replace(/_/g, " ")} decision.`;
  return `${head}, ${mid}. ${end(line.outcome)}`.trim();
}
