import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { RunnerDevelopmentInstallServices } from "./development-services";
import type { RunnerHandDevelopmentEvaluation } from "./hand-development-evaluation";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

const source = "runner.draw_then_optional_grip_install";

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "runner" || choice?.source !== source) return;
  const action = exactCurrentChoiceAction(input, choice);
  const rule =
    choice.sourceCardDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
          .runnerEventLongtail;
  if (
    !action ||
    rule?.kind !== "draw_then_optional_grip_install" ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 0 ||
    choice.maxSelections !== 1 ||
    choice.visibility !== "hidden_info_barrier" ||
    !choice.sourceCardInstanceId ||
    !choice.options.length ||
    choice.options.some(
      (o) =>
        !o.card?.known ||
        !o.runnerInstallAction ||
        o.runnerInstallAction.payload?.cardId !== o.card.instanceId ||
        o.runnerInstallAction.expiresAtStateVersion !==
          input.playerView.stateVersion,
    )
  )
    throw Error("runner_optional_grip_install_engine_binding_invalid");
  return { choice, action };
}

/** Development re-evaluates the now visible hand, using only actual Engine routes.
 * Decline is an explicit decision when every route has nonpositive utility or
 * requires an unacceptable memory sacrifice. It is never error recovery. */
export function optionalGripInstallDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  evaluateOption: (
    optionId: string,
    memory?: import("../../runtime/runner-program-install-trash-policy").RunnerProgramInstallTrashAssessment,
  ) => readonly RunnerHandDevelopmentEvaluation[],
  assess: RunnerDevelopmentInstallServices["assessCard"],
): RunnerDevelopmentSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("runner_optional_grip_install_semantics_missing");
  const ranked = f.choice.options
    .flatMap((option) => {
      const quote = option.runnerInstallAction!;
      const memory = quote.payload?.runnerProgramTrashBeforeInstall === true;
      const assessment = memory ? assess(input, option.card!) : undefined;
      if (
        memory &&
        (!assessment?.canFreeRequiredMemory ||
          !assessment.selectedCandidates.length ||
          assessment.selectedCandidates.some((c) => !c.acceptable) ||
          assessment.memoryFreedBySelectedCandidates <
            assessment.requiredMemoryToFree)
      )
        return [];
      const evaluation = evaluateOption(option.id, assessment).find(
        (e) => e.cardInstanceId === option.value,
      );
      if (!evaluation)
        throw Error("runner_optional_grip_install_hand_evaluation_missing");
      if (!evaluation.persistentInstallEvaluation)
        throw Error(
          "runner_optional_grip_install_persistent_evaluation_missing",
        );
      const fit = evaluation.persistentInstallEvaluation.finalInstallFit;
      if (fit <= 0) return [];
      return [
        {
          option,
          fit,
          cost: quote.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
          memory,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.fit - a.fit ||
        Number(a.memory) - Number(b.memory) ||
        a.cost - b.cost ||
        a.option.id.localeCompare(b.option.id),
    );
  const selected = ranked[0]?.option;
  return [
    {
      developmentId: `optional-grip-install:${f.choice.choiceId}`,
      targetKind: "capability",
      definitionId: f.choice.sourceCardDefinitionId!,
      phase: "resolve_event_install_choice",
      purposeCode: "resolve_current_optional_grip_install",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [f.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode: selected
        ? "postdraw_current_hand_install"
        : "postdraw_no_productive_install",
      optionalGripInstallChoice: {
        choiceId: f.choice.choiceId,
        actionId: f.action.actionId,
        stateVersion: input.playerView.stateVersion,
        sourceCardId: f.choice.sourceCardInstanceId!,
        selectedOptionIds: selected ? [selected.id] : [],
        ...(selected
          ? { targetCardInstanceId: selected.card!.instanceId }
          : {}),
      },
    },
  ];
}

export function selectedOptionalGripInstall(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.optionalGripInstallChoice;
  if (
    !f ||
    current?.kind !== "development" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceCardId !== f.choice.sourceCardInstanceId ||
    !current.signal.actionIds.includes(action.actionId) ||
    binding.selectedOptionIds.length > 1 ||
    binding.selectedOptionIds.some(
      (id) => !f.choice.options.some((o) => o.id === id),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current optional install to the Development executor and its exact post-draw Engine choice.",
    );
  return binding.selectedOptionIds;
}
