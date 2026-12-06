import type { CardInstanceId, GameState } from "@netgrid/shared";

/** Shared physical rig index, including hosted programs. */
export function runnerInstalledCardIds(state: GameState): CardInstanceId[] {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
}
