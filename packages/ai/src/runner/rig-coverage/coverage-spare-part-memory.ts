import type { AiDecisionInput } from "@netgrid/shared";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { assessRunnerSparePartMemoryRoutes } from "../hand-development/spare-part-memory-development";
import type { RunnerDevelopmentInstallServices } from "../hand-development/development-services";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/runner-hand-development-types";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";

/** Continue the existing coverage project through its current memory preparation.
 * Development evaluates donors and sacrificed rig value; coverage binds its exact answer. */
export function bindRunnerSparePartMemoryCoverage(
  input: AiDecisionInput,
  gaps: readonly RunnerCoverageGapSignal[],
  development: readonly RunnerHandDevelopmentEvaluation[],
  keepScore: DiscardKeepScorer | undefined,
  assessProgram: RunnerDevelopmentInstallServices["assessCard"],
): RunnerCoverageGapSignal[] {
  const routes = assessRunnerSparePartMemoryRoutes(
    input,
    development,
    keepScore,
    assessProgram,
  );
  return gaps.map((gap) => {
    if (gap.preparationActionIds?.length || gap.sameTurnRunConversion)
      return gap;
    const route = routes.find(
      (r) =>
        r.beneficiary &&
        r.beneficiary.definitionId === gap.handAnswerDefinitionId,
    );
    if (!route) return gap;
    return {
      ...gap,
      preparationActionIds: [route.action.actionId],
      memorySupportActionIds: [route.action.actionId],
      recoveryEvidenceCodes: [
        ...(gap.recoveryEvidenceCodes ?? []),
        "coverage_current_spare_part_memory_preparation",
        `memory_consumer:${route.beneficiary!.cardInstanceId}`,
        `spare_part_recovery_value:${route.retainedValue}`,
      ],
    };
  });
}
