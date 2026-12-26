import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export function runnerSaleProceeds(state: GameState) {
  const sale = state.pendingRunnerSale;
  if (!sale) return;
  const source = state.cardInstances[sale.sourceCardId];
  const ids = sale.trashedCardIds;
  if (
    !source ||
    source.controller !== "runner" ||
    !Array.isArray(ids) ||
    !ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id) => id === sale.sourceCardId || !state.runner.heap.includes(id),
    )
  )
    return;
  const rule = cardImplementationForDefinitionId(
    source.definitionId,
  )?.abilities?.find((a) => a.kind === "on_play");
  const effect = rule?.effects.find(
    (e) => e.kind === "trash_own_installed_cards_for_credits",
  );
  if (effect?.kind !== "trash_own_installed_cards_for_credits") return;
  return ids.length * effect.gainPerTrashed;
}

// Only suspended departures need a second reference. A canonical tuple avoids
// sharing mutable queue rows with the private, append-only action journal.
export function departureProgress(state: GameState) {
  const rows = state.pendingRunnerOwnDepartureDamage;
  const sale = state.pendingRunnerSale;
  if (rows === undefined && sale === undefined) return;
  return JSON.stringify([
    rows?.map((row) => [
      row.sourceCardId,
      row.sourceDefinitionId,
      row.nextPacket,
    ]),
    sale && [sale.sourceCardId, sale.trashedCardIds],
  ]);
}

export function departureBindingError(state: GameState) {
  const last = state.eventLog.at(-1);
  const expected = last?.departureProgress;
  const rows = state.pendingRunnerOwnDepartureDamage;
  if (
    expected === undefined &&
    rows === undefined &&
    state.pendingRunnerSale === undefined
  )
    return;
  if (state.pendingRunnerSale !== undefined && !runnerSaleProceeds(state))
    return "runner_sale_binding_invalid";
  if (
    state.winner ||
    !last ||
    last.stateVersionAfter !== state.stateVersion ||
    (rows !== undefined &&
      (!Array.isArray(rows) ||
        rows.some(
          (row) =>
            !row ||
            state.cardInstances[row.sourceCardId]?.definitionId !==
              row.sourceDefinitionId,
        ))) ||
    expected !== departureProgress(state)
  )
    return "runner_departure_progress_invalid";
}
