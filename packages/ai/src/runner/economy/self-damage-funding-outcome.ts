import { currentSelfDamageEconomyQuote } from "../../actions/runner-self-damage-economy-quote";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { LegalAction } from "@netgrid/shared";
import { engineQuoteContractFailure } from "../../actions/engine-quote-contract-failure";
type BoundOutcome = NonNullable<
  ActionSemanticCandidate["selfDamageFundingOutcome"]
>;
/** Verify the selected Engine outcome. Complete parent-route admission selects
 * among these facts; the Economy executor retains that exact response plan. */
export function selfDamageFundingOutcome(
  action: LegalAction,
  selected?: BoundOutcome,
) {
  const q = currentSelfDamageEconomyQuote(action);
  if (
    !q?.complete ||
    !selected ||
    selected.sourceActionId !== action.actionId ||
    selected.sourceCardInstanceId !== q.sourceCardInstanceId ||
    selected.sourceDefinitionId !== q.sourceDefinitionId ||
    selected.sourceStateVersion !== q.stateVersion ||
    !q.outcomes.some(
      (o) => JSON.stringify(o) === JSON.stringify(selected.outcome),
    )
  )
    throw engineQuoteContractFailure(
      action,
      "Retain the exact source-bound native outcome certified by the Funding route.",
    );
  return structuredClone(selected);
}

export function selfDamageFundingCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  selected?: BoundOutcome,
): ActionSemanticCandidate | undefined {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action?.runnerSelfDamageEconomyQuote) return candidate;
  const fact = selfDamageFundingOutcome(action, selected),
    p = candidate.economyProjection;
  if (
    fact &&
    (fact.sourceStateVersion !== input.playerView.stateVersion ||
      !input.playerView.own.gripOrHq.some(
        (c) =>
          c.instanceId === fact.sourceCardInstanceId &&
          c.definitionId === fact.sourceDefinitionId,
      ))
  )
    throw engineQuoteContractFailure(
      action,
      "Bind self-damage funding to the current source in Grip.",
    );
  if (!fact || !p || fact.outcome.creditsAfter <= input.playerView.own.credits)
    return;
  return {
    ...candidate,
    selfDamageFundingOutcome: fact,
    economyProjection: {
      ...p,
      reliability: "guaranteed",
      confidence: "high",
      source: "legal_action_payload",
      grossLiquidCreditGain: fact.outcome.creditGain,
      creditCost: fact.outcome.creditCost,
      netLiquidCreditGain:
        fact.outcome.creditsAfter - input.playerView.own.credits,
      netHandDelta:
        fact.outcome.handAfter - input.playerView.own.gripOrHq.length,
    },
  };
}

/** Evaluate each native response plan under the same complete parent funding proof. */
export function selfDamageFundingCandidates(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): ActionSemanticCandidate[] {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action?.runnerSelfDamageEconomyQuote) return [];
  const q = currentSelfDamageEconomyQuote(action);
  if (!q?.complete) return [];
  return q.outcomes
    .filter((o) => !o.flatline)
    .flatMap((outcome) => {
      const projected = selfDamageFundingCandidate(input, candidate, {
        sourceActionId: action.actionId,
        sourceCardInstanceId: q.sourceCardInstanceId,
        sourceDefinitionId: q.sourceDefinitionId,
        sourceStateVersion: q.stateVersion,
        outcome,
      });
      return projected ? [projected] : [];
    });
}
