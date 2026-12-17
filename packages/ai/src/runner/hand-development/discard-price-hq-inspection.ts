import type { AiDecisionInput } from "@netgrid/shared";
import { discardPriceHqInspectionFacts } from "../../actions/discard-price-hq-inspection-facts";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import type { RunnerDevelopmentSignal } from "./development-types";

export function discardPriceHqInspectionDevelopments(
  input: AiDecisionInput,
  keep?: DiscardKeepScorer,
): RunnerDevelopmentSignal[] {
  if (!keep || input.playerView.own.gripOrHq.length < 3) return [];
  return input.legalActions.flatMap((action) => {
    const facts = discardPriceHqInspectionFacts(input, action);
    if (!facts || facts.count < 2) return [];
    const disposition = keep(input, facts.discard).planDisposition;
    const duplicate = input.playerView.own.gripOrHq.some(
      (other) =>
        other.known &&
        other.instanceId !== facts.discard.instanceId &&
        other.definitionId === facts.discard.definitionId,
    );
    const expendable =
      duplicate ||
      disposition === "currently_dead" ||
      disposition === "redundant";
    if (
      !expendable ||
      disposition === "current_plan_route" ||
      disposition === "support_for_need" ||
      disposition === "campaign_hold"
    )
      return [];
    return [
      {
        developmentId: `discard_hq_inspection:${action.actionId}`,
        targetKind: "capability",
        definitionId: facts.source.definitionId!,
        phase: "execute",
        purposeCode: "private_hq_information_for_redundant_card",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_ability.trigger"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: 800 + facts.count * 85,
        evidenceCode: `private_hq_discard_inspection_count:${facts.count}`,
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
