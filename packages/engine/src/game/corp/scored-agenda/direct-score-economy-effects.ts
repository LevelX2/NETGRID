import type {
  CardDefinition,
  CardInstanceId,
  LegalAction,
  ResolvedGameEffect,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import { applySequencePayloadPatch } from "./scored-agenda-sequence-types";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import { directScoreCreditGain } from "./score-credit-gain";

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
    const creditsBefore = host.state.corp.credits;
    host.credits.gainCredits("corp", amount);
    const credited = host.state.corp.credits - creditsBefore;
    if (legalAction) {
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

function appendScoreCreditEffect(
  legalAction: LegalAction,
  effect: {
    effectId: string;
    kind: Extract<ResolvedGameEffect["kind"], "gain_credits" | "lose_credits">;
    amount: number;
    definition: CardDefinition;
  },
): void {
  const resolvedEffect: ResolvedGameEffect = {
    effectId: effect.effectId,
    kind: effect.kind,
    visibility: "public",
    side: "corp",
    amount: effect.amount,
    reason: "card_resolver",
    sourceDefinitionId: effect.definition.id,
    sourceTitle: effect.definition.title,
  };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    resolvedEffect,
  ];
}
