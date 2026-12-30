import type {
  CardDefinition,
  CardInstanceId,
  LegalAction,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import { applySequencePayloadPatch } from "./scored-agenda-sequence-types";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import {
  directScoreCreditGain,
  appendScoreCreditEffect,
} from "./score-credit-gain";

export function applyDirectScoreEconomyEffects(
  host: ScoredAgendaFlowHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  scoredAgenda: CardScoredAgendaImplementation | undefined,
  legalAction: LegalAction | undefined,
): void {
  if (
    scoredAgenda?.kind === "gain_credits_on_score" ||
    scoredAgenda?.kind === "gain_credits_per_scored_agenda_point_on_score"
  ) {
    const amount = directScoreCreditGain(host.state, cardId, scoredAgenda);
    if (amount === undefined) throw Error("score_credit_gain_contract_missing");
    const credited = host.credits.gainCorpCredits(cardId, amount);
    if (legalAction && credited !== undefined) {
      applySequencePayloadPatch(legalAction, {
        onScoreGainCredits: credited,
        gainedCredits: credited,
        corpCreditsAfter: host.state.corp.credits,
      });
      appendScoreCreditEffect(legalAction, {
        effectId: `${definition.id}.score.gain_credits`,
        kind: "gain_credits",
        amount: credited,
        definition,
      });
    }
  }
  if (scoredAgenda?.kind === "add_counters_on_score") {
    host.counters.addCardCounter(
      cardId,
      scoredAgenda.counterType,
      scoredAgenda.amount,
    );
    if (legalAction)
      applySequencePayloadPatch(legalAction, {
        counterType: scoredAgenda.counterType,
        addedCounterAmount: scoredAgenda.amount,
        remainingCounters: host.counters.cardCounter(
          cardId,
          scoredAgenda.counterType,
        ),
      });
  }
}
