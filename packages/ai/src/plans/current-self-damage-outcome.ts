import { selfDamageFundingOutcome } from "../runner/economy/self-damage-funding-outcome";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { exactImmediateHandDelta } from "../actions/action-candidate-facts";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";

export type CurrentSelfDamageOutcome = {
  handCountDelta: number;
  handCapacityDelta: number;
  forgetHandIdentities: true;
  liquidCreditCost?: number;
};

/** Project the selected native income prefix, or the explicit unpreventable damage cost form. */
export function currentSelfDamageOutcome(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CurrentSelfDamageOutcome | undefined {
  if (action.runnerSelfDamageEconomyQuote) {
    const fact = selfDamageFundingOutcome(
      action,
      candidate.selfDamageFundingOutcome,
    );
    if (
      !fact ||
      fact.sourceStateVersion !== input.playerView.stateVersion ||
      fact.sourceActionId !== action.actionId ||
      !actionMatchesCurrentDecision(input, action)
    )
      return;
    return {
      handCountDelta:
        fact.outcome.handAfter - input.playerView.own.gripOrHq.length,
      handCapacityDelta:
        fact.outcome.after.own.maxHandSize - input.playerView.own.maxHandSize,
      forgetHandIdentities: true as const,
      liquidCreditCost: fact.outcome.creditCost,
    };
  }
  const payload = action.payload;
  const damage = candidate.costProfile.selfDamage?.[0];
  const sourceDelta = exactImmediateHandDelta(candidate);
  if (
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "play_event" ||
    candidate.stateVersion !== input.playerView.stateVersion ||
    candidate.actorSide !== input.side ||
    candidate.timingProfile.window !== input.playerView.timingPoint ||
    candidate.actionId !== action.actionId ||
    candidate.sourceCardInstanceId !== action.source ||
    !input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === action.source,
    ) ||
    candidate.costProfile.selfDamage?.length !== 1 ||
    !damage ||
    !Number.isSafeInteger(damage.amount) ||
    typeof damage.amount !== "number" ||
    damage.amount <= 0 ||
    damage.type === "unknown" ||
    payload?.damageAmount !== damage.amount ||
    payload.damageType !== damage.type ||
    payload.preventableDamage === true ||
    !(
      payload.damageCannotBePrevented === true ||
      payload.unpreventableDamage === true ||
      payload.preventableDamage === false
    ) ||
    sourceDelta === undefined
  )
    return undefined;

  const handCountDelta = sourceDelta - damage.amount;
  const handCapacityDelta =
    damage.type === "core" || damage.type === "brain" ? -damage.amount : 0;
  if (
    !Number.isSafeInteger(handCountDelta) ||
    input.playerView.own.gripOrHq.length + handCountDelta < 0 ||
    input.playerView.own.maxHandSize + handCapacityDelta < 0
  )
    return undefined;
  return { handCountDelta, handCapacityDelta, forgetHandIdentities: true };
}
