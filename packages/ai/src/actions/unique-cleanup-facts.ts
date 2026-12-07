import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { exactCurrentChoiceAction } from "../runtime/plan-bound-choice-contract";

export const UNIQUE_CLEANUP_SOURCE = "rules.unique_cleanup";
export type UniqueCleanupBinding = {
  choiceId: string;
  actionId: string;
  stateVersion: number;
  optionIds: string[];
  selectedOptionId: string;
  keptInstanceId: string;
};

/** Facts about an Engine-owned rule choice, never an independent Unique rule. */
export function currentUniqueCleanup(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (choice?.source !== UNIQUE_CLEANUP_SOURCE) return;
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    choice.side !== input.side ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length < 2 ||
    choice.options.some(
      (option) =>
        !option.card?.known ||
        !option.card.definitionId ||
        option.card.owner !== input.side ||
        option.value !== option.card.instanceId ||
        option.selectable === false ||
        option.card.definitionId !== choice.options[0]?.card?.definitionId,
    )
  )
    throw Error("unique_cleanup_engine_facts_incomplete");
  return {
    choice,
    action,
    options: choice.options.map((option) => ({ option, card: option.card! })),
  };
}

export function uniqueCleanupBinding(
  input: AiDecisionInput,
  optionId: string,
): UniqueCleanupBinding {
  const facts = currentUniqueCleanup(input);
  const option = facts?.options.find((entry) => entry.option.id === optionId);
  if (!facts || !option) throw Error("unique_cleanup_keep_option_invalid");
  return {
    choiceId: facts.choice.choiceId,
    actionId: facts.action.actionId,
    stateVersion: input.playerView.stateVersion,
    optionIds: facts.choice.options.map((entry) => entry.id),
    selectedOptionId: optionId,
    keptInstanceId: option.card.instanceId,
  };
}

export function boundUniqueCleanupSelection(
  input: AiDecisionInput,
  action: LegalAction,
  binding: UniqueCleanupBinding | undefined,
): string[] {
  const facts = currentUniqueCleanup(input);
  if (
    !facts ||
    !binding ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.actionId !== action.actionId ||
    action.actionId !== facts.action.actionId ||
    binding.optionIds.length !== facts.choice.options.length ||
    binding.optionIds.some(
      (id) => !facts.choice.options.some((entry) => entry.id === id),
    ) ||
    !facts.options.some(
      (entry) =>
        entry.option.id === binding.selectedOptionId &&
        entry.card.instanceId === binding.keptInstanceId,
    )
  )
    throw Error("unique_cleanup_plan_binding_invalid");
  return [binding.selectedOptionId];
}
