import {
  isRunId,
  type AiDecisionInput,
  type CorpAccessDamagePaymentQuote,
  type LegalAction,
  isChoiceSourceOf,
} from "@netgrid/shared";

const count = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;

export function validateCorpAccessDamagePaymentQuote(
  action: LegalAction,
  quote = action.corpAccessDamagePaymentQuote,
): CorpAccessDamagePaymentQuote | undefined {
  if (quote === undefined) return undefined;
  const requirement = action.choiceRequirements?.[0];
  if (
    !quote ||
    action.side !== "corp" ||
    action.type !== "resolve_choice" ||
    action.timingPoint !== "access.resolve_card" ||
    quote.schemaVersion !== "corp-access-damage-payment-v1" ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== action.expiresAtStateVersion ||
    !isRunId(quote.runId) ||
    quote.choiceId !== requirement?.choiceId ||
    (quote.paymentOptionId !== undefined
      ? !/^pay_[1-9]\d*$/.test(quote.paymentOptionId) ||
        !requirement.optionIds.includes(quote.paymentOptionId)
      : requirement.optionIds.length !== 2 ||
        !requirement.optionIds.includes("pay")) ||
    !requirement.optionIds.includes("decline") ||
    typeof quote.choiceSource !== "string" ||
    !isChoiceSourceOf(quote.choiceSource, "p3_35.access_payment") ||
    typeof quote.sourceCardInstanceId !== "string" ||
    !quote.sourceCardInstanceId ||
    !count(quote.sourceDefinitionId) ||
    quote.sourceDefinitionId === 0 ||
    !count(quote.paidCredits) ||
    quote.paidCredits === 0
  )
    throw Error("corp_access_damage_payment_quote_binding_invalid");
  const binding = {
    schemaVersion: quote.schemaVersion,
    actionId: quote.actionId,
    stateVersion: quote.stateVersion,
    runId: quote.runId,
    choiceId: quote.choiceId,
    choiceSource: quote.choiceSource,
    sourceCardInstanceId: quote.sourceCardInstanceId,
    sourceDefinitionId: quote.sourceDefinitionId,
    paidCredits: quote.paidCredits,
    ...(quote.paymentOptionId
      ? { paymentOptionId: quote.paymentOptionId }
      : {}),
  };
  if (quote.complete === false) {
    if (
      ![
        "concealed_runner_response",
        "payment_transition_boundary",
        "damage_response_required",
        "damage_quote_budget_exhausted",
      ].includes(quote.reason)
    )
      throw Error("corp_access_damage_payment_quote_boundary_invalid");
    return { ...binding, complete: false, reason: quote.reason };
  }
  if (
    quote.complete !== true ||
    !count(quote.durableCorpCreditsSpent) ||
    quote.durableCorpCreditsSpent > quote.paidCredits ||
    !Array.isArray(quote.outcomes) ||
    !quote.outcomes.length ||
    quote.outcomes.length > 512
  )
    throw Error("corp_access_damage_payment_quote_outcomes_invalid");
  const outcomes = quote.outcomes.map((outcome) => {
    if (
      !outcome ||
      !count(outcome.runnerGripCardsLost) ||
      !count(outcome.runnerInstalledCardsLost) ||
      !count(outcome.runnerCreditsSpent) ||
      typeof outcome.visibleFlatline !== "boolean"
    )
      throw Error("corp_access_damage_payment_quote_outcome_invalid");
    return {
      runnerGripCardsLost: outcome.runnerGripCardsLost,
      runnerInstalledCardsLost: outcome.runnerInstalledCardsLost,
      runnerCreditsSpent: outcome.runnerCreditsSpent,
      visibleFlatline: outcome.visibleFlatline,
    };
  });
  return {
    ...binding,
    complete: true,
    durableCorpCreditsSpent: quote.durableCorpCreditsSpent,
    outcomes,
  };
}

export function currentCorpAccessDamagePaymentQuote(
  input: AiDecisionInput,
  action: LegalAction,
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
  creditCost: number,
  paymentOptionId?: string,
): CorpAccessDamagePaymentQuote | undefined {
  const view = input.playerView;
  const offered =
    paymentOptionId === undefined
      ? action.corpAccessDamagePaymentQuote
      : action.corpAccessDamagePaymentOptionQuotes?.find(
          (quote) => quote.paymentOptionId === paymentOptionId,
        );
  const quote =
    offered && validateCorpAccessDamagePaymentQuote(action, offered);
  return quote &&
    input.side === "corp" &&
    view.side === "corp" &&
    view.run?.runId === quote.runId &&
    view.stateVersion === quote.stateVersion &&
    choice.stateVersion === quote.stateVersion &&
    choice.choiceId === quote.choiceId &&
    choice.source === quote.choiceSource &&
    choice.sourceCardInstanceId === quote.sourceCardInstanceId &&
    choice.sourceCardDefinitionId === quote.sourceDefinitionId &&
    creditCost === quote.paidCredits &&
    (!quote.complete ||
      quote.outcomes.every(
        (outcome) =>
          outcome.runnerGripCardsLost <= view.opponent.handCount &&
          (!outcome.visibleFlatline ||
            outcome.runnerGripCardsLost === view.opponent.handCount),
      ))
    ? quote
    : undefined;
}
