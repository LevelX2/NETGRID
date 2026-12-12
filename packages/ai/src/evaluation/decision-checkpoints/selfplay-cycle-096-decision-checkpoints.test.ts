import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import payEtrAfterBreakJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-096-01-pay-etr-after-hard-break-d69.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type ReconstructedDecisionCapture = {
  provenance: "reconstructed_from_persisted_decision_sources";
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

describe("selfplay cycle 096 decision checkpoints", () => {
  it("breaks the hard ETR when the remaining conditional ETR is payable", () => {
    const capture = structuredClone<unknown>(
      payEtrAfterBreakJson,
    ) as ReconstructedDecisionCapture;
    // Both quoted subroutines are still open in this checkpoint. Supply the
    // exact remaining-ID projection required by the current Engine contract.
    const continuation = capture.input.legalActions.find(
      (action) => action.payload?.encounterContinue === true,
    )!;
    continuation.encounterSubroutineIds = ["0", "1"];
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const decision = chooseAiAction(capture.input);

    const { input } = capture;
    const run = input.playerView.run!;
    expect(run.attackedServerId).toBe("hq");
    expect(run.encounteredIce).toMatchObject({
      definitionId: 491,
      rezzed: true,
    });
    // Tesseract appends a payable ETR after Wall of Static's unconditional stop.
    const hq = input.playerView.servers.find(
      (s) => s.id === run.attackedServerId,
    )!;
    expect(hq.root).toContainEqual(
      expect.objectContaining({ definitionId: 582, rezzed: true }),
    );
    expect(continuation.payload).toMatchObject({
      unbrokenSubroutineCount: 2,
      encounterWillEndRun: true,
    });
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "runner.pressure_central",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: run.attackedServerId },
      },
    );
    const breaker = input.playerView.own.rig!.find(
      (card) => card.definitionId === 139,
    )!;
    expect(action).toMatchObject({
      type: "break_subroutine",
      source: breaker.instanceId,
      costs: [{ credits: 2 }],
      payload: {
        iceId: run.encounteredIce!.instanceId,
        breakerId: breaker.instanceId,
        subroutineIndex: 0,
      },
    });
    expect(input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "break_subroutine",
        source: breaker.instanceId,
        costs: [{ credits: 2 }],
        payload: expect.objectContaining({
          iceId: run.encounteredIce!.instanceId,
          subroutineIndex: 1,
        }),
      }),
    );
    expect(input.playerView.own.credits - action.costs[0]!.credits!).toBe(1);
    expect(executor.target).toEqual({ kind: "window", id: `run:${run.runId}` });
    expect(decision.decisionDebug?.planKind).toBe("runner.convert_run_window");
    expect(plan).toMatchObject({
      selectionAuthority: "turn_plan_commitment",
      executionOrigin: {
        rootPlanInstanceId: root.instanceId,
        leafPlanInstanceId: executor.instanceId,
      },
      selectedStep: { parentInstanceId: root.instanceId },
      route: {
        capabilityId: "convert_active_run_window",
        actionType: action.type,
      },
    });
  });
});
