import type { GameState, Side } from "@netgrid/shared";

/**
 * The side that acts again once a reaction outside a run is done. Undefined
 * while the phase itself does not name a side, for example during a run.
 */
export function phaseOwner(state: GameState): Side | undefined {
  if (state.run) return undefined;
  if (state.phase.startsWith("runner_")) return "runner";
  if (state.phase.startsWith("corp_")) return "corp";
  return undefined;
}
