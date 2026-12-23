import { currentVariableAccessDamageOption } from "./variable-access-damage-choice";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { visibleAccessTrashTargetCards } from "./corp-access-installed-trash-choice";
import {
  accessTargetExpiryMatchesCurrentInput,
  currentPaidAccessEffect,
} from "./access-target-expiry";
import {
  type AiDecisionInput,
  type LegalAction,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { currentCorpAccessDamagePaymentQuote } from "../../actions/corp-access-damage-payment-facts";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exactCurrentChoiceAction,
  type PendingChoice,
  type PendingChoiceOptions,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
export function selectedCorpAccessPaymentOptionsFromAmbushPlan(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const moduleState = executor?.moduleState as
    | { kind?: unknown; signal?: CorpAmbushSignal }
    | undefined;
  const binding = moduleState?.signal?.accessPaymentChoiceBinding;
  if (binding?.variableDamage) {
    const current = currentVariableAccessDamageOption(input, action, choice);
    if (
      current &&
      portfolio?.side === "corp" &&
      portfolio.stateVersion === input.playerView.stateVersion &&
      executor?.moduleId === "corp.ambush_and_bluff" &&
      executor.executionState === "executor" &&
      moduleState?.kind === "ambush" &&
      moduleState.signal?.phase === "trigger" &&
      moduleState.signal.sourceDefinitionId === choice.sourceCardDefinitionId &&
      moduleState.signal.sourceInstanceId === choice.sourceCardInstanceId &&
      binding.actionId === action.actionId &&
      binding.choiceId === choice.choiceId &&
      binding.choiceSource === choice.source &&
      binding.observedAtStateVersion === input.playerView.stateVersion &&
      binding.selectedOptionIds.length === 1 &&
      current.id === binding.selectedOptionIds[0] &&
      current.cost === binding.creditCost &&
      JSON.stringify(current.quote) === JSON.stringify(binding.damageQuote) &&
      selectableOptions.some((option) => option.id === current.id)
    )
      return [current.id];
    throw unresolvedChoiceFailure(
      input,
      action,
      "The variable access payment plan lost its bound public outcome.",
    );
  }
  const pay = selectableOptions.find(
    (option) => option.id === "pay" && option.value === "pay",
  );
  if (
    portfolio?.side !== "corp" ||
    portfolio.stateVersion !== input.playerView.stateVersion ||
    executor?.moduleId !== "corp.ambush_and_bluff" ||
    executor.executionState !== "executor" ||
    moduleState?.kind !== "ambush" ||
    moduleState.signal?.phase !== "trigger" ||
    binding?.actionId !== action.actionId ||
    binding.choiceId !== choice.choiceId ||
    binding.choiceSource !== choice.source ||
    binding.observedAtStateVersion !== input.playerView.stateVersion ||
    input.side !== "corp" ||
    exactCurrentChoiceAction(input, choice) !== action ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    selectableOptions.length !== 2 ||
    pay?.metadata?.creditCost !== binding.creditCost ||
    pay.metadata.accessPaymentNoOpCertified !== binding.noOpCertified ||
    choice.sourceCardDefinitionId !== moduleState.signal.sourceDefinitionId ||
    choice.sourceCardInstanceId !== moduleState.signal.sourceInstanceId ||
    !currentPaidAccessEffect(choice, binding.creditCost) ||
    (action.corpAccessDamagePaymentQuote !== undefined &&
      !binding.damageQuote) ||
    (binding.damageQuote !== undefined &&
      JSON.stringify(binding.damageQuote) !==
        JSON.stringify(
          currentCorpAccessDamagePaymentQuote(
            input,
            action,
            choice,
            binding.creditCost,
          ),
        )) ||
    (binding.targetExpiry !== undefined &&
      (binding.noOpCertified ||
        binding.selectedOptionIds[0] !== "decline" ||
        !accessTargetExpiryMatchesCurrentInput(input, binding.targetExpiry))) ||
    binding.selectedOptionIds.length !== 1 ||
    !selectableOptions.some(
      (option) => option.id === binding.selectedOptionIds[0],
    )
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Corp ambush plan must bind the exact current paid-access option and Engine certificate before payload resolution.",
    );
  }
  return [...binding.selectedOptionIds];
}

