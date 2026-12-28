import type { AiDecisionInput } from "@netgrid/shared";
import type { RunnerAccessTrashImpactAssessment } from "../../access/runner-access-trash-impact";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type {
  RunnerRunAccessCommitmentSignal,
  RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import type { RunnerEconomyPosture } from "../../runner-run-target-evaluation";
import { assessRunnerAccessTrashImpact } from "./runner-access-trash-impact";

type TrashOffer = {
  actionId: string;
  impact: RunnerAccessTrashImpactAssessment;
};

// Only the common budget and decline evidence need a single reference offer.
function compareTrashOffers(a: TrashOffer, b: TrashOffer) {
  return (
    Number(b.impact.recommendation === "trash") -
      Number(a.impact.recommendation === "trash") ||
    b.impact.margin - a.impact.margin ||
    a.impact.generalCreditCost - b.impact.generalCreditCost ||
    a.impact.additionalReserveDeficit - b.impact.additionalReserveDeficit ||
    a.impact.trashCost - b.impact.trashCost ||
    (a.actionId < b.actionId ? -1 : a.actionId > b.actionId ? 1 : 0)
  );
}

export function assessCurrentAccessWindow(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  parentCommitment: RunnerRunAccessCommitmentSignal | undefined,
  admitted: Record<string, RunnerRunWindowActionAssessment>,
) {
  const accessed = input.playerView.run?.accessedCard;
  const unchanged = {
    actionAssessments: admitted,
    accessCommitment: parentCommitment,
  };
  if (!accessed?.known || !accessed.definitionId) return unchanged;

  const actions = currentLegalActionsById(input);
  const actionAssessments = { ...admitted };
  const exactParentTarget = parentCommitment?.knownTargetDefinitionIds.includes(
    accessed.definitionId,
  );
  let best: TrashOffer | undefined;
  let parentReservedCredits: number | undefined;
  for (const action of actions.values()) {
    if (
      action.type !== "trash_accessed_card" ||
      action.source !== accessed.instanceId
    )
      continue;
    const prior = admitted[action.actionId];
    if (!prior?.admissible) continue;
    parentReservedCredits ??= exactParentTarget
      ? 0
      : reservedAccessTrashCredits(input, parentCommitment);
    const impact = assessRunnerAccessTrashImpact({
      input,
      trashAction: action,
      economyReserve: economy.desiredCreditReserve,
      minimumCreditFloor: economy.minimumCreditFloor,
      parentReservedCredits,
    });
    if (!impact) continue;
    const offer = { actionId: action.actionId, impact };
    if (!best || compareTrashOffers(offer, best) < 0) best = offer;
    actionAssessments[action.actionId] = {
      ...prior,
      value: impact.margin,
      accessTrash: {
        generalCreditCost: impact.generalCreditCost,
        recommendation: impact.recommendation,
      },
      evidenceCodes: [...prior.evidenceCodes, ...impact.evidenceCodes],
    };
  }
  if (!best) return unchanged;

  // Declining forgoes the best admitted payment. Each payment above
  // remains independently priced, including equal offers from other sources.
  for (const { actionId, type } of actions.values()) {
    const prior = admitted[actionId];
    if (type !== "decline_trash" || !prior?.admissible) continue;
    actionAssessments[actionId] = {
      ...prior,
      value: -best.impact.margin,
      evidenceCodes: [...prior.evidenceCodes, ...best.impact.evidenceCodes],
    };
  }
  return { actionAssessments, accessCommitment: accessCommitment(best.impact) };
}

function accessCommitment(
  impact: RunnerAccessTrashImpactAssessment,
): RunnerRunAccessCommitmentSignal {
  const accessedDefinitionId = impact.targetDefinitionId;
  if (impact.recommendation === "trash") {
    return {
      payoff: "trash_affordable",
      intendedAction: "trash",
      knownTargetDefinitionIds: [accessedDefinitionId],
      trashBudget: impact.generalCreditCost,
      evidenceCode: "access_window_canonical_impact_trash",
    };
  }
  return {
    payoff:
      impact.additionalReserveDeficit > 0
        ? "trash_unaffordable"
        : "known_low_value",
    intendedAction: "decline",
    knownTargetDefinitionIds: [accessedDefinitionId],
    trashBudget: 0,
    evidenceCode:
      impact.additionalReserveDeficit > 0
        ? "access_window_trash_deferred_by_bound_reserve"
        : "access_window_visible_impact_below_cost",
  };
}

export function reservedAccessTrashCredits(
  input: AiDecisionInput,
  commitment: RunnerRunAccessCommitmentSignal | undefined,
): number {
  if (!commitment) return 0;
  if (
    typeof commitment.trashBudget === "number" &&
    Number.isFinite(commitment.trashBudget) &&
    commitment.trashBudget >= 0
  )
    return commitment.trashBudget;
  if (
    commitment.intendedAction !== "trash" &&
    (commitment.trashBudget === "unknown" ||
      commitment.trashBudget === "not_applicable")
  )
    return 0; // No committed trash objective reserves general credits.
  throw new PlanResolutionFailure("missing_action_semantics", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    owner: "plan_module",
    removalCondition:
      "A committed Runner trash objective requires a known nonnegative general-credit budget from its access owner.",
  });
}
