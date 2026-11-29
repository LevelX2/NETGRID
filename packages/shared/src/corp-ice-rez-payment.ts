import type { CardDefinitionId, CardInstanceId, ServerId } from "./index";

export type CorpIceRezDerezDiscount = {
  runId: import("./index").RunId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  sourceCapabilityKey: string;
  donorIceInstanceId: CardInstanceId;
  donorDefinitionId: CardDefinitionId;
  donorServerId: Exclude<ServerId, "new_remote">;
  donorPrintedRezCredits: number;
  discountCredits: number;
};

export type CorpIceRezPaymentSource = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  available: number;
  onEmpty: "retain" | "trash_source";
};

/** Current payment facts, independent of any subsequent run projection. */
export type CorpIceRezPaymentQuote = {
  schemaVersion: "corp-ice-rez-payment-v1";
  actionId: string;
  originActionId: string;
  stateVersion: number;
  targetCardInstanceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  creditCost: number;
  regularCreditsAvailable: number;
  sources: CorpIceRezPaymentSource[];
  derezDiscount?: CorpIceRezDerezDiscount;
};

export type CorpIceRezPaymentSelection = {
  sourceCardInstanceId: CardInstanceId;
  amount: number;
};

export type CorpIceRezReservePreparationQuote = {
  schemaVersion: "corp-ice-rez-reserve-preparation-v1";
  context: "rez" | "install_then_rez";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: ServerId;
  currentActionCredits: number;
  subsequentRezCredits: number;
  activationCredits: number;
  regularCreditsBeforeActivation: number;
  preparationPayable: boolean;
  regularCreditsAfterActivation: number | null;
  hostedCreditsBefore: number;
  sourceHostedCreditsAfterActivation: number;
  /** Exact current price facts. Later runs and their results are not certified. */
  targets: Array<{
    targetCardInstanceId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    rezCredits: number;
    mandatoryAgendaPoints: number;
    creditPayableBefore: boolean;
    creditPayableAfter: boolean;
  }>;
  unquotedTargetCardInstanceIds: CardInstanceId[];
};

/** An omitted source contributes zero. No source is consumed implicitly. */
export function corpIceRezPaymentBalance(
  quote: Pick<
    CorpIceRezPaymentQuote,
    "creditCost" | "regularCreditsAvailable" | "sources"
  >,
  selection: readonly CorpIceRezPaymentSelection[],
):
  | { hostedCredits: number; regularCredits: number; canPay: boolean }
  | undefined {
  if (
    !Number.isSafeInteger(quote.creditCost) ||
    quote.creditCost < 0 ||
    !Number.isSafeInteger(quote.regularCreditsAvailable) ||
    quote.regularCreditsAvailable < 0 ||
    new Set(quote.sources.map((s) => s.sourceCardInstanceId)).size !==
      quote.sources.length ||
    quote.sources.some(
      (s) => !Number.isSafeInteger(s.available) || s.available <= 0,
    ) ||
    new Set(selection.map((s) => s.sourceCardInstanceId)).size !==
      selection.length
  )
    return undefined;
  let hostedCredits = 0;
  for (const entry of selection) {
    const source = quote.sources.find(
      (s) => s.sourceCardInstanceId === entry.sourceCardInstanceId,
    );
    if (
      !source ||
      !Number.isSafeInteger(entry.amount) ||
      entry.amount <= 0 ||
      entry.amount > source.available
    )
      return undefined;
    hostedCredits += entry.amount;
    if (
      !Number.isSafeInteger(hostedCredits) ||
      hostedCredits > quote.creditCost
    )
      return undefined;
  }
  const regularCredits = quote.creditCost - hostedCredits;
  return {
    hostedCredits,
    regularCredits,
    canPay: regularCredits <= quote.regularCreditsAvailable,
  };
}
