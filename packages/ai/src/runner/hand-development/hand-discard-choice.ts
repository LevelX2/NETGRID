import {
  chooseMatchedExchange,
  matchedRunnerDiscardSource,
} from "./matched-discard-assessment";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  selectDiscardCardKeys,
  type DiscardKeepScorer,
} from "../../runtime/discard-choice-selection";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

export const handDiscardChoiceSource = "card_effect.discard_from_grip";
function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    (choice?.source !== handDiscardChoiceSource &&
      choice?.source !== matchedRunnerDiscardSource)
  )
    return;
  const matched = choice.source === matchedRunnerDiscardSource;
  const action = exactCurrentChoiceAction(input, choice);
  const c = choice.continuation;
  if (
    !action ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "hidden_info_barrier" ||
    (matched
      ? choice.minSelections !== 0 || choice.maxSelections < 1
      : c?.family !== "card_effect_discard_from_grip" ||
        c.createdAtStateVersion !== input.playerView.stateVersion ||
        c.sourceCardInstanceId !== choice.sourceCardInstanceId ||
        c.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
        choice.minSelections < 1 ||
        choice.minSelections !== choice.maxSelections) ||
    !choice.sourceCardDefinitionId ||
    !choice.sourceCardInstanceId ||
    choice.options.some((o) => !o.card?.known)
  )
    throw Error("hand_discard_development_binding_invalid");
  return { choice, action, matched };
}

/** The hand-development owner ranks the actual hand after all draw responses. */
export function handDiscardDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  keepScore?: DiscardKeepScorer,
): RunnerDevelopmentSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (
    !keepScore ||
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      f.action,
      "Bind mandatory hand discard to Development's current hand valuation.",
    );
  const candidatesForDiscard = f.choice.options
    .filter((o) => o.selectable !== false)
    .map((option) => ({
      key: option.id,
      label: option.label,
      card: option.card!,
    }));
  if (candidatesForDiscard.length < f.choice.minSelections)
    throw Error("hand_discard_development_assessment_missing");
  const selectedOptionIds = f.matched
    ? chooseMatchedExchange(
        input,
        candidatesForDiscard,
        f.choice.maxSelections,
        keepScore,
      )
    : selectDiscardCardKeys(
        input,
        candidatesForDiscard,
        f.choice.minSelections,
        (currentInput, card) => {
          const score = keepScore(currentInput, card);
          if (!Number.isFinite(score.total))
            throw Error("hand_discard_development_assessment_missing");
          return score;
        },
      );
  return [
    {
      developmentId: `hand-discard:${f.choice.choiceId}`,
      targetKind: "capability",
      definitionId: f.choice.sourceCardDefinitionId!,
      phase: "execute",
      purposeCode: "discard_lowest_value_hand_cards",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [f.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode: "hand_discard_current_hand_value",
      handDiscardChoice: {
        choiceId: f.choice.choiceId,
        actionId: f.action.actionId,
        stateVersion: input.playerView.stateVersion,
        sourceCardId: f.choice.sourceCardInstanceId!,
        optionIds: f.choice.options.map((o) => o.id),
        selectedOptionIds,
      },
    },
  ];
}

function binding(
  input: AiDecisionInput,
  action: LegalAction,
  moduleState: unknown,
) {
  const state = moduleState as DevelopmentState | undefined;
  const b =
    state?.kind === "development" ? state.signal.handDiscardChoice : undefined;
  if (!b) return;
  const f = facts(input);
  if (
    !f ||
    b.stateVersion !== input.playerView.stateVersion ||
    b.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    b.choiceId !== f.choice.choiceId ||
    b.sourceCardId !== f.choice.sourceCardInstanceId ||
    b.optionIds.length !== f.choice.options.length ||
    b.optionIds.some((id, i) => f.choice.options[i]?.id !== id) ||
    b.selectedOptionIds.length < f.choice.minSelections ||
    b.selectedOptionIds.length > f.choice.maxSelections ||
    new Set(b.selectedOptionIds).size !== b.selectedOptionIds.length ||
    b.selectedOptionIds.some(
      (id) =>
        !f.choice.options.some((o) => o.id === id && o.selectable !== false),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the exact assessed hand discard and current options.",
    );
  return b;
}

export function selectedHandDiscard(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const b = binding(input, action, executor?.moduleState);
  if (!b || portfolio?.stateVersion !== input.playerView.stateVersion)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Hand discard needs its current Development executor.",
    );
  return [...b.selectedOptionIds];
}

export function boundHandDiscardProjection(
  input: AiDecisionInput,
  moduleState: unknown,
) {
  const state = moduleState as DevelopmentState | undefined;
  const b =
    state?.kind === "development" ? state.signal.handDiscardChoice : undefined;
  if (!b) return;
  const action = input.legalActions.find((a) => a.actionId === b.actionId);
  if (!action || !binding(input, action, moduleState))
    throw Error("hand_discard_step_unbound");
  return {
    liquidCreditCost: 0,
    boundaryKind: "engine_continuation" as const,
    immediateOutcomeCodes: ["bound_hand_discard"],
  };
}
