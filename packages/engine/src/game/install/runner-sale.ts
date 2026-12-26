import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export function runnerSaleRate(state: GameState, sourceCardId: unknown) {
  if (typeof sourceCardId !== "string") return;
  const source = state.cardInstances[sourceCardId];
  if (source?.controller !== "runner") return;
  const rule = cardImplementationForDefinitionId(
    source.definitionId,
  )?.abilities?.find((a) => a.kind === "on_play");
  const effect = rule?.effects.find(
    (e) => e.kind === "trash_own_installed_cards_for_credits",
  );
  if (effect?.kind === "trash_own_installed_cards_for_credits")
    return effect.gainPerTrashed;
}

export function runnerSaleProceeds(state: GameState) {
  const sale = state.pendingRunnerSale;
  if (!sale) return;
  const rate = runnerSaleRate(state, sale.sourceCardId);
  const ids = sale.trashedCardIds;
  if (
    !rate ||
    !Array.isArray(ids) ||
    !ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id) => id === sale.sourceCardId || !state.runner.heap.includes(id),
    )
  )
    return;
  return ids.length * rate;
}

// Only suspended departures need a second reference. A canonical tuple avoids
// sharing mutable queue rows with the private, append-only action journal.
export function departureProgress(state: GameState) {
  const rows = state.pendingRunnerOwnDepartureDamage;
  const sale = state.pendingRunnerSale;
  const event = state.imminentEvent;
  const protection =
    event?.eventType === "runner_installed_trash" &&
    event.payload.source === "runner_installation_sale"
      ? event
      : undefined;
  const payments = state.pendingRunnerDeparturePayments;
  if (rows === undefined && sale === undefined && !protection && !payments)
    return;
  return JSON.stringify([
    rows?.map((row) => [
      row.sourceCardId,
      row.sourceDefinitionId,
      row.nextPacket,
    ]),
    sale && [sale.sourceCardId, sale.trashedCardIds],
    payments && [
      payments.sources.map((s) => [s.sourceCardId, s.sourceDefinitionId]),
      payments.next,
      state.pendingChoice?.source,
      state.pendingChoice?.choiceId,
      state.pendingChoice?.source === "runner.departure_order"
        ? state.pendingChoice.options.map((o) => [o.id, o.value])
        : undefined,
    ],
    protection && [
      protection.eventId,
      protection.controller,
      state.pendingChoice?.choiceId,
      protection.payload.targetCardIds,
      protection.payload.targetDefinitionIds,
      protection.payload.saleSourceCardId,
      protection.payload.gainPerTrashed,
      protection.payload.resolutionMode,
      protection.payload.hiddenZoneAction,
    ],
  ]);
}

export function departureBindingError(state: GameState) {
  const last = state.eventLog.at(-1);
  const expected = last?.departureProgress;
  const event = state.imminentEvent;
  const protection =
    event?.eventType === "runner_installed_trash" &&
    event.payload.source === "runner_installation_sale";
  const rows = state.pendingRunnerOwnDepartureDamage;
  if (
    !protection &&
    !state.pendingRunnerDeparturePayments &&
    expected === undefined &&
    rows === undefined &&
    state.pendingRunnerSale === undefined
  )
    return;
  if (
    protection &&
    (event.payload.gainPerTrashed === undefined ||
      runnerSaleRate(state, event.payload.saleSourceCardId) !==
        event.payload.gainPerTrashed)
  )
    return "runner_sale_binding_invalid";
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
    (state.pendingRunnerDeparturePayments &&
      (!Array.isArray(state.pendingRunnerDeparturePayments.sources) ||
        state.pendingRunnerDeparturePayments.sources.some(
          (s) =>
            !s ||
            state.cardInstances[s.sourceCardId]?.definitionId !==
              s.sourceDefinitionId,
        ))) ||
    expected !== departureProgress(state)
  )
    return "runner_departure_progress_invalid";
}
