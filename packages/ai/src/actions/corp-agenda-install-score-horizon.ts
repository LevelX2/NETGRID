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
    payload.agendaInstallScoreHorizonQuoteComplete !== true ||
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
    remainingAdvancesAfterCurrentTurn > nextCorpTurnFlexibleClicks
  )
    return undefined;
  return {
    advancementRequirement,
    maximumCurrentTurnAdvances,
    nextCorpTurnFlexibleClicks,
  };
}
