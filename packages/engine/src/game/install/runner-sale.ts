import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { hashState } from "../hash";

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

// A pending payout can outlive the last queue entry. The previous action
// commits the actual set of sold cards even when another reaction is on top.
export function runnerSaleBindingError(state: GameState) {
  if (state.pendingRunnerSale === undefined) return;
  const last = state.eventLog.at(-1);
  if (
    !runnerSaleProceeds(state) ||
    state.winner ||
    !last ||
    last.stateVersionAfter !== state.stateVersion ||
    last.stateHashAfter !== hashState(state)
  )
    return "runner_sale_binding_invalid";
}
