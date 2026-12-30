import {
  isPositiveSafeInteger,
  traceCorpPaymentBalance,
  corpIceRezPaymentBalance,
  type CardInstanceId,
  type ChoiceRequest,
  type LegalAction,
  type PlayerAction,
  isChoiceSourceOf,
} from "@netgrid/shared";

export class MissingChoiceResolverError extends Error {
  constructor(readonly choiceSource: string) {
    super("Diese Auswahl kann nicht aufgelöst werden.");
    this.name = "MissingChoiceResolverError";
  }
}

export function validateChoiceAction(
  choice: ChoiceRequest | undefined,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): string | undefined {
  if (
    legalAction.type !== "resolve_choice" &&
    playerAction.selectedChoices !== undefined
  )
    return choice
      ? "Solange eine Choice offen ist, sind keine anderen Aktionen legal."
      : "Für diese Aktion ist keine Auswahl vorgesehen.";
  const amounts = playerAction.selectedChoices?.selectedOptionAmounts;
  if (
    amounts !== undefined &&
    (legalAction.type !== "resolve_choice" ||
      (!choice?.traceCorpPayment && !choice?.corpIceRezPayment))
  )
    return "Für diese Auswahl sind keine Beträge vorgesehen.";
  if (!choice)
    return legalAction.type === "resolve_choice"
      ? "Es ist keine Choice offen."
      : undefined;
  if (
    choice.side === "corp" &&
    isChoiceSourceOf(choice.source, "trace") &&
    legalAction.side === "corp" &&
    ((legalAction.type === "activated_card_ability" &&
      legalAction.payload?.cardImplementationAbilityTiming ===
        "corp_trace_window") ||
      (legalAction.type === "rez_card" &&
        legalAction.payload?.traceWindowSelfRez === true))
  )
    return undefined;
  if (
    choice.side === "runner" &&
    legalAction.side === "runner" &&
    legalAction.type === "activated_card_ability" &&
    legalAction.payload?.cardImplementationAbilityTiming ===
      "runner_cost_penalty_support"
  )
    return undefined;
  if (legalAction.type !== "resolve_choice")
    return "Solange eine Choice offen ist, sind keine anderen Aktionen legal.";
  if (playerAction.side !== choice.side)
    return "Diese Choice gehoert der anderen Seite.";
  if (choice.stateVersion !== playerAction.clientKnownStateVersion)
    return "Diese Choice gehoert zu einem anderen Spielzustand.";
  if (playerAction.selectedChoices?.choiceId !== choice.choiceId)
    return "Die ChoiceId ist ungueltig.";
  if (hasMalformedSelectedChoiceIds(playerAction.selectedChoices))
    return "Die gewaehlten Optionen sind ungueltig.";
  const selectedOptionIds = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !Number.isSafeInteger(choice.minSelections) ||
    !Number.isSafeInteger(choice.maxSelections) ||
    choice.minSelections < 0 ||
    selectedOptionIds.length < choice.minSelections ||
    selectedOptionIds.length > choice.maxSelections
  )
    return "Die Anzahl der gewaehlten Optionen ist ungueltig.";
  const optionsById = new Map(
    choice.options.map((option) => [option.id, option]),
  );
  if (optionsById.size !== choice.options.length)
    return "Die Auswahl enthält mehrdeutige Options-IDs.";
  const selectedOptions = selectedOptionIds.map((id) => optionsById.get(id));
  if (selectedOptions.some((option) => option === undefined))
    return "Eine gewaehlte Option ist nicht legal.";
  if (selectedOptions.some((option) => option?.selectable === false))
    return "Eine gewaehlte Option ist fuer diesen Effekt nicht auswaehlbar.";
  if (new Set(selectedOptionIds).size !== selectedOptionIds.length)
    return "Eine Option wurde doppelt gewaehlt.";
  const payment = choice.traceCorpPayment;
  if (payment) {
    if (!Array.isArray(amounts) || amounts.length !== selectedOptions.length)
      return "Die Beträge für die Trace-Zahlung fehlen oder passen nicht zur Auswahl.";
    const selectedSources = [];
    for (const [index, option] of selectedOptions.entries()) {
      const source = option?.metadata?.traceCorpPaymentSource;
      const amount: unknown = amounts[index];
      if (!source || !isPositiveSafeInteger(amount))
        return "Ein Betrag für eine Trace-Zahlungsquelle ist ungültig.";
      selectedSources.push({
        kind: source.kind,
        maxAmount: source.maxAmount,
        amount,
      });
    }
    if (!traceCorpPaymentBalance(payment, selectedSources)?.canPay)
      return "Die gewählten Quellen decken das Trace-Gebot nicht regelkonform.";
  }
  if (choice.corpIceRezPayment) {
    if (!Array.isArray(amounts) || amounts.length !== selectedOptions.length)
      return "Die Beträge für die ICE-Rezzahlung fehlen oder passen nicht zur Auswahl.";
    const sources = selectedOptions.map((option, index) => ({
      sourceCardInstanceId:
        option?.metadata?.corpIceRezPaymentSource?.sourceCardInstanceId,
      amount: amounts[index],
    }));
    if (
      sources.some(
        (s) => !s.sourceCardInstanceId || !isPositiveSafeInteger(s.amount),
      ) ||
      !corpIceRezPaymentBalance(
        choice.corpIceRezPayment,
        sources as Parameters<typeof corpIceRezPaymentBalance>[1],
      )?.canPay
    )
      return "Die gewählten Quellen decken die ICE-Rezkosten nicht regelkonform.";
  }
  return undefined;
}

