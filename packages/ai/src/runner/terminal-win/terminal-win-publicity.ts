import { currentLegalActionsById } from "../../actions/current-legal-action";
import { quoteRunnerPublicityCloseout } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PublicityProof } from "./terminal-win-types";

export function currentPublicityProof(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): PublicityProof | undefined {
  if (
    input.side !== "runner" ||
    candidate.actionType !== "play_event" ||
    candidate.semanticActionType !== "play.runner_event" ||
    !candidate.functionalEffects?.some(
      (effect) => effect.target === "bad_publicity_pressure",
    )
  )
    return;
  const action = currentLegalActionsById(input).get(candidate.actionId);
  if (!action) return;
  const proof = quoteRunnerPublicityCloseout(input.playerView, action);
  const cost = candidate.costProfile;
  if (
    !proof ||
    candidate.stateVersion !== proof.stateVersion ||
    candidate.sourceCardInstanceId !== proof.source ||
    candidate.sourceDefinitionId !== proof.definitionId ||
    candidate.abilityId !== proof.abilityId ||
    cost.clickCost !== proof.clicks ||
    cost.creditCost !== proof.credits ||
    cost.selfDamage?.length !== 1 ||
    cost.selfDamage[0]?.type !== "core" ||
    cost.selfDamage[0].amount !== proof.coreDamage
  )
    return;
  return proof;
}

export function matchesPublicityProof(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  expected: PublicityProof,
): boolean {
  const current = currentPublicityProof(input, candidate);
  return (
    !!current &&
    (Object.keys(current) as (keyof PublicityProof)[]).every(
      (field) => current[field] === expected[field],
    )
  );
}
