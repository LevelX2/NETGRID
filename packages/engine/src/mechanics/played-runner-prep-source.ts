import type { CardInstanceId, GameState } from "@netgrid/shared";

/** A bound continuation may still name the public Prep it just played. */
export function isPlayedRunnerPrepSource(
  state: Pick<GameState, "runner" | "cardInstances" | "specialZones">,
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
