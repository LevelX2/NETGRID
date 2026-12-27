import { describe, expect, it } from "vitest";

import { assertSemanticObjectSideSafe } from "../diagnostics/semantic-redaction";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";

import {
  simulateStandardGame,
  assertRegularReplay,
} from "./last-call-at-rd.test-support";

describe("Last Call at R&D historical choice windows", () => {
  // Measured at 264.927 s in the three-shard gate; allow 600 s for this
  // functional full-game replay under concurrent load.
  it("does not materialize the historical Jack 'n' Joe window in the current Cheap Bag Seed 2 sequence", () => {
    let inspected = 0;
    const captures: AiSimulationDecisionCheckpointCapture[] = [];
    const summary = simulateStandardGame({
      seed: "last-call-panel-cheap-bag-batch-01-game-02",
      corpDeckId: "standard_corp_cheap_bag_tricks",
      // This seed has exceeded the old 480-action cap. Keep enough room
      // for a complete game result and deterministic replay.
      maxActions: 720,
      checkpoints: {
        select: ({ stateVersion }) => stateVersion === 153,
        capture(snapshot) {
          inspected++;
          if (
            snapshot.input.legalActions.some(
              (action) =>
                action.type === "play_event" &&
                snapshot.input.playerView.own.gripOrHq.some(
                  (card) =>
                    card.instanceId === action.source &&
                    card.definitionId === 307,
                ),
            )
          )
            captures.push(snapshot);
        },
      },
    });

    assertRegularReplay(summary);
    expect(inspected).toBe(1);
    expect(captures).toEqual([]);
  }, 600_000);

  it("does not materialize the historical Siren Seed 6 Archives-to-HQ window", () => {
    const playedOperations: number[] = [];
    let windows = 0;
    let observed = 0;
    const summary = simulateStandardGame({
      seed: "last-call-panel-siren-batch-01-game-06",
      maxActions: 720,
      corpDeckId: "standard_corp_siren_fortress",
      onApplied: ({ stateBefore, legalAction, input }) => {
        observed++;
        if (legalAction.type === "play_operation") {
          const card = stateBefore.cardInstances[legalAction.source];
          if (!card) throw Error("Missing operation source");
          playedOperations.push(card.definitionId);
        }
        if (
          input.playerView.pendingChoice?.source.startsWith(
            "v1922.corp_archives_to_hq:",
          )
        )
          windows++;
        if (
          input.playerView.pendingChoice ||
          input.legalActions.some(
            (a) =>
              a.type === "play_operation" &&
              stateBefore.cardInstances[a.source]?.definitionId === 508,
          )
        )
          assertSemanticObjectSideSafe(input, "sirenInput");
      },
    });
    assertRegularReplay(summary);
    expect(observed).toBeGreaterThan(0);
    expect(observed).toBe(summary.actionSequence.length);
    expect(playedOperations).not.toContain(508);
    expect(windows).toBe(0);
  }, 240_000);
});
