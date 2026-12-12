import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import disgruntledArchivesJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-four-match-01-disgruntled-archives.json";
import insideJobRdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-four-match-02-inside-job-rd.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

describe("four-match card-hint decision checkpoints", () => {
  it("does not spend Disgruntled Ice Technician on the historical empty Archives run", () => {
    const result = runAiDecisionCheckpoint(fixture(disgruntledArchivesJson));

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("rejects assigning the Inside Job reserve to the direct run on the same server", () => {
    const cp = fixture(insideJobRdJson);
    const direct = cp.expectation.runTargets!.find(
      (t) => t.action?.type === "start_run",
    )!;
    direct.creditsAfterRun = 4;
    expect(runAiDecisionCheckpoint(cp)).toMatchObject({
      ok: false,
      code: "behavior_regression",
      message: expect.stringContaining("run_targets"),
    });
  });

  it("uses the cheaper Inside Job path while preserving its exact reaction budget", () => {
    const result = runAiDecisionCheckpoint(fixture(insideJobRdJson));

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { action: selectedAction } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "runner.pressure_central", target: { kind: "server", id: "rd" } },
    );
    const insideJobAction = result.input.legalActions.find(
      (action) =>
        action.type === "play_event" &&
        result.input.playerView.own.gripOrHq.some(
          (card) =>
            card.definitionId === 306 && card.instanceId === action.source,
        ) &&
        action.payload?.serverId === "rd",
    );
    if (!insideJobAction)
      throw new Error("Expected legal Inside Job R&D action");
    expect(selectedAction.actionId).toBe(insideJobAction.actionId);
    const targets = evaluateRunnerRunTargets({ input: result.input });
    const evaluation = targets.find(
      (t) => t.actionId === insideJobAction.actionId,
    );
    expect(evaluation).toMatchObject({
      pathPassability: "reachable",
      pathCost: 0,
      creditsAfterRun: 4,
    });
    expect(evaluation?.evidence).toEqual(
      expect.arrayContaining([
        "run_action_projection_bypass_first_ice:true",
        "run_action_projection_bypassed_first_ice:true",
        "path_passability:reachable",
      ]),
    );
    const hq = result.input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    const directHqEvaluation = targets.find((t) => t.actionId === hq.actionId);
    expect(directHqEvaluation).toMatchObject({
      targetServerId: "hq",
      accessServerId: "hq",
      pathPassability: "reachable",
      pathCost: 2,
      creditsAfterRun: 4,
      routeQuote: {
        reachability: "guaranteed_access",
        fundingGap: 0,
        unknownIceCount: 0,
      },
      unavoidableVisibleIceHazardCount: 0,
      visibleIceRunHazards: expect.arrayContaining([
        expect.objectContaining({
          kind: "trace_tag",
          minimumAvoidanceCost: 0,
          unavoidable: false,
        }),
      ]),
    });

    const unprotected = structuredClone(result.input);
    unprotected.playerView.own.rig = unprotected.playerView.own.rig!.filter(
      (card) => card.definitionId !== 373,
    );
    const unprotectedHq = evaluateRunnerRunTargets({ input: unprotected }).find(
      (entry) => entry.actionId === hq.actionId,
    );
    expect(unprotectedHq?.unavoidableVisibleIceHazardCount).toBe(1);
    expect(unprotectedHq?.score).toBeLessThan(0);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    ["cp-four-match-02-inside-job-rd"],
  );
}
