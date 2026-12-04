import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "./current-legal-action";

function repairOffer(action: LegalAction, definitionId: number | undefined) {
  if (
    action.side !== "runner" ||
    action.type !== "repair_card" ||
    action.timingPoint !== "runner_action.main" ||
    action.payload?.cardId !== action.source ||
    !definitionId ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length
  )
    return undefined;
  const engine = planningCardByDefinitionId(definitionId)?.engine;
  if (
    !engine?.maintenance ||
    !engine.icebreakerAbilities?.some(
      (ability) => ability.kind === "break_subroutine",
    )
  )
    return undefined;
  if (
    action.costs.length !== 1 ||
    Object.keys(action.costs[0]!).some(
      (key) => key !== "clicks" && key !== "credits",
    )
  )
    return undefined;
  const cost = action.costs[0]!;
  if (
    !Number.isSafeInteger(cost.clicks) ||
    cost.clicks! <= 0 ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits! < 0
  )
    return undefined;
  return {
    sourceCardInstanceId: action.source,
    sourceDefinitionId: definitionId,
    cost: {
      clicks: cost.clicks!,
      credits: runnerMaintenancePayment(action)?.poolCredits ?? cost.credits!,
    },
  };
}
export function currentRunnerBreakerRepairFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const source = input.playerView.own.rig?.find(
    (card) => card.instanceId === action.source,
  );
  const q = repairOffer(action, source?.definitionId);
  if (
    !q ||
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.timingPoint !== "runner_action.main" ||
    !actionMatchesCurrentDecision(input, action) ||
    source?.known !== true ||
    source.type !== "program" ||
    source.maintenance !== true ||
    source.owner !== "runner" ||
    source.controller !== "runner"
  )
    return undefined;
  return { ...q, source };
}
/** The normal current repair offer proves the state operation, not a future
 * Run payoff. Coverage still has to provide a concrete restoration need. */
export function applyRunnerBreakerRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = repairOffer(action, candidate.sourceDefinitionId);
  if (
    !q ||
    candidate.actorSide !== "runner" ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    candidate.costProfile.creditCost !== q.cost.credits ||
    candidate.costProfile.clickCost !== q.cost.clicks ||
    candidate.costProfile.additionalCosts.length ||
    candidate.primaryProjectionStatus !== "schema_gap" ||
    candidate.projectionIssues.some(
      (issue) => issue !== "card_semantics_unavailable",
    )
  )
    return candidate;
  return {
    ...candidate,
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    confidence: "high",
    evidence: [
      ...candidate.evidence,
      "Current installed-breaker repair Engine offer bound to its full price",
    ],
  };
}
