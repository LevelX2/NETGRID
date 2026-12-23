import { isChoiceSourceOf, isBoundChoiceSource } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { discardOptionInstanceId } from "./discard-choice-option";
import {
  exactCurrentChoiceAction,
  type PendingChoice,
  unresolvedChoiceFailure,
} from "./plan-bound-choice-contract";

export function isCorpHqRetainPaymentChoice(input: AiDecisionInput): boolean {
  return (
    input.side === "corp" &&
    isChoiceSourceOf(
      input.playerView.pendingChoice?.source,
      "runner.successful_hq_run_corp_pay_to_retain_hq",
    ) === true
  );
}

export function currentCorpHqRetainPaymentFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const choice = input.playerView.pendingChoice;
  const sourceCardId = choice?.sourceCardInstanceId;
  const sourceDefinition =
    choice?.sourceCardDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(choice.sourceCardDefinitionId);
  const effects = sourceDefinition?.engine.abilities
    ?.flatMap((ability) => (ability.kind === "on_play" ? ability.effects : []))
    .filter((effect) => effect.kind === "corp_discard_hq_with_retain_payment");
  const price =
    effects?.length === 1 ? effects[0]?.retainCostPerCard : undefined;
  const handIds = new Set(
    input.playerView.own.gripOrHq.map((card) => card.instanceId),
  );
  if (
    !isCorpHqRetainPaymentChoice(input) ||
    !choice ||
    !sourceCardId ||
    !isBoundChoiceSource(
      choice.source,
      "runner.successful_hq_run_corp_pay_to_retain_hq",
      { sourceCardId, stateVersion: choice.stateVersion },
    ) ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 0 ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId ||
    typeof price !== "number" ||
    !Number.isSafeInteger(price) ||
    price < 0 ||
    choice.maxSelections !==
      maximumHqRetentionCount(
        input.playerView.own.credits,
        price,
        handIds.size,
      ) ||
    choice.options.length !== handIds.size ||
    new Set(choice.options.map(discardOptionInstanceId)).size !==
      handIds.size ||
    choice.options.some(
      (option) =>
        option.selectable === false ||
        typeof option.value !== "string" ||
        !handIds.has(option.value) ||
        option.metadata?.creditCost !== price,
    )
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current HQ retention choice to the complete own HQ, source and Engine price per card.",
    );
  }
  return { choice, sourceCardId, price };
}

export function currentCorpHqRetainPaymentChoicePrice(
  input: AiDecisionInput,
  action: LegalAction,
  selectedOptionIds?: readonly string[],
): { credits: number } | undefined {
  if (!selectedOptionIds || !isCorpHqRetainPaymentChoice(input)) return;
  const { choice, price } = currentCorpHqRetainPaymentFacts(input, action);
  validateHqRetentionOptions(input, action, choice, selectedOptionIds);
  return { credits: price * selectedOptionIds.length };
}

export function validateHqRetentionOptions(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selection: readonly string[],
): void {
  const offered = new Set(choice.options.map((option) => option.id));
  if (
    selection.length > choice.maxSelections ||
    new Set(selection).size !== selection.length ||
    selection.some((id) => !offered.has(id))
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Keep only distinct offered HQ cards within the Engine price limit.",
    );
  }
}

export function maximumHqRetentionCount(
  credits: number,
  price: number,
  available: number,
) {
  return price === 0
    ? available
    : Math.min(available, Math.floor(credits / price));
}
