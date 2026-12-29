import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { runnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { trashCorpRdTopFacedown } from "../hidden-zone/corp-rd-trash";
import { agendaPointsForScoredCard } from "../win-conditions";

export type ScoredPointShare = {
  sourceId: CardInstanceId;
  definitionId: number;
  before: number;
  paid: number;
};

function physicalScoredPoints(state: GameState) {
  return state.runner.scoreArea
    .flatMap((id) => {
      const card = state.cardInstances[id];
      if (
        !card ||
        card.zone.side !== "runner" ||
        card.zone.zone !== "scoreArea"
      )
        throw Error("negotiated_runner_scored_zone_invalid");
      const amount = agendaPointsForScoredCard(state, id);
      return amount > 0
        ? [{ id, definitionId: card.definitionId, amount }]
        : [];
    })
    .sort((a, b) => a.amount - b.amount || a.id.localeCompare(b.id));
}

export function scoredRunnerOfferMaximum(state: GameState): number {
  return physicalScoredPoints(state).reduce(
    (sum, card) => sum + card.amount,
    0,
  );
}

export function bindRunnerScoredOffer(
  state: GameState,
  points: number,
): ScoredPointShare[] {
  if (!Number.isSafeInteger(points) || points < 0)
    throw Error("negotiated_runner_scored_amount_invalid");
  let remaining = points;
  const allocation = physicalScoredPoints(state).flatMap(
    ({ id, definitionId, amount }) => {
      const paid = Math.min(remaining, amount);
      remaining -= paid;
      return paid ? [{ sourceId: id, definitionId, before: amount, paid }] : [];
    },
  );
  if (remaining !== 0)
    throw Error("negotiated_runner_scored_amount_unavailable");
  return allocation;
}

export function canSettleScoredOffer(state: GameState, maximumTrash: number) {
  return (
    Math.min(maximumTrash, state.corp.rd.length) === 0 ||
    runnerMayTrashCorpCards(state)
  );
}

export function settleInsiderNegotiation(
  state: GameState,
  action: LegalAction,
  sourceDefinitionId: number,
  points: number,
  bound: ScoredPointShare[],
  maximumTrash: number,
): number {
  if (
    JSON.stringify(bindRunnerScoredOffer(state, points)) !==
    JSON.stringify(bound)
  )
    throw Error("negotiated_runner_scored_offer_stale");
  if (!canSettleScoredOffer(state, maximumTrash))
    throw Error("runner_corp_trash_prohibited");
  for (const share of bound) {
    const card = state.cardInstances[share.sourceId]!;
    card.agendaPointsSpent = (card.agendaPointsSpent ?? 0) + share.paid;
  }
  if (points > 0)
    state.corpBonusAgendaPoints = (state.corpBonusAgendaPoints ?? 0) + points;
  const count = trashCorpRdTopFacedown(
    state,
    Math.min(maximumTrash, state.corp.rd.length),
    "runner", // The Runner event trashes; Corp only accepts the scored-point bargain.
  ).length;
  action.payload = {
    ...action.payload,
    sourceDefinitionId,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "negotiated_rd_trash",
    hiddenZoneMutationKind: "move",
    hiddenZoneAffectedCardCount: count,
    hiddenZoneContentsChanged: count > 0,
    hiddenZoneChangesRd: count > 0,
    trashedCardsCount: count,
  };
  return count;
}
