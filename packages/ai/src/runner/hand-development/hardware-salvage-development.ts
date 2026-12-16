import type { AiDecisionInput } from "@netgrid/shared";
import { runnerHardwareSalvageFacts } from "../../actions/runner-hardware-salvage-facts";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import type { RunnerDevelopmentSignal } from "./development-types";

export function hardwareSalvageDevelopments(
  input: AiDecisionInput,
  keep?: DiscardKeepScorer,
) {
  const hand = input.playerView.own.gripOrHq;
  if (!keep || hand.length < 3) return [];
  return input.legalActions.flatMap((action) => {
    const facts = runnerHardwareSalvageFacts(input, action);
    if (!facts || facts.credits <= 1) return [];
    const disposition = keep(input, facts.card).planDisposition;
    const duplicate = hand.some(
      (x) =>
        x.known &&
        x.definitionId === facts.card.definitionId &&
        x.instanceId !== facts.card.instanceId,
    );
    if (
      (!duplicate &&
        disposition !== "redundant" &&
        disposition !== "currently_dead") ||
      ["current_plan_route", "support_for_need", "campaign_hold"].includes(
        disposition ?? "",
      )
    )
      return [];
    return [
      {
        developmentId: `salvage:${facts.source.instanceId}:${facts.card.instanceId}`,
        definitionId: facts.source.definitionId!,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "convert_expendable_hardware_to_liquid_credits",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_ability.trigger"],
        actionIds: [action.actionId],
        priorityClass: facts.credits >= 3 ? "P3" : "P4",
        value: 120 + facts.credits * 90,
        evidenceCode: `runner_salvage_expendable_hardware_credit_gain:${facts.credits}`,
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
