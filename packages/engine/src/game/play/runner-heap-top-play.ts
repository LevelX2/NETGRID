import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { ensureSpecialZones } from "../state/zone-mutation";

export function runnerHeapTopPlayBinding(state: GameState) {
  const cardId = state.runner.heap.at(-1);
  const card = cardId ? state.cardInstances[cardId] : undefined;
  if (
    !card ||
    card.zone.side !== "runner" ||
    card.zone.zone !== "heap" ||
    !card.faceup ||
    card.owner !== "runner" ||
    card.controller !== "runner"
  )
    return;
  for (const id of state.runner.rig.resources) {
    const source = state.cardInstances[id];
    if (
      source?.faceup &&
      !source.maintenance &&
      source.controller === "runner" &&
      engineCardByDefinitionId(source.definitionId)?.engine.runnerPlayTopOfHeap
        ?.kind === "play_top_as_from_grip_exile_prep"
    )
      return { cardId: card.instanceId, source };
  }
}

/** Revalidate without moving a card or publishing a target before paying. */
export function assertRunnerHeapTopPlay(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
): boolean {
  const sourceCardId = action.payload?.runnerHeapTopPlayGrantSourceId;
  if (sourceCardId === undefined) return false;
  const live = runnerHeapTopPlayBinding(state);
  if (
    action.side !== "runner" ||
    (action.type !== "install_card" && action.type !== "play_event") ||
    action.source !== cardId ||
    action.payload?.cardId !== cardId ||
    live?.cardId !== cardId ||
    live.source.instanceId !== sourceCardId ||
    live.source.definitionId !==
      action.payload.runnerHeapTopPlayGrantDefinitionId
  )
    throw Error("runner_heap_top_play_binding_changed");
  return true;
}

export function removeRunnerHeapPlayedPrep(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
): void {
  const card = state.cardInstances[cardId]!;
  ensureSpecialZones(state).removedFromGame.push(cardId);
  state.cardInstances[cardId] = {
    ...card,
    faceup: true,
    playedFromHeapTurnSerial: state.turnSerial ?? 0,
    zone: { side: "special", zone: "removed_from_game", visibility: "public" },
  };
  action.payload = {
    ...action.payload,
    sourceRemoved: true,
    removedCardDefinitionId: card.definitionId,
    specialZone: "removed_from_game",
    specialZoneVisibility: "public",
    runnerHeapTopPrepRemoved: true,
  };
}

/** A bound continuation may still name the public Prep it just played. */
export function isPlayedRunnerPrepSource(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const card = state.cardInstances[cardId];
  return (
    state.runner.heap.includes(cardId) ||
    (card?.zone.zone === "removed_from_game" &&
      card.playedFromHeapTurnSerial !== undefined &&
      state.specialZones?.removedFromGame.includes(cardId) === true)
  );
}
