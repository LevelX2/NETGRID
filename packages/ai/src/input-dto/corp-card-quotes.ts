import {
  CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
  type VisibleCorpCounterBankPreparationQuote,
  type VisibleCorpScoreContinuationQuote,
} from "@netgrid/shared";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import { isNonEmptyString, isNonNegativeSafeInteger } from "./values";

export function sanitizeCorpCounterBankPreparationQuote(
  quote: VisibleCorpCounterBankPreparationQuote,
): VisibleCorpCounterBankPreparationQuote | undefined {
  const location = quote.location;
  if (
    quote.schemaVersion !==
      CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION ||
    quote.context !== "corp_counter_bank_preparation" ||
    !isNonEmptyString(quote.sourceCardId) ||
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.advancementCounters) ||
    quote.advanceableBeforeRez !== true ||
    quote.activatedAbilitiesRequireRez !== true ||
    quote.cashout.advancementCounterCost !== 1 ||
    quote.cashout.creditGain !== 1 ||
    quote.cashout.actionCost !== 0 ||
    quote.transfer.actionCost !== 1 ||
    quote.transfer.minimumSourceCounters !== 1 ||
    quote.transfer.source !== "source_card" ||
    quote.transfer.target !== "chosen_installed_advanceable_card" ||
    quote.transfer.maximum !== "all" ||
    (location.kind !== "corp_hq" &&
      (location.kind !== "installed_root" ||
        !isNonEmptyString(location.serverId)))
  ) {
    return undefined;
  }
  return {
    schemaVersion: CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
    context: "corp_counter_bank_preparation",
    sourceCardId: quote.sourceCardId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
    location:
      location.kind === "corp_hq"
        ? { kind: "corp_hq" }
        : { kind: "installed_root", serverId: location.serverId },
    advancementCounters: quote.advancementCounters,
    advanceableBeforeRez: true,
    activatedAbilitiesRequireRez: true,
    cashout: {
      advancementCounterCost: 1,
      creditGain: 1,
      actionCost: 0,
    },
    transfer: {
      actionCost: 1,
      minimumSourceCounters: 1,
      source: "source_card",
      target: "chosen_installed_advanceable_card",
      maximum: "all",
    },
  };
}

export function sanitizeInstalledCorpScoreContinuationQuote(
  quote: Extract<
    VisibleCorpScoreContinuationQuote,
    {
      context: "installed_agenda";
    }
  >,
  creditGainDebt: number,
): VisibleCorpScoreContinuationQuote {
  const binding = {
    context: "installed_agenda" as const,
    agendaCardId: quote.agendaCardId,
    serverId: quote.serverId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
  };
  if (!quote.complete) {
    return {
      ...binding,
      complete: false,
      reason: quote.reason,
    };
  }
  if (
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    (quote.scoreTimingBlockedThisTurn !== undefined &&
      quote.scoreTimingBlockedThisTurn !== true) ||
    !isNonNegativeSafeInteger(quote.remainingAdvancementCounters) ||
    quote.advancementCreditCostPerCounter !== 1 ||
    quote.advancementClickCostPerCounter !== 1 ||
    quote.scoreActionCreditCost !== 0 ||
    quote.scoreActionClickCost !== 0 ||
    !isNonNegativeSafeInteger(quote.nextCorpTurnGuaranteedFlexibleClicks) ||
    quote.nextCorpTurnGuaranteedFlexibleClicks <
      quote.remainingAdvancementCounters ||
    !isNonNegativeSafeInteger(quote.freeCreditClicksAfterAdvancement) ||
    quote.freeCreditClicksAfterAdvancement !==
      quote.nextCorpTurnGuaranteedFlexibleClicks -
        quote.remainingAdvancementCounters ||
    !isNonNegativeSafeInteger(quote.certifiedCreditGainFromFreeClicks) ||
    !isNonNegativeSafeInteger(creditGainDebt) ||
    quote.certifiedCreditGainFromFreeClicks !==
      settleCorpCreditGainDebt(
        quote.freeCreditClicksAfterAdvancement,
        creditGainDebt,
      ).poolGain ||
    !isNonNegativeSafeInteger(quote.creditsRequiredBeforeNextCorpTurn) ||
    quote.creditsRequiredBeforeNextCorpTurn !==
      Math.max(
        0,
        quote.remainingAdvancementCounters -
          quote.certifiedCreditGainFromFreeClicks,
      ) ||
    typeof quote.terminalScore !== "boolean"
  ) {
    return {
      ...binding,
      complete: false,
      reason: "not_completable_next_corp_turn",
    };
  }
  return {
    ...binding,
    complete: true,
    ...(quote.scoreTimingBlockedThisTurn === true
      ? { scoreTimingBlockedThisTurn: true as const }
      : {}),
    remainingAdvancementCounters: quote.remainingAdvancementCounters,
    advancementCreditCostPerCounter: 1,
    advancementClickCostPerCounter: 1,
    scoreActionCreditCost: 0,
    scoreActionClickCost: 0,
    nextCorpTurnGuaranteedFlexibleClicks:
      quote.nextCorpTurnGuaranteedFlexibleClicks,
    freeCreditClicksAfterAdvancement: quote.freeCreditClicksAfterAdvancement,
    certifiedCreditGainFromFreeClicks: quote.certifiedCreditGainFromFreeClicks,
    creditsRequiredBeforeNextCorpTurn: quote.creditsRequiredBeforeNextCorpTurn,
    terminalScore: quote.terminalScore,
  };
}
