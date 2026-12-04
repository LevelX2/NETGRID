import {
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { continuingPostBreakDerezRepairProfile } from "../run-analysis/post-break-derez-profile";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

function offer(action: LegalAction, definitionId: number | undefined) {
  if (
    action.type !== "repair_card" ||
    action.side !== "runner" ||
    !continuingPostBreakDerezRepairProfile(definitionId)
  )
    return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      owner: "action_semantics",
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      removalCondition:
        "Bind the ordinary continuing-derez repair to its exact current source and full Engine payment.",
    });
  };
  const cost = action.costs.length === 1 ? action.costs[0] : undefined;
  if (
    action.timingPoint !== "runner_action.main" ||
    action.payload?.cardId !== action.source ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length ||
    !cost ||
    Object.keys(cost).some((key) => !["credits", "clicks"].includes(key)) ||
    !Number.isSafeInteger(cost.clicks) ||
    cost.clicks! < 1 ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits! < 0
  )
    return fail();
  return {
    sourceCardInstanceId: action.source,
    sourceDefinitionId: definitionId!,
    cost: {
      clicks: cost.clicks!,
      credits: runnerMaintenancePayment(action)?.poolCredits ?? cost.credits!,
    },
  };
}

export function currentPostBreakDerezRepairFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const q = offer(action, source?.definitionId);
  if (
    !q ||
    input.side !== "runner" ||
    input.playerView.activeSide !== "runner" ||
    input.playerView.run ||
    !actionMatchesCurrentDecision(input, action) ||
    !source?.known ||
    source.type !== "program" ||
    !source.maintenance ||
    source.owner !== "runner" ||
    source.controller !== "runner"
  )
    return;
  return { ...q, source };
}

/** Mechanical state operation only; the Development owner supplies its need. */
export function applyPostBreakDerezRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = offer(action, candidate.sourceDefinitionId);
  if (
    !q ||
    candidate.actorSide !== "runner" ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    candidate.costProfile.creditCost !== q.cost.credits ||
    candidate.costProfile.clickCost !== q.cost.clicks ||
    candidate.costProfile.additionalCosts.length
  )
    return candidate;
  return {
    ...candidate,
    semanticActionType: "card_state.repair",
    primaryProjectionStatus: "projected",
    confidence: "high",
    projectionIssues: candidate.projectionIssues.filter(
      (i) =>
        ![
          "ability_unresolved",
          "card_semantics_unavailable",
          "schema_gap",
        ].includes(i),
    ),
    evidence: [
      ...candidate.evidence,
      "Current Engine repair restores only the known continuing-derez function; no future use is granted",
    ],
  };
}
