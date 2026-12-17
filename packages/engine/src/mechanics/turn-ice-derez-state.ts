import type { CardInstanceId, GameState } from "@netgrid/shared";

export function isTurnDerezLocked(state: GameState, target: CardInstanceId) {
  return (
    state.runnerTurnFlags?.temporaryNamedIceDerez?.some(
      (record) => record.target === target,
    ) ?? false
  );
}

export function forgetTurnDerezTarget(
  state: GameState,
  target: CardInstanceId,
) {
  const flags = state.runnerTurnFlags;
  if (!flags?.temporaryNamedIceDerez) return;
  const remaining = flags.temporaryNamedIceDerez.filter(
    (record) => record.target !== target,
  );
  if (remaining.length) flags.temporaryNamedIceDerez = remaining;
  else delete flags.temporaryNamedIceDerez;
}
