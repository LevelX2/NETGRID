import type { GameState, Side } from "@netgrid/shared";

/** Called by the transition owner at a public timing boundary, never by a scan. */
export function holdsEmptyWindows(state: GameState, side: Side): boolean {
  return state.reinforcedWindowHold?.[side] === true;
}

/** Public installation, regardless of the identity or abilities under it. */
export function hasFacedownRunnerResource(state: GameState): boolean {
  return state.runner.rig.resources.some(
    (id) => state.cardInstances[id]?.faceup === false,
  );
}
