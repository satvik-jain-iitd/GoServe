// F3-S11: may a learner use this order for this use? Yes, unless one of its findings spoils that use.
import type { HealthFinding, HealthUse } from "./health";

/** findings are those of one order. A note (spoils nothing) never makes it unclean. */
export const healthCleanFor = (findings: readonly HealthFinding[], use: HealthUse): boolean => !findings.some((f) => f.spoils.includes(use));
