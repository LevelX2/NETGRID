import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  corpFixedOperationPlayCredits,
  corpGuaranteedOnPlayAdvancementCountersPerTarget,
} from "../../runtime/corp-canonical-card-facts";

// Only unconditional, fixed-price operations that work with this agenda
// as the sole target. The actual play and allocation still need Engine offers.
export function singleTargetOperations(hand: readonly VisibleCard[]) {
  return hand.flatMap((card) => {
    if (!card.known || !card.definitionId) return [];
    const amount = corpGuaranteedOnPlayAdvancementCountersPerTarget(
      card.definitionId,
      "single_target",
    );
    if (!amount) return [];
    const cost = corpFixedOperationPlayCredits(card.definitionId);
    return cost === undefined ? [] : [{ id: card.instanceId, amount, cost }];
  });
}

/** No draw, borrowing or assumed survival. Keep a frontier, since the
 * quickest way may be unaffordable while a slower one still wins in time. */
export function placementFrontier(
  advance: number,
  tools: ReturnType<typeof singleTargetOperations>,
  cash: number,
) {
  type Route = { remaining: number; spent: number; ids: string[] };
  const empty: Route = { remaining: advance, spent: 0, ids: [] };
  const states = new Map<string, Route>([[advance + ":0", empty]]);
  for (const tool of tools) {
    for (const state of [...states.values()]) {
      if (
        state.remaining <= 1 ||
        tool.amount <= 1 ||
        state.spent + tool.cost > cash ||
        state.ids.includes(tool.id)
      )
        continue;
      const next = {
        remaining: Math.max(0, state.remaining - tool.amount),
        spent: state.spent + tool.cost,
        ids: [...state.ids, tool.id],
      };
      const key = next.remaining + ":" + next.ids.length;
      const known = states.get(key);
      if (!known || next.spent < known.spent) states.set(key, next);
    }
  }
  return [...states.values()]
    .map((s) => ({
      operations: s.ids,
      counters: advance - s.remaining,
      basic: s.remaining,
      credits: s.spent + s.remaining,
      clicks: s.ids.length + s.remaining,
    }))
    .filter((p) => p.credits <= cash)
    .sort((a, b) => a.clicks - b.clicks || a.credits - b.credits);
}

export type ScoreOperation = { amount: number; cost: number };

// Use the surviving hand at the Runner window. No source identity leaves
// the owner, and no card from a subsequent mandatory draw is assumed.
export function heldScoreOperations(
  current: AiDecisionInput,
): ScoreOperation[] {
  return current.profileId === "corp-maestro-v0.1-hard"
    ? singleTargetOperations(current.playerView.own.gripOrHq).map(
        ({ amount, cost }) => ({ amount, cost }),
      )
    : [];
}

export function placementCost(advance: number, op: ScoreOperation) {
  const remaining = Math.max(0, advance - op.amount);
  return {
    counters: op.amount,
    operationCredits: op.cost,
    remaining,
    credits: op.cost + remaining,
  };
}
