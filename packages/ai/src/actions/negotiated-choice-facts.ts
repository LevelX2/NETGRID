import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";

const prefix = "card_effect.negotiated_exchange.";
export const isNegotiatedExchangeChoice = (source?: string) =>
  source === prefix + "amount" ||
  source === prefix + "targets" ||
  source === prefix + "response";

export type NegotiatedChoiceBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  selectedOptionIds: string[];
  optionsFingerprint: string;
};

export function negotiatedRule(definitionId: number) {
  return planningCardByDefinitionId(definitionId)
    ?.engine.abilities?.find((ability) => ability.kind === "on_play")
    ?.effects.find((e) => e.kind === "negotiated_exchange");
}

export function negotiatedChoiceFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (!choice || !isNegotiatedExchangeChoice(choice.source)) return;
  const action = exactCurrentChoiceAction(input, choice);
  const definitionId = choice.sourceCardDefinitionId;
  if (!action || definitionId === undefined || !negotiatedRule(definitionId))
    throw Error("negotiated_exchange_choice_facts_unbound");
  return { action, choice, definitionId };
}

function selectionFits(
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
  ids: string[],
): boolean {
  return (
    ids.length >= choice.minSelections &&
    ids.length <= choice.maxSelections &&
    new Set(ids).size === ids.length &&
    ids.every((id) =>
      choice.options.some(
        (option) => option.id === id && option.selectable !== false,
      ),
    )
  );
}

function choiceFingerprint(
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
): string {
  return JSON.stringify([
    choice.minSelections,
    choice.maxSelections,
    choice.negotiatedAgendaOffer,
    choice.negotiatedExposureOffer,
    choice.negotiatedVirusOffer,
    choice.options,
  ]);
}

export function bindNegotiatedOptions(
  facts: NonNullable<ReturnType<typeof negotiatedChoiceFacts>>,
  ids: string[],
): NegotiatedChoiceBinding {
  if (!selectionFits(facts.choice, ids))
    throw Error("negotiated_exchange_owner_option_unbound");
  return {
    actionId: facts.action.actionId,
    choiceId: facts.choice.choiceId,
    stateVersion: facts.choice.stateVersion,
    selectedOptionIds: [...ids],
    optionsFingerprint: choiceFingerprint(facts.choice),
  };
}

export function bindNegotiatedOption(
  facts: NonNullable<ReturnType<typeof negotiatedChoiceFacts>>,
  id: string | undefined,
): NegotiatedChoiceBinding {
  if (!id) throw Error("negotiated_exchange_owner_option_unbound");
  return bindNegotiatedOptions(facts, [id]);
}

export function requireBoundNegotiatedSelection(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
  binding: NegotiatedChoiceBinding | undefined,
): string[] {
  const f = negotiatedChoiceFacts(input);
  if (
    !f ||
    !binding ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    f.action.actionId !== action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.optionsFingerprint !== choiceFingerprint(f.choice) ||
    !selectionFits(f.choice, binding.selectedOptionIds)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Negotiation requires the exact resident owner and current option.",
    );
  return [...binding.selectedOptionIds];
}

/** Observable replacement investment, not a quote for a hidden replacement. */
export function visibleNegotiationReplacementCost(card: VisibleCard): number {
  return (
    Math.max(0, card.installCost ?? 0) +
    (card.type === "program" && card.subtypes?.includes("icebreaker") ? 2 : 0) +
    Object.values(card.counters ?? {}).reduce(
      (sum, n) => sum + Math.max(0, n),
      0,
    )
  );
}
