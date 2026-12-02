import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import type { GameState, PlayerAction } from "@netgrid/shared";
import { expect } from "vitest";

/** A functional prefix follows today's Engine while retaining exact replay.
 * Historical hashes also encode unrelated schema and rule changes. */
export function applyDeterministicEngineStep(
  state: GameState,
  action: PlayerAction,
): GameState {
  const initial = structuredClone(state);
  const result = applyAction(state, action);
  if (!result.ok)
    throw new Error(
      `engine_prefix_rejected:${action.actionId}:${result.error.code}`,
    );
  const replay = replayEvents(initial, [result.event]);
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(hashGameState(result.state)).toBe(hashGameState(replay.state));
  return result.state;
}
