// A1-S18: every lost-demand number, with a version (architecture.md 2.5). Same shape as Params (F2), written out so A1 needs no F2 story.
export type LostDemandParams = Readonly<{ version: string; sameAskMin: number; recoverMin: number; minOpenMin: number; maxScale: number }>;

export const LOST_DEMAND_PARAMS: LostDemandParams = Object.freeze({
  version: "lost_demand@1",
  sameAskMin: 30,  // tries by one person for one kitchen within 30 minutes are one lost order: one sitting
  recoverMin: 30,  // an order within 30 minutes of a refusal means the demand only moved: one sitting
  minOpenMin: 10,  // a slot open less than 10 minutes is too thin to scale up from
  maxScale: 3,     // a scaled-up guess is never more than 3 times what was sold (the epic's risk cap)
});
