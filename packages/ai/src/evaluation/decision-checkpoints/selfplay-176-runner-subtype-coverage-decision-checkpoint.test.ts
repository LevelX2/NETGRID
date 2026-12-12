import { describe, expect, it } from "vitest";

import subtypeCoverageJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-176-morphing-tool-subtype-coverage-d157.json";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";

describe("selfplay 176 Runner subtype coverage decision checkpoint", () => {
  it("retains affordable Fetch avoidance instead of buying an unnecessary wall change", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(subtypeCoverageJson) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    // The known HQ ICE is Fetch, not a wall. The old expectation paid one
    // credit to make its three-credit trace response unaffordable, then
    // mistook the missing avoidance cost for an improved prepared path.
    const wallOffers = result.input.legalActions.filter(
      (a) =>
        a.payload?.runnerAbility === "change_icebreaker_subtype" &&
        a.payload.selectedSubtype === "wall",
    );
    expect(wallOffers).toHaveLength(1);
    expect(wallOffers[0]!.costs).toContainEqual(
      expect.objectContaining({ credits: 1 }),
    );
    expect(result.selectedAction!.actionId).not.toBe(wallOffers[0]!.actionId);
    const direct = result.input.legalActions.filter(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(direct).toHaveLength(1);
    const hq = evaluateRunnerRunTargets({ input: result.input }).find(
      (target) => target.actionId === direct[0]!.actionId,
    )!;
    expect(hq.routeQuote?.preRunPreparation).toBeUndefined();
    expect(hq.routeQuote?.knownCost).toBe(3);
    expect(hq.visibleTraceTagHazardUnavoidable).toBe(false);
  });
});
