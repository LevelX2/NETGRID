import {
  getLegalActions,
  hashState,
  replayEvents,
  applyAction,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction, CardInstanceId } from "@netgrid/shared";
import { expect } from "vitest";

// Only the preparation is chosen by the AI. Use the same legal follow-up for both branches.
export function expectControlledRemoteRun(
  prepared: GameState,
  agenda: CardInstanceId,
  wins: boolean,
) {
  function advance(state: GameState, action: LegalAction) {
    const next = applyAction(state, {
      matchId: state.matchId,
      clientKnownStateVersion: state.stateVersion,
      side: "runner",
      actionId: action.actionId,
    });
    if (!next.ok) throw Error(next.error.message);
    return next.state;
  }
  const run = getLegalActions(prepared, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  expect(run).toBeDefined();
  let next = advance(prepared, run!);
  for (let i = 0; i < 10 && next.run && !next.winner; i++) {
    const legal = getLegalActions(next, "runner");
    const action = [
      "break_subroutine",
      "steal_agenda",
      "access_card",
      "decline_trash",
      "continue_run",
    ]
      .map((type) => legal.find((a) => a.type === type))
      .find((a) => a !== undefined);
    expect(
      action,
      "expected a legal continuation for the controlled run",
    ).toBeDefined();
    next = advance(next, action!);
  }
  expect(
    Boolean(next.run && !next.winner),
    "the run must finish before the step limit",
  ).toBe(false);
  expect(next.winner).toBe(wins ? "runner" : null);
  expect(next.runner.scoreArea.includes(agenda)).toBe(wins);
  expect(validateGameState(next).ok).toBe(true);
  const replay = replayEvents(
    prepared,
    next.eventLog.slice(prepared.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
}
