import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { corpDrawCandidatePreservesHandCapacity } from "./hand-overflow";
import type { CorpHandManagementSignal } from "./hand-management-types";
import { corpZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { requireCorpMandatoryGrossDrawCount } from "../../runtime/corp-draw-action-facts";

export function corpDrawHorizonPreservationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  agendaCount: number,
): CorpHandManagementSignal[] {
  const { own, stateVersion, timingPoint } = input.playerView;
  const remaining = own.stackOrRdCount;
  const handSize = own.gripOrHq.length;
  if (
    input.side !== "corp" ||
    !Number.isSafeInteger(remaining) ||
    remaining < 0
  )
    return [];
  return candidates.flatMap((candidate): CorpHandManagementSignal[] => {
    const projection = candidate.economyProjection;
    const pileDelta = projection?.netDrawPileDelta;
    if (
      pileDelta === undefined ||
      !Number.isSafeInteger(pileDelta) ||
      pileDelta <= 0
    )
      return [];
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.side !== "corp" ||
      action.expiresAtStateVersion !== stateVersion ||
      action.timingPoint !== timingPoint ||
      action.targetRequirements.length > 0 ||
      (action.choiceRequirements?.length ?? 0) > 0 ||
      projection?.source !== "legal_action_payload" ||
      projection.reliability !== "guaranteed" ||
      projection.confidence !== "high" ||
      !Number.isSafeInteger(projection.netHandDelta) ||
      handSize + projection.netHandDelta < 0 ||
      !corpDrawCandidatePreservesHandCapacity(input, candidate)
    )
      return [];
    const transition = corpZoneTransitionProjectionStatus(candidate, action);
    if (
      transition.status !== "guaranteed" ||
      transition.projection.netRdDelta !== pileDelta ||
      transition.projection.netHqDelta !== projection.netHandDelta
    )
      return [];
    const mandatoryBefore = requireCorpMandatoryGrossDrawCount(input);
    const mandatoryAfter = transition.projection.mandatoryGrossDrawCountAfter;
    const remainingAfter = remaining + pileDelta;
    const closesShortfall =
      remaining < mandatoryBefore && remainingAfter >= mandatoryAfter;
    const buildsBuffer =
      remaining >= mandatoryBefore &&
      remaining < 3 &&
      remainingAfter >= Math.max(3, mandatoryAfter);
    if (!closesShortfall && !buildsBuffer) return [];
    return [
      {
        handPlanId: `preserve-draw-horizon:${candidate.actionId}`,
        phase: "preserve_draw_horizon",
        actionIds: [candidate.actionId],
        exactActionRoute: true,
        agendaCount,
        handSize,
        maximumHandSize: own.maxHandSize,
        priorityClass: closesShortfall ? "P2" : "P3",
        concretePurposeCode:
          "Restore the mandatory draw horizon through the exact Engine-quoted zone transition, then revalidate.",
        value: 100 + pileDelta,
        evidenceCode: `corp_preserve_draw_horizon:${remaining}:${remainingAfter}`,
      },
    ];
  });
}
