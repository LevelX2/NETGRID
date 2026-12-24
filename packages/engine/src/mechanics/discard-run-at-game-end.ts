import type { GameState } from "@netgrid/shared";

/** A run that ends with the game also ends everything bound to that run. */
export function discardRunAtGameEnd(state: GameState): void {
  const runId = state.run?.runId;
  delete state.run;
  if (runId === undefined || !state.preparedIceEncounters) return;
  const open = state.preparedIceEncounters.filter(
    (record) => record.runId !== runId,
  );
  if (open.length > 0) state.preparedIceEncounters = open;
  else delete state.preparedIceEncounters;
}
