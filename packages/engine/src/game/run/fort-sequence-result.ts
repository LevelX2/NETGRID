import type { GameState, PublicEventPayload } from "@netgrid/shared";

type Result = NonNullable<PublicEventPayload["fortSequenceResult"]>;

// A resumed ICE rez or paid break uses its original action object. Both
// actions operate on the same per-transition state created by applyAction.
// Only the actual resolution records a result. Replay repeats that resolution.
const results = new WeakMap<GameState, Result>();

export function recordFortSequenceResult(state: GameState, result: Result): void {
  results.set(state, result);
}

export function publicFortSequenceResult(state: GameState): Result | undefined {
  return results.get(state);
}