export function selectedChoiceIds(
  selectedChoices: PlayerAction["selectedChoices"],
): string[] {
  const raw = selectedChoiceIdsValue(selectedChoices);
  if (!Array.isArray(raw)) return [];
  return raw.filter((value): value is string => typeof value === "string");
}

// Only for choices whose selected options all carry card IDs. Selection
// bounds, uniqueness and eligibility belong to validateChoiceAction.
export function cardIdsForOptions(
  choice: ChoiceRequest,
  optionIds: readonly string[],
): CardInstanceId[] {
  return optionIds.map((optionId) => {
    const option = choice.options.find((candidate) => candidate.id === optionId);
    if (typeof option?.value !== "string")
      throw new Error("Die gewaehlte Kartenoption ist ungueltig.");
    return option.value;
  });
}

export function selectedChoiceCardIds(
  choice: ChoiceRequest,
  playerAction: PlayerAction,
): CardInstanceId[] {
  return cardIdsForOptions(choice, selectedChoiceIds(playerAction.selectedChoices));
}

export function selectedBidAmount(
  choice: ChoiceRequest | undefined,
  playerAction: PlayerAction,
): number {
  if (!choice) throw new Error("Es ist keine Bid-Choice offen.");
  const [optionId] = selectedChoiceIds(playerAction.selectedChoices);
  const amount = choice.options.find((option) => option.id === optionId)?.value;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0)
    throw new Error("Der Trace-Bid ist ungueltig.");
  return amount;
}

function selectedChoiceIdsValue(
  selectedChoices: PlayerAction["selectedChoices"],
): unknown {
  return (
    selectedChoices?.selectedOptionIds ??
    selectedChoices?.optionIds ??
    selectedChoices?.options ??
    selectedChoices?.selectedOptions
  );
}

function hasMalformedSelectedChoiceIds(
  selectedChoices: PlayerAction["selectedChoices"],
): boolean {
  if (
    !selectedChoices ||
    typeof selectedChoices !== "object" ||
    Array.isArray(selectedChoices)
  )
    return true;
  // Only one list may bind the answer. A second alias or a free-form
  // attribute would put unconfirmed data into the actor's receipt.
  let found = false;
  for (const [key, ids] of Object.entries(selectedChoices)) {
    if (key === "choiceId" || key === "selectedOptionAmounts") continue;
    if (
      found ||
      (key !== "selectedOptionIds" &&
        key !== "optionIds" &&
        key !== "options" &&
        key !== "selectedOptions") ||
      !Array.isArray(ids) ||
      ids.some((id) => typeof id !== "string")
    )
      return true;
    found = true;
  }
  return false;
}