export function selectedCorpAccessProgramTargetOptionIdsFromResidentAmbushPlan(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const moduleState = executor?.moduleState as
    | { kind?: unknown; signal?: CorpAmbushSignal }
    | undefined;
  const binding = moduleState?.signal?.accessProgramTargetChoiceBinding;
  const optionIds = selectableOptions.map((option) => option.id);
  const selectedCardIds = binding?.selectedOptionIds.flatMap((optionId) => {
    const option = selectableOptions.find((entry) => entry.id === optionId);
    return typeof option?.value === "string" ? [option.value] : [];
  });
  const marking = isChoiceSourceOf(choice.source, "rip.access_mark");
  const exactBinding =
    input.side === "corp" &&
    portfolio?.side === "corp" &&
    portfolio.stateVersion === input.playerView.stateVersion &&
    executor?.moduleId === "corp.ambush_and_bluff" &&
    executor.executionState === "executor" &&
    moduleState?.kind === "ambush" &&
    moduleState.signal?.phase === "trigger" &&
    binding?.actionId === action.actionId &&
    binding.choiceId === choice.choiceId &&
    binding.choiceSource === choice.source &&
    binding.observedAtStateVersion === input.playerView.stateVersion &&
    selectedCardIds?.length === binding.targetProgramInstanceIds.length &&
    selectedCardIds.every(
      (cardId, index) => cardId === binding.targetProgramInstanceIds[index],
    ) &&
    choice.side === "corp" &&
    choice.visibility === (marking ? "public" : "hidden_info_barrier") &&
    choice.minSelections === (marking ? 1 : 0) &&
    (!marking || binding.selectedOptionIds.length === 1) &&
    binding.selectedOptionIds.length <= choice.maxSelections &&
    exactCurrentChoiceAction(input, choice) === action &&
    binding.selectedOptionIds.every((optionId) => optionIds.includes(optionId));
  if (!exactBinding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Corp ambush plan must own and bind the exact accessed-program targets before the choice resolver completes the current Engine payload.",
    );
  }
  return [...binding.selectedOptionIds];
}

export function selectedCorpAccessInstalledTrashOptionIdsFromResidentAmbushPlan(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const moduleState = executor?.moduleState as
    | { kind?: unknown; signal?: CorpAmbushSignal }
    | undefined;
  const binding = moduleState?.signal?.accessInstalledTrashChoiceBinding;
  const optionIds = selectableOptions.map((option) => option.id);
  const selectedCardIds = binding?.selectedOptionIds.flatMap((optionId) => {
    const option = selectableOptions.find((entry) => entry.id === optionId);
    return typeof option?.value === "string" ? [option.value] : [];
  });
  const sourceCard = input.playerView.servers
    .flatMap((server) => server.root)
    .find((card) => card.instanceId === choice.sourceCardInstanceId);
  const projection =
    sourceCard?.definitionId !== undefined &&
    sourceCard.definitionId === choice.sourceCardDefinitionId
      ? projectKnownCorpCardAccessEffect({
          input,
          sourceCard,
          sourceDefinitionId: sourceCard.definitionId,
        })
      : undefined;
  const targets =
    binding && projection?.status === "complete"
      ? visibleAccessTrashTargetCards(input, binding.targetCardType, projection)
      : [];
  const exactBinding =
    input.side === "corp" &&
    portfolio?.side === "corp" &&
    portfolio.stateVersion === input.playerView.stateVersion &&
    executor?.moduleId === "corp.ambush_and_bluff" &&
    executor.executionState === "executor" &&
    moduleState?.kind === "ambush" &&
    moduleState.signal?.phase === "trigger" &&
    binding?.actionId === action.actionId &&
    binding.choiceId === choice.choiceId &&
    binding.choiceSource === choice.source &&
    binding.observedAtStateVersion === input.playerView.stateVersion &&
    (binding.targetCardType === "program" ||
      binding.targetCardType === "hardware") &&
    targets.length === selectableOptions.length &&
    selectableOptions.every((o) =>
      targets.some(
        (c) => c.instanceId === o.value && o.id === `target_${c.instanceId}`,
      ),
    ) &&
    selectedCardIds?.length === binding.targetCardInstanceIds.length &&
    selectedCardIds.every(
      (cardId, index) => cardId === binding.targetCardInstanceIds[index],
    ) &&
    choice.side === "corp" &&
    choice.visibility === "public" &&
    choice.minSelections > 0 &&
    choice.minSelections === choice.maxSelections &&
    choice.selectionOrdering === "ordered" &&
    choice.sourceCardInstanceId === moduleState.signal.sourceInstanceId &&
    choice.sourceCardDefinitionId === moduleState.signal.sourceDefinitionId &&
    binding.selectedOptionIds.length === choice.maxSelections &&
    new Set(binding.selectedOptionIds).size ===
      binding.selectedOptionIds.length &&
    exactCurrentChoiceAction(input, choice) === action &&
    binding.selectedOptionIds.every((optionId) => optionIds.includes(optionId));
  if (!exactBinding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Corp ambush plan must own and bind the exact installed-card-trash targets before the choice resolver completes the current Engine payload.",
    );
  }
  return [...binding.selectedOptionIds];
}
