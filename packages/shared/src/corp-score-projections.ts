import type { CardInstanceId } from "./identifiers";
import type { ServerId } from "./server-ids";

/**
 * Corp-private, Engine-certified continuation budget for one installed agenda.
 *
 * The quote deliberately exposes only guaranteed unrestricted Corp clicks for
 * the next Corp turn. Optional or restricted action grants are not converted
 * into credit capacity. This lets the score plan publish a conservative cash
 * reserve without teaching a downstream defense plan to interpret card text.
 */
export type VisibleCorpScoreContinuationQuote =
  | {
      context: "installed_agenda";
      agendaCardId: CardInstanceId;
      serverId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: false;
      reason:
        | "not_agenda"
        | "not_installed_root"
        | "not_completable_next_corp_turn";
    }
  | {
      context: "installed_agenda";
      agendaCardId: CardInstanceId;
      serverId: Exclude<ServerId, "new_remote">;
      expiresAtStateVersion: number;
      complete: true;
      /** The agenda must remain installed until a later turn before scoring. */
      scoreTimingBlockedThisTurn?: true;
      remainingAdvancementCounters: number;
      advancementCreditCostPerCounter: 1;
      advancementClickCostPerCounter: 1;
      scoreActionCreditCost: 0;
      scoreActionClickCost: 0;
      nextCorpTurnGuaranteedFlexibleClicks: number;
      freeCreditClicksAfterAdvancement: number;
      certifiedCreditGainFromFreeClicks: number;
      creditsRequiredBeforeNextCorpTurn: number;
      terminalScore: boolean;
    };

export const CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION =
  "corp-agenda-install-score-horizon-quote-v1" as const;

/**
 * Actor-private, Engine-certified click horizon attached to one exact agenda
 * install LegalAction. The score plan may use this only to decide whether the
 * exposed agenda can be completed no later than the next Corp turn; it still
 * owns protection and credit reserves separately.
 */
export type CorpAgendaInstallScoreHorizonPayload =
  | {
      agendaInstallScoreHorizonQuoteSchemaVersion: typeof CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION;
      agendaInstallScoreHorizonQuoteComplete: false;
      agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn?: true;
      agendaInstallScoreHorizonQuoteReason: "not_completable_by_next_corp_turn";
      agendaInstallScoreHorizonQuoteCardId: CardInstanceId;
      agendaInstallScoreHorizonQuoteTargetServerId: ServerId;
      agendaInstallScoreHorizonQuoteExpiresAtStateVersion: number;
      agendaInstallScoreHorizonQuoteAdvancementRequirement: number;
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: number;
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: number;
      agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: number;
    }
  | {
      agendaInstallScoreHorizonQuoteSchemaVersion: typeof CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION;
      agendaInstallScoreHorizonQuoteComplete: true;
      agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn?: true;
      agendaInstallScoreHorizonQuoteCardId: CardInstanceId;
      agendaInstallScoreHorizonQuoteTargetServerId: ServerId;
      agendaInstallScoreHorizonQuoteExpiresAtStateVersion: number;
      agendaInstallScoreHorizonQuoteAdvancementRequirement: number;
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: number;
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: number;
      agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: number;
    };

/**
 * Corp-private, Engine-certified capability evidence for a card that can bank
 * its own advancement counters, cash them out, and later move them to one
 * installed advanceable card. This quote describes no future LegalAction;
 * callers must still observe and select the current Engine action.
 */
export const CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION =
  "corp-counter-bank-preparation-quote-v1" as const;

export type VisibleCorpCounterBankPreparationQuote = {
  schemaVersion: typeof CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION;
  context: "corp_counter_bank_preparation";
  sourceCardId: CardInstanceId;
  expiresAtStateVersion: number;
  location:
    | { kind: "corp_hq" }
    | {
        kind: "installed_root";
        serverId: Exclude<ServerId, "new_remote">;
      };
  advancementCounters: number;
  advanceableBeforeRez: true;
  activatedAbilitiesRequireRez: true;
  cashout: {
    advancementCounterCost: 1;
    creditGain: 1;
    actionCost: 0;
  };
  transfer: {
    actionCost: 1;
    minimumSourceCounters: 1;
    source: "source_card";
    target: "chosen_installed_advanceable_card";
    maximum: "all";
  };
};
