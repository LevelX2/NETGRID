import { currentLegalActionsById } from "../../actions/current-legal-action";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type { RunnerProgramInstallTrashAssessment } from "../../runtime/runner-program-install-trash-policy";
import {
  runnerCandidateIsOptionalProgramTrashInstall,
  runnerOptionalProgramTrashInstallDuplicatesInstalledDefinition,
} from "../../runtime/runner-development-action-facts";
import {
  runnerCandidateSourceDefinitionId,
  sameRunnerInstallVariant,
  runnerInstallSourceInstanceId,
} from "../../runtime/runner-action-source-facts";

export function runnerDevelopmentProgramTrashInstallDispositions(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[];
  independentlyOwnedActionIds: ReadonlySet<string>;
  existingDispositions: readonly PlanActionDisposition[];
  assessAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => RunnerProgramInstallTrashAssessment | undefined;
}): PlanActionDisposition[] {
  const {
    input,
    candidates,
    handDevelopment,
    independentlyOwnedActionIds: specializedEconomyActionIds,
    existingDispositions: dispositions,
    assessAction: runnerProgramInstallTrashAssessmentForAction,
  } = params;
  const actions = currentLegalActionsById(input);
  const result: PlanActionDisposition[] = [];
  const add = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => {
    result.push({
      actionId,
      ownerModuleId,
      evidenceCode,
      disposition: "explicitly_nonproductive",
    });
  };
  for (const candidate of candidates) {
    if (candidate.semanticActionType !== "install.card") {
      continue;
    }
    const legalAction = actions.get(candidate.actionId);
    if (!legalAction) continue;
    const optionalProgramTrashInstall =
      runnerCandidateIsOptionalProgramTrashInstall(input, candidate);
    if (
      optionalProgramTrashInstall &&
      dispositions.some((entry) => entry.actionId === candidate.actionId)
    ) {
      continue;
    }
    const sacrificeAssessment =
      optionalProgramTrashInstall && legalAction
        ? runnerProgramInstallTrashAssessmentForAction(input, legalAction)
        : undefined;
    if (
      sacrificeAssessment?.memoryRequired === true &&
      !sacrificeAssessment.canFreeRequiredMemory
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_program_trash_install_has_no_acceptable_sacrifice",
      );
      continue;
    }
    if (specializedEconomyActionIds.has(candidate.actionId)) {
      continue;
    }
    const sourceCardInstanceId = runnerInstallSourceInstanceId(
      candidate,
      legalAction,
    );
    if (!sourceCardInstanceId) continue;
    if (!optionalProgramTrashInstall) continue;
    const sourceDefinitionId = runnerCandidateSourceDefinitionId(
      input,
      candidate,
    );
    const duplicateDefinitionAlreadyInstalled =
      runnerOptionalProgramTrashInstallDuplicatesInstalledDefinition(
        input,
        candidate,
      );
    if (duplicateDefinitionAlreadyInstalled) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        `runner_program_trash_install_rejected_duplicate_definition:${sourceDefinitionId}`,
      );
      continue;
    }
    const directInstallAvailable =
      candidates.some(
        (alternative) =>
          alternative.semanticActionType === "install.card" &&
          sameRunnerInstallVariant(
            legalAction,
            actions.get(alternative.actionId),
          ),
      ) ||
      handDevelopment.some(
        (evaluation) =>
          evaluation.cardInstanceId === sourceCardInstanceId &&
          evaluation.legalActionId !== undefined &&
          sameRunnerInstallVariant(
            legalAction,
            actions.get(evaluation.legalActionId),
          ),
      );
    if (!directInstallAvailable) continue;
    add(
      candidate.actionId,
      "runner.develop_board_and_hand",
      "runner_program_trash_install_unneeded_direct_install_available",
    );
  }
  return result;
}
