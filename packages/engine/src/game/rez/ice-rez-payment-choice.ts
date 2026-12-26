import type { RunPaymentAction } from "../payment/run-credit-receipt";
import {
  corpIceRezPaymentBalance,
  type CorpIceRezPaymentSelection,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import {
  corpIceRezPaymentRequiresChoice,
  quoteCorpIceRezPayment,
} from "../payment/corp-ice-rez-payment";
import { definitionFor } from "../state/card-server-lookup";

export const CORP_ICE_REZ_PAYMENT_CHOICE_SOURCE = "corp.ice_rez_payment";

/** Suspend before any price, reveal, on-rez hook or run continuation. */
export function openCorpIceRezPaymentChoice(
  state: GameState,
  action: LegalAction,
  runContinuation: "default" | "none",
  originAction = action,
): boolean {
  const quote = quoteCorpIceRezPayment(state, action, originAction.actionId);
  if (!quote || !corpIceRezPaymentRequiresChoice(quote)) return false;
  const optionalSources = quote.sources.filter(
    (source) => source.automaticAmount === undefined,
  );
  if (state.pendingChoice)
    throw new Error("corp_ice_rez_payment_choice_already_open");
  if (
    quote.creditCost >
    quote.regularCreditsAvailable +
      quote.sources.reduce((n, s) => n + s.available, 0)
  )
    throw new Error("corp_ice_rez_payment_unpayable");
  state.pendingChoice = {
    choiceId: `corp_ice_rez_payment_${state.stateVersion + 1}`,
    side: "corp",
    source: CORP_ICE_REZ_PAYMENT_CHOICE_SOURCE,
    presentationKey: "corp_ice_rez_payment",
    sourceCardInstanceId: quote.targetCardInstanceId,
    sourceCardDefinitionId: quote.targetDefinitionId,
    prompt:
      "ICE-Rezkosten bezahlen: Wähle Vorräte und Beträge; den Rest bezahlt der normale Creditpool.",
    kind: "select_option",
    minSelections: 0,
    maxSelections: optionalSources.length,
    options: optionalSources.map((source) => ({
      id: `ice_rez_credit:${source.sourceCardInstanceId}`,
      label: definitionFor(state, source.sourceCardInstanceId).title,
      metadata: { corpIceRezPaymentSource: { ...source } },
    })),
    stateVersion: state.stateVersion + 1,
    visibility: "private_to_side",
    corpIceRezPayment: { ...quote, stateVersion: state.stateVersion + 1 },
    continuation: {
      family: "corp_ice_rez_payment",
      originActionId: originAction.actionId,
      createdAtStateVersion: state.stateVersion + 1,
      rezAction: structuredClone(action),
      runContinuation,
    },
  };
  action.payload = { ...action.payload, corpIceRezPaymentChoiceOpened: true };
  return true;
}

export function resolveCorpIceRezPaymentChoice(
  state: GameState,
  legalAction: RunPaymentAction,
  playerAction: PlayerAction,
  complete: (
    action: LegalAction,
    selection: CorpIceRezPaymentSelection[],
    runContinuation: "default" | "none",
  ) => void,
): void {
  const choice = state.pendingChoice,
    continuation = choice?.continuation;
  if (
    choice?.source !== CORP_ICE_REZ_PAYMENT_CHOICE_SOURCE ||
    continuation?.family !== "corp_ice_rez_payment" ||
    !choice.corpIceRezPayment ||
    choice.stateVersion !== state.stateVersion ||
    continuation.createdAtStateVersion !== state.stateVersion ||
    continuation.originActionId !== choice.corpIceRezPayment.originActionId ||
    continuation.rezAction.expiresAtStateVersion !== state.stateVersion - 1
  )
    throw new Error("corp_ice_rez_payment_continuation_invalid");
  const current = quoteCorpIceRezPayment(
    state,
    continuation.rezAction,
    continuation.originActionId,
  );
  if (
    !current ||
    JSON.stringify(current) !==
      JSON.stringify({
        ...choice.corpIceRezPayment,
        stateVersion: state.stateVersion,
      })
  )
    throw new Error("corp_ice_rez_payment_quote_drift");
  const ids = playerAction.selectedChoices?.selectedOptionIds;
  const amounts = playerAction.selectedChoices?.selectedOptionAmounts;
  if (
    !Array.isArray(ids) ||
    !Array.isArray(amounts) ||
    ids.length !== amounts.length ||
    new Set(ids).size !== ids.length
  )
    throw new Error("corp_ice_rez_payment_selection_invalid");
  const selection = ids.map((id, index) => {
    const source = choice.options.find((o) => o.id === id)?.metadata
      ?.corpIceRezPaymentSource;
    if (!source) throw new Error("corp_ice_rez_payment_source_invalid");
    return {
      sourceCardInstanceId: source.sourceCardInstanceId,
      amount: amounts[index] as number,
    };
  });
  if (!corpIceRezPaymentBalance(current, selection)?.canPay)
    throw new Error("corp_ice_rez_payment_selection_unpayable");
  const original: RunPaymentAction = structuredClone(continuation.rezAction);
  delete state.pendingChoice;
  complete(original, selection, continuation.runContinuation);
  if (original.runCreditPayments)
    legalAction.runCreditPayments = original.runCreditPayments;
  // The committed result is no longer the opening of this payment window.
  delete original.payload?.corpIceRezPaymentChoiceOpened;
  legalAction.payload = {
    ...legalAction.payload,
    ...original.payload,
    corpIceRezPaymentCompleted: true,
    publicRevealDefinitionId: current.targetDefinitionId,
    choiceVisibility: "hidden_info_barrier",
  };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    ...(original.resolvedEffects ?? []),
  ];
}
