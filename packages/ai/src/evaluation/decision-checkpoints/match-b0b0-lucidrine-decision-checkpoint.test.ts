import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b0b0-lucidrine-archives-d9.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match B0B0 Lucidrine runner checkpoint", () => {
  it("rejects a run-only credit pool without a materializable Archives payoff", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(checkpointJson) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { plan, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.rig_and_coverage",
        target: { kind: "capability", id: "breaker_code_gate" },
      },
    );
    expect(action.costs).toEqual([{ clicks: 1 }]);
    const booster = result.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 310,
    )!;
    const archives = result.input.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        a.source === booster.instanceId &&
        a.payload?.serverId === "archives",
    )!;
    expect(archives.costs).toEqual([{ clicks: 1, credits: 0 }]);
    expect(plan.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: archives.actionId,
        disposition: "explicitly_nonproductive",
      }),
    );
  });
});
