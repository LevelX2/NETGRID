import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { corpActionDebtPending } from "./turn-basic-execution";

export const CORP_BASE_TURN_ACTIONS = 3;

/** Current-board flexible action budget shared by turn, score, Hand and installation. */
export function guaranteedNextCorpTurnFlexibleClicks(state: GameState): number {
  return visibleCorpFutureFlexibleClicks(state)[0];
}

export function visibleCorpFutureFlexibleClicks(
  state: GameState,
): [number, number] {
  const continuingClicks =
    CORP_BASE_TURN_ACTIONS + unrestrictedScoredAgendaActionGrants(state);
  const nextClicks =
    continuingClicks + unrestrictedFutureCorpActionGrants(state, 0);
  const debt = corpActionDebtPending(state);
  const remainingDebt = Math.max(0, debt - nextClicks);
  return [
    Math.max(0, nextClicks - debt),
    Math.max(
      0,
      continuingClicks +
        unrestrictedFutureCorpActionGrants(state, 1) -
        remainingDebt,
    ),
  ];
}

function unrestrictedFutureCorpActionGrants(
  state: GameState,
  elapsedCorpTurns: number,
): number {
  return (state.actionEconomy?.futureGrants ?? []).reduce(
    (sum, grant) =>
      grant.side === "corp" &&
      grant.remainingTurns > elapsedCorpTurns &&
      grant.restriction === undefined
        ? sum + Math.max(0, Math.floor(grant.amountPerTurn))
        : sum,
    0,
  );
}

function unrestrictedScoredAgendaActionGrants(state: GameState): number {
  return state.corp.scoreArea.reduce((sum, scoreAreaCardId) => {
    const implementation = cardImplementationForDefinitionId(
      definitionFor(state, scoreAreaCardId).id,
    )?.scoredAgenda;
    if (implementation?.kind !== "overadvance_start_of_corp_turn_actions") {
      return sum;
    }
    const marks = Math.max(
      0,
      Math.floor(state.cardInstances[scoreAreaCardId]?.counters?.mark ?? 0),
    );
    return sum + marks;
  }, 0);
}
