import type { AiDecisionInputWithDeckCapabilities as Input } from "../runtime/ai-decision-input-types";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import type { CorpDeckPreparation } from "../simulation/corp-deck-preparation";
import type { corpOfferDeck } from "../simulation/corp-offer-deck";
import type { CorpPositionFeatures } from "../simulation/corp-position-features";

type Ranking = NonNullable<CorpRankingProbe["before"]>;

export function readCorpIntent(input: Input, before?: Ranking) {
  const intent = input.ownStrategicIntentState;
  if (
    !intent ||
    input.side !== "corp" ||
    input.playerView.side !== "corp" ||
    intent.side !== "corp" ||
    intent.stateVersion !== input.playerView.stateVersion ||
    (before &&
      (before.stateVersion !== intent.stateVersion ||
        (intent.transition.previousStrategyId ?? null) !==
          (before.previous?.strategy ?? null))) ||
    intent.commitment.strategyId !== intent.primaryStrategy.strategyId ||
    intent.strategyPortfolio?.activeStrategyId !==
      intent.primaryStrategy.strategyId
  )
    throw Error("corp_strategy:intent_binding");
  return {
    active: intent.primaryStrategy.strategyId,
    phase: intent.phase,
    transition: intent.transition.status,
    reason: intent.transition.reason,
    decisions: intent.commitment.decisionsCommitted,
    reserve: {
      kind: intent.reserve.kind,
      required: intent.reserve.required,
      available: intent.reserve.available ?? null,
      satisfied: intent.reserve.satisfied,
    },
    blockers: intent.blockers.map((b) => ({
      severity: b.severity,
      reason: b.reason,
    })),
  };
}

export function handSupply(input: Input, preparation: CorpDeckPreparation) {
  const inventory = preparation.automatic.inventory.cards;
  const hand = input.playerView.own.gripOrHq.map((c) => {
    if (!c.known || !c.definitionId)
      throw Error("corp_strategy:unknown_own_card");
    const card = inventory.find((row) => row.cardId === c.definitionId);
    if (!card || card.type !== c.type)
      throw Error("corp_strategy:hand_binding");
    return card;
  });
  return preparation.automatic.opportunities.map((way) => ({
    goal: way.goal,
    groups: Object.entries(way.needs).map(([name, group]) => ({
      name,
      inDeck: group.copies,
      inHand: hand.filter((c) => group.sources.includes(c.cardId)).length,
    })),
  }));
}

export function corpStrategyContext(
  input: Input,
  preparation: CorpDeckPreparation,
  deck: ReturnType<typeof corpOfferDeck>,
  position: CorpPositionFeatures,
  tools = handSupply(input, preparation),
  { active, phase, decisions, reserve } = readCorpIntent(input),
) {
  return {
    context: {
      deck,
      position,
      pointsToWin: input.playerView.agendaPointsToWin,
      tools,
      intent: { active, phase, decisions, reserve },
    },
    index: input.actionNumber,
    version: input.playerView.stateVersion,
    decisionId: input.decisionId,
    combinations: preparation.automatic.combinations,
  };
}
