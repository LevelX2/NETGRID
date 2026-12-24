import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { scoredAgendaPointValue } from "../state/corp-agenda-point-cost";

/** Agenda points that a card's text adds to its normal installation cost. */
export function runnerInstallAgendaPoints(
  state: GameState,
  cardId: CardInstanceId,
): number {
  return (
    cardImplementationForDefinitionId(definitionFor(state, cardId).id)
      ?.installAdditionalCosts ?? []
  )
    .filter(({ kind }) => kind === "agenda_point")
    .reduce((total, cost) => total + cost.amount, 0);
}

function agendaPayer(state: GameState, points: number) {
  return state.runner.scoreArea
    .slice()
    .sort(
      (a, b) =>
        scoredAgendaPointValue(state, a) - scoredAgendaPointValue(state, b) ||
        a.localeCompare(b),
    )
    .find((id) => scoredAgendaPointValue(state, id) >= points);
}

export function runnerInstallAgendaCostPayable(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const points = runnerInstallAgendaPoints(state, cardId);
  return points === 0 || agendaPayer(state, points) !== undefined;
}

/**
 * The payment an installation carries for these points. Installing "at no
 * cost" waives only the normal cost, so free installations pay them as well.
 */
export function runnerInstallAgendaPayment(
  state: GameState,
  cardId: CardInstanceId,
):
  | { installAgendaPointCost: number; spentAgendaCardId: CardInstanceId }
  | undefined {
  const points = runnerInstallAgendaPoints(state, cardId);
  if (points === 0) return undefined;
  const agendaId = agendaPayer(state, points);
  if (!agendaId) throw Error("runner_install_agenda_cost_unpayable");
  return { installAgendaPointCost: points, spentAgendaCardId: agendaId };
}
