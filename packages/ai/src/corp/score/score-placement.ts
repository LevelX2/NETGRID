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
