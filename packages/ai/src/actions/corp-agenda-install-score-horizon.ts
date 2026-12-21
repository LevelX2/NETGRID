import {
  CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { isFiniteNonNegativeInteger } from "../runtime/exact-action-cost-facts";

/** Timing facts for this installation only. Payment and defense are separate. */
export function readCorpAgendaInstallScoreHorizon(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const quote = readCorpAgendaInstallTiming(input, action);
  if (
    !quote ||
    quote.advancementRequirement - quote.maximumCurrentTurnAdvances >
      quote.nextCorpTurnFlexibleClicks
  )
    return undefined;
  return quote;
}

// A certified shortfall is different from an absent or stale quote.
export function readCorpAgendaInstallTiming(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const payload = action.payload;
  const advancementRequirement =
    payload?.agendaInstallScoreHorizonQuoteAdvancementRequirement;
  const maximumCurrentTurnAdvances =
    payload?.agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances;
  const remainingAdvancesAfterCurrentTurn =
    payload?.agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn;
  const nextCorpTurnFlexibleClicks =
    payload?.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks;
  if (
    !actionMatchesCurrentDecision(input, action) ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    payload?.placement !== "root" ||
    typeof payload.serverId !== "string" ||
    payload.agendaInstallScoreHorizonQuoteSchemaVersion !==
      CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION ||
    payload.agendaInstallScoreHorizonQuoteCardId !== action.source ||
    payload.agendaInstallScoreHorizonQuoteTargetServerId !== payload.serverId ||
    payload.agendaInstallScoreHorizonQuoteExpiresAtStateVersion !==
      input.playerView.stateVersion ||
    !isFiniteNonNegativeInteger(advancementRequirement) ||
    !isFiniteNonNegativeInteger(maximumCurrentTurnAdvances) ||
    !isFiniteNonNegativeInteger(remainingAdvancesAfterCurrentTurn) ||
    !isFiniteNonNegativeInteger(nextCorpTurnFlexibleClicks) ||
    remainingAdvancesAfterCurrentTurn !==
      advancementRequirement - maximumCurrentTurnAdvances ||
    (remainingAdvancesAfterCurrentTurn > nextCorpTurnFlexibleClicks
      ? payload.agendaInstallScoreHorizonQuoteComplete !== false ||
        payload.agendaInstallScoreHorizonQuoteReason !==
          "not_completable_by_next_corp_turn"
      : payload.agendaInstallScoreHorizonQuoteComplete !== true)
  )
    return undefined;
  return {
    advancementRequirement,
    maximumCurrentTurnAdvances,
    nextCorpTurnFlexibleClicks,
  };
}
