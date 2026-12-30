import { expect } from "vitest";
import type { GameState } from "@netgrid/shared";
import { hashState, replayEvents } from "../../index";

/** Replay the native suffix from the exact supplied checkpoint. */
export function expectReplayStable(before: GameState, after: GameState): void {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}
