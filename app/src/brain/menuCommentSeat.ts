// 11-S18: the comment reader seat. The keyword rule is always used; a model only watches (architecture.md 5.2).
// The model gets the comment with every digit removed, so a phone number never leaves the rule.
import type { Adviser, ShadowSlot } from "./adviser";
import type { MenuParams } from "./menu.params";
import { menuCommentClean, menuCommentRead, type MenuCommentChose, type MenuCommentSeen } from "./menuComment";
import { MENU_COMMENT_CARD } from "./menuCommentCard";
import { shadowOf } from "./shadow";

export async function menuCommentSeat(
  seen: MenuCommentSeen,
  adviser: Adviser<MenuCommentSeen, MenuCommentChose>,
  opts: { clock: () => number; sleep: (ms: number) => Promise<void>; tagList: readonly string[] },
  params: MenuParams,
): Promise<{ used: MenuCommentChose; ruleVersion: string; shadow: ShadowSlot<MenuCommentChose> }> {
  const rule = menuCommentRead(seen, params);
  const valid = (c: MenuCommentChose) => opts.tagList.includes(c.tag) && (c.dishId === null || seen.dishes.some((d) => d.id === c.dishId));
  const shadow = await shadowOf({ ...seen, comment: menuCommentClean(seen.comment) }, adviser, {
    maxMs: MENU_COMMENT_CARD.max_latency_ms, minConfidence: 0, clock: opts.clock, sleep: opts.sleep, valid, personalKeys: [],
  });
  return { used: rule.chose, ruleVersion: rule.ruleVersion, shadow };
}
