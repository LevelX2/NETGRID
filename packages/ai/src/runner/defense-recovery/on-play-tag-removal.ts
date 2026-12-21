import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { DefenseState, OnPlayTagRemovalBinding } from "./defense-types";

export function isRunnerTagRemovalChoice(source: string | undefined) {
  return (
    source === "runner.on_play_remove_tags" ||
    source === "runner.post_tag_receipt_remove_one"
  );
}

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    !choice ||
    !isRunnerTagRemovalChoice(choice.source)
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const tags = input.playerView.own.tags;
  const receipt = choice.source === "runner.post_tag_receipt_remove_one";
  const amounts = choice.options.map((o) =>
    receipt ? o.value : o.metadata?.amount,
  );
  if (
    !action ||
    choice.side !== "runner" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.sourceCardInstanceId ||
    !choice.sourceCardDefinitionId ||
    typeof tags !== "number" ||
    !Number.isSafeInteger(tags) ||
    tags < 1 ||
    (receipt
      ? amounts.length !== 2 || !input.playerView.run
      : amounts.length < 2) ||
    amounts.some(
      (n, i) =>
        typeof n !== "number" ||
        !Number.isSafeInteger(n) ||
        n < 0 ||
        n > tags ||
        n !== amounts.length - 1 - i ||
        choice.options[i]!.value !== n ||
        choice.options[i]!.id !== `remove_${n}` ||
        choice.options[i]!.selectable === false,
    )
  )
    throw Error("runner_on_play_tag_choice_facts_invalid");
  return {
    choice,
    action,
    selectedOptionId:
      choice.source === "runner.post_tag_receipt_remove_one" && tags > 1
        ? "remove_0"
        : choice.options[0]!.id,
  };
}

/** Defense takes the largest current, free tag reduction; no future hand is inferred. */
export function onPlayTagRemovalBinding(
  input: AiDecisionInput,
): OnPlayTagRemovalBinding | undefined {
  const f = facts(input);
  if (!f) return;
  return {
    actionId: f.action.actionId,
    choiceId: f.choice.choiceId,
    stateVersion: input.playerView.stateVersion,
    sourceCardInstanceId: f.choice.sourceCardInstanceId!,
    sourceDefinitionId: f.choice.sourceCardDefinitionId!,
    selectedOptionId: f.selectedOptionId,
    optionIds: f.choice.options.map((o) => o.id),
  };
}

export function selectedOnPlayTagRemoval(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.defense_and_recovery" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as DefenseState | undefined;
  const bound = current?.signals.onPlayTagRemovalBinding;
  if (
    !f ||
    !executor ||
    current?.kind !== "defense" ||
    current.phase !== "choose_tag_removal" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    bound?.stateVersion !== input.playerView.stateVersion ||
    bound.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    bound.choiceId !== f.choice.choiceId ||
    bound.sourceCardInstanceId !== f.choice.sourceCardInstanceId ||
    bound.sourceDefinitionId !== f.choice.sourceCardDefinitionId ||
    bound.optionIds.length !== f.choice.options.length ||
    bound.optionIds.some((id, i) => id !== f.choice.options[i]!.id) ||
    bound.selectedOptionId !== f.selectedOptionId
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current tag-removal choice to Defense, its step, source and exact Engine choice.",
    );
  return [bound.selectedOptionId];
}
