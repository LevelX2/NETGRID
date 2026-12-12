import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-future-only-rez.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it("SP-287 preserves five credits by declining a future-only rez at the actual D9 checkpoint", () => {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  expect(input.playerView.stateVersion).toBe(8);
  expect(input.playerView.own.credits).toBe(5);
  const decline = input.legalActions.find(
    (action) => action.type === "decline_rez",
  )!;
  expect(decline.expiresAtStateVersion).toBe(8);
  const { root, executor, action, plan } = expectCurrentPlanBinding(input, chooseAiAction(input), {
    root: "corp.defend_servers",
  });
  expect(root.instanceId).toBe(executor.instanceId);
  expect(plan.route?.capabilityId).toBe("allocate_server_defense");
  expect(action).toBe(decline);
  expect(action.costs).toEqual([]);
  const ice = input.playerView.servers.find((server) => server.id === "rd")!.ice[0]!;
  expect(input.playerView.run).toMatchObject({ attackedServerId: "rd", phase: "approach_ice" });
  expect(ice.definitionId).toBe(434);
  expect(input.legalActions).toContainEqual(expect.objectContaining({
    type: "rez_ice",
    source: ice.instanceId,
    costs: [{ credits: 2 }],
  }));
});
