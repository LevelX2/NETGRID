import type { GameState, Side } from "@netgrid/shared";

/** Called by the transition owner at a public timing boundary, never by a scan. */
export function holdsEmptyWindows(state: GameState, side: Side): boolean {
  return state.reinforcedWindowHold?.[side] === true;
}
