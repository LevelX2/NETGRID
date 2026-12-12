import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyAction } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b0b0-city-surveillance-bodyweight-d57.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match B0B0 City Surveillance runner checkpoint", () => {
  it("funds the current Shell Traders development without adding tags", () => {
    const cp = structuredClone(
      checkpointJson,
    ) as unknown as AiDecisionCheckpointV1;
    const result = runAiDecisionCheckpoint(cp);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { action, executor, root, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.develop_board_and_hand",
        executor: "runner.economy",
        target: { kind: "card", id: "388" },
      },
    );
    const shell = result.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 388,
    )!;
    expect(plan.assessmentEvidenceCodes).toContain(
      "runner_development_funding:card:" + shell.instanceId,
    );
    expect(executor.parentNeedId).toBeDefined();
    expect(root.moduleState).toMatchObject({
      signal: { definitionId: 388, supportNeedId: executor.parentNeedId },
    });
    const state = cp.engine.testOnlyGameState;
    state.eventLog = structuredClone(cp.engine.eventPrefix);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.runner).toMatchObject({
      tags: state.runner.tags,
      credits: state.runner.credits + 1,
      clicks: state.runner.clicks - 1,
      grip: state.runner.grip,
    });
  });
});
