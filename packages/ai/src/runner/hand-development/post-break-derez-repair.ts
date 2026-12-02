import type { AiDecisionInput } from "@netgrid/shared";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { currentPostBreakDerezRepairFacts } from "../../actions/post-break-derez-repair-facts";
import { continuingPostBreakDerezProfile } from "../../run-analysis/post-break-derez-profile";
import { assessPostBreakDerezInvestment } from "./post-break-derez-development";
import type { RunnerDevelopmentSignal } from "./development-types";

export function runnerPostBreakDerezRepairDevelopments(
  input: AiDecisionInput,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    const facts = currentPostBreakDerezRepairFacts(input, action);
    if (
      !facts ||
      input.playerView.own.clicks < facts.cost.clicks ||
      (input.playerView.own.rig ?? []).some(
        (c) =>
          c.instanceId !== facts.sourceCardInstanceId &&
          !c.maintenance &&
          continuingPostBreakDerezProfile(c.definitionId),
      )
    )
      return [];
    const readiness = assessPostBreakDerezInvestment(
      input,
      facts.sourceDefinitionId,
      facts.cost.credits,
      targets,
      economy,
    );
    if (!readiness?.admitted) return [];
    return [
      {
        developmentId: `post_break_derez_repair:${facts.sourceCardInstanceId}`,
        definitionId: facts.sourceDefinitionId,
        phase: "execute",
        purposeCode: "restore_funded_post_break_derez_option",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_state.repair"],
        actionIds: [action.actionId],
        priorityClass: "P5",
        value: readiness.value,
        evidenceCode: "runner_post_break_derez_repair_has_funded_consumer",
        evidenceCodes: readiness.evidenceCodes,
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
