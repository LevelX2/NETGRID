import type { GameEvent, PlayerAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { assertSemanticObjectSideSafe } from "../diagnostics/semantic-redaction";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import { applyAction } from "@netgrid/engine";
import {
  simulateStandardGame,
  singletonKeyCardRegressionCards,
  assertRegularReplay,
} from "./last-call-at-rd.test-support";
describe("Last Call at R&D exact choice-window regressions", () => {
  it("replays the frozen singleton variant deterministically and resolves its actual start windows legally", () => {
    const captures: AiSimulationDecisionCheckpointCapture[] = [];
    const appliedChoiceEvents = new Map<number, GameEvent>();
    let followUpIndex: number | undefined;
    const first = simulateStandardGame({
      seed: "last-call-panel-fast-advance-batch-01-game-01",
      corpDeckId: "standard_corp_universal_fast_advance",
      runnerCards: singletonKeyCardRegressionCards(),
      runnerDeckHash: "standard-deck:a71c0dcc",
      checkpoints: {
        select: ({ actionIndex, choiceSource }) =>
          actionIndex === followUpIndex ||
          choiceSource?.startsWith("runner_start.order:") === true,
        capture(snapshot) {
          const event = snapshot.state.eventLog.at(-1);
          if (
            event &&
            captures.some(
              (capture) =>
                capture.state.stateVersion === event.stateVersionBefore,
            )
          )
            appliedChoiceEvents.set(event.stateVersionBefore, event);
          if (
            snapshot.input.playerView.pendingChoice?.source.startsWith(
              "runner_start.order:",
            )
          ) {
            captures.push(snapshot);
            followUpIndex = snapshot.actionIndex + 1;
          }
        },
      },
    });
    const second = simulateStandardGame({
      seed: "last-call-panel-fast-advance-batch-01-game-01",
      corpDeckId: "standard_corp_universal_fast_advance",
      runnerCards: singletonKeyCardRegressionCards(),
      runnerDeckHash: "standard-deck:a71c0dcc",
    });

    assertRegularReplay(first);
    assertRegularReplay(second);
    expect(first.finalStateHash).toBe(second.finalStateHash);
    expect(first.actionSequence).toEqual(second.actionSequence);

    // Singleton card counts do not forbid simultaneous effects from different
    // sources. Window occurrence is gameplay; legal resolution and replay are
    // the contract for this deterministic full-game comparison.
    for (const capture of captures) {
      assertSemanticObjectSideSafe(capture.input, "singletonStartChoiceInput");
      const resolution = first.actionSequence.find(
        (entry) => entry.stateVersionBefore === capture.state.stateVersion,
      );
      expect(resolution).toMatchObject({
        side: "runner",
        actionType: "resolve_choice",
        fallbackUsed: false,
      });
      const event = appliedChoiceEvents.get(capture.state.stateVersion);
      expect(event).toBeDefined();
      const recordedAction = event?.privatePayload?.runner?.action as
        | PlayerAction
        | undefined;
      expect(recordedAction).toMatchObject({
        matchId: capture.state.matchId,
        side: "runner",
        clientKnownStateVersion: capture.state.stateVersion,
      });
      expect(
        capture.input.legalActions.some(
          (action) => action.actionId === recordedAction!.actionId,
        ),
      ).toBe(true);
      const applied = applyAction(capture.state, recordedAction!);
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw new Error(applied.error.message);
      expect(applied.stateHash).toBe(event!.stateHashAfter);
    }
  }, 240_000);
});
