import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import { runnerCandidateExecutesHeapRecovery } from "./development-search-targets";
import { currentPostBreakDerezRepairFacts } from "../../actions/post-break-derez-repair-facts";

export function runnerDevelopmentDerezRepairDispositions(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  boundActionIds: ReadonlySet<string>;
  existingDispositions: readonly PlanActionDisposition[];
}): PlanActionDisposition[] {
  return params.candidates.flatMap((candidate) => {
    const action = params.input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      !currentPostBreakDerezRepairFacts(params.input, action) ||
      params.boundActionIds.has(candidate.actionId) ||
      params.existingDispositions.some((d) => d.actionId === candidate.actionId)
    )
      return [];
    // The same Development discovery admitted no funded conditional consumer.
    // The supported state action retains its owner without forcing a repair.
    return [
      {
        actionId: candidate.actionId,
        ownerModuleId: "runner.develop_board_and_hand",
        disposition: "explicitly_nonproductive",
        evidenceCode:
          "runner_post_break_derez_repair_has_no_bound_funded_consumer",
      },
    ];
  });
}

export function runnerDevelopmentHeapRecoveryDispositions(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  boundActionIds: ReadonlySet<string>;
  existingDispositions: readonly PlanActionDisposition[];
}): PlanActionDisposition[] {
  const result: PlanActionDisposition[] = [];
  for (const candidate of params.candidates) {
    if (
      candidate.actionType !== "activated_card_ability" ||
      candidate.primaryProjectionStatus !== "projected" ||
      candidate.abilityBindingMethod !== "canonical_capability_id" ||
      !runnerCandidateExecutesHeapRecovery(params.input, candidate) ||
      params.boundActionIds.has(candidate.actionId) ||
      params.existingDispositions.some(
        (entry) => entry.actionId === candidate.actionId,
      )
    ) {
      continue;
    }
    // Discovery uses the same exact Heap contract to bind a target that the
    // retained hand can use. A legal installed search without that target is
    // still Development's responsibility; it must not become an unowned action.
    result.push({
      actionId: candidate.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_heap_recovery_has_no_retained_hand_value",
    });
  }
  return result;
}
