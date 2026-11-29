import type { AiDecisionInput } from "@netgrid/shared";
import { currentRunnerHandRepairFacts } from "../../actions/runner-maintenance-hand-repair-facts";
import type { RunnerDevelopmentSignal } from "./development-types";

export function runnerHandRepairDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    const q = currentRunnerHandRepairFacts(input, action);
    if (!q) return [];
    const retainedCards = Math.min(
      Math.max(0, input.playerView.own.gripOrHq.length - q.handLimitBefore),
      q.handLimitAfter - q.handLimitBefore,
    );
    return [
      {
        developmentId: `hand_repair:${q.sourceCardInstanceId}`,
        definitionId: q.sourceDefinitionId,
        phase: "execute",
        purposeCode: "restore_current_hand_capacity",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_state.repair"],
        actionIds: [action.actionId],
        priorityClass: retainedCards > 0 ? "P4" : "P6",
        value:
          retainedCards > 0
            ? retainedCards * 120
            : -q.cost.clicks - q.cost.credits,
        evidenceCode:
          retainedCards > 0
            ? "runner_hand_repair_preserves_current_cards"
            : "runner_hand_repair_has_no_current_capacity_need",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
