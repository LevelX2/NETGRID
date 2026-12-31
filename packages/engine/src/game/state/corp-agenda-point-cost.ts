import type {
  CardInstanceId,
  CardInstance,
  CardDefinitionId,
  GameState,
  Side,
} from "@netgrid/shared";
import { definitionFor, mustInstance } from "./card-server-lookup";

export function scoredAgendaPointValue(
  state: GameState,
  cardId: CardInstanceId,
): number {
  const card = mustInstance(state.cardInstances, cardId);
  return remainingScoredAgendaPoints(
    definitionFor(state, cardId).agendaPoints,
    card,
  );
}

/** Aggregate public scored values while leaving card definition resolution to the caller. */
export function agendaPointTotalForSide(
  state: GameState,
  side: Side,
  valueFor: (state: GameState, cardId: CardInstanceId) => number,
): number {
  const ids = side === "corp" ? state.corp.scoreArea : state.runner.scoreArea;
  const bonus =
    side === "corp" ? state.corpBonusAgendaPoints : state.runnerBonusAgendaPoints;
  return (
    ids.reduce((sum, id) => sum + valueFor(state, id), 0) +
    Math.max(0, Math.floor(bonus ?? 0))
  );
}

export function remainingScoredAgendaPoints(
  printedPoints: number | null | undefined,
  card: Pick<CardInstance, "counters" | "agendaPointsSpent">,
): number {
  return Math.max(
    0,
    (printedPoints ?? 0) +
      Number(card.counters?.agenda ?? 0) -
      Math.max(0, Math.floor(card.agendaPointsSpent ?? 0)),
  );
}

/** The authoritative deterministic payment transition, shared by execution
 * and projections operating on their own cloned state. */
export function spendCorpAgendaPoints(
  state: GameState,
  requiredPoints: number,
): {
  paidPoints: number;
  bonusPointsSpent: number;
  spentAgendaIds: CardInstanceId[];
  spentAgendaDefinitionIds: CardDefinitionId[];
} {
  if (!Number.isSafeInteger(requiredPoints) || requiredPoints <= 0)
    throw new Error("Agenda-Punkt-Kosten sind ungültig.");
  const bonusBefore = Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0));
  // Each scored instance can fund this payment only once.
  const targets = Array.from(new Set(state.corp.scoreArea), (id) => ({
    id,
    value: scoredAgendaPointValue(state, id),
  })).filter(({ value }) => value >= 1);
  if (
    bonusBefore + targets.reduce((n, { value }) => n + value, 0) <
    requiredPoints
  )
    throw new Error("Die Korp hat nicht genug Agenda-Punkte.");
  const bonusPointsSpent = Math.min(bonusBefore, requiredPoints);
  let remaining = requiredPoints - bonusPointsSpent;
  if (remaining > 0)
    targets.sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  if (bonusPointsSpent > 0)
    state.corpBonusAgendaPoints = bonusBefore - bonusPointsSpent;
  const spentAgendaIds: CardInstanceId[] = [],
    spentAgendaDefinitionIds: CardDefinitionId[] = [];
  for (const { id, value } of targets) {
    if (remaining === 0) break;
    const spent = Math.min(value, remaining);
    const card = mustInstance(state.cardInstances, id);
    state.cardInstances[id] = {
      ...card,
      agendaPointsSpent:
        Math.max(0, Math.floor(card.agendaPointsSpent ?? 0)) + spent,
    };
    spentAgendaIds.push(id);
    spentAgendaDefinitionIds.push(definitionFor(state, id).id);
    remaining -= spent;
  }
  return {
    paidPoints: requiredPoints,
    bonusPointsSpent,
    spentAgendaIds,
    spentAgendaDefinitionIds,
  };
}
