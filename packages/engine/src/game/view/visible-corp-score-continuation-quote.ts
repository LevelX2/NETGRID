import type {
  CardInstanceId,
  GameState,
  ServerId,
  VisibleCorpScoreContinuationQuote,
} from "@netgrid/shared";
import { effectiveAgendaDifficulty } from "../../ability-engine/effective-values";
import {
  corpCreditGainDebtRemaining,
  settleCorpCreditGainDebt,
} from "../economy/credit-gain";
import { agendaPoints, agendaPointsForScoredCard } from "../win-conditions";
import {
  definitionFor,
  serverDifficultyIncreaseFromRunCounters,
} from "./card-view";

import { guaranteedNextCorpTurnFlexibleClicks } from "../turn/corp-future-action-budget";
import { agendaScoreRestrictionMet } from "../../mechanics/agenda-scoring-restrictions";

/**
 * Certifies the narrow, deterministic next-Corp-turn score continuation for
 * an installed agenda. The score plan owns interpretation of this quote; other
 * plans may only preserve the published resulting reserve.
 */
export function visibleCorpScoreContinuationQuote(
  state: GameState,
  agendaCardId: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
): VisibleCorpScoreContinuationQuote {
  const instance = state.cardInstances[agendaCardId];
  const binding = {
    context: "installed_agenda" as const,
    agendaCardId,
    serverId,
    expiresAtStateVersion: state.stateVersion,
  };
  if (
    !instance ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    instance.zone.serverId !== serverId
  ) {
    return { ...binding, complete: false, reason: "not_installed_root" };
  }
  const definition = definitionFor(state, agendaCardId);
  if (definition.type !== "agenda") {
    return { ...binding, complete: false, reason: "not_agenda" };
  }

  const requirement = effectiveAgendaDifficulty(
    {
      definitionFor,
      serverDifficultyIncreaseFromRunCounters,
    },
    state,
    agendaCardId,
  );
  const remainingAdvancementCounters = Math.max(
    0,
    requirement - Math.max(0, Math.floor(instance.advancementCounters)),
  );
  const nextCorpTurnGuaranteedFlexibleClicks =
    guaranteedNextCorpTurnFlexibleClicks(state);
  if (remainingAdvancementCounters > nextCorpTurnGuaranteedFlexibleClicks) {
    return {
      ...binding,
      complete: false,
      reason: "not_completable_next_corp_turn",
    };
  }
  const freeCreditClicksAfterAdvancement =
    nextCorpTurnGuaranteedFlexibleClicks - remainingAdvancementCounters;
  const { poolGain: certifiedCreditGainFromFreeClicks } =
    settleCorpCreditGainDebt(
      freeCreditClicksAfterAdvancement,
      corpCreditGainDebtRemaining(state),
    );
  const creditsRequiredBeforeNextCorpTurn = Math.max(
    0,
    remainingAdvancementCounters - certifiedCreditGainFromFreeClicks,
  );
  return {
    ...binding,
    complete: true,
    ...(!agendaScoreRestrictionMet(state, agendaCardId)
      ? { scoreTimingBlockedThisTurn: true as const }
      : {}),
    remainingAdvancementCounters,
    advancementCreditCostPerCounter: 1,
    advancementClickCostPerCounter: 1,
    scoreActionCreditCost: 0,
    scoreActionClickCost: 0,
    nextCorpTurnGuaranteedFlexibleClicks,
    freeCreditClicksAfterAdvancement,
    certifiedCreditGainFromFreeClicks,
    creditsRequiredBeforeNextCorpTurn,
    terminalScore:
      agendaPoints(state, "corp") +
        agendaPointsForScoredCard(state, agendaCardId) >=
      state.agendaPointsToWin,
  };
}
