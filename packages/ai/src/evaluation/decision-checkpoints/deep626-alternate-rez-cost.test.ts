import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { costProfileForAction } from "../../actions/action-cost-timing";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-deep626-corp-alternate-rez-d91.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};

describe("native exact alternate-subtype rez costs", () => {
  it.each([0, 1])("keeps selected variant %i fully priced", (value) => {
    const action = checkpoint.input.legalActions.find(
      (a) => a.type === "rez_ice" && a.payload?.variableRezValue === value,
    )!;
    expect(action.payload?.rezCostPaid).toBe(6 + value);
    expect(costProfileForAction(action)).toMatchObject({
      creditCost: 6 + value,
      clickCost: 0,
      costKnownStatus: "known",
      additionalCosts: [],
    });
  });

  it("selects the bound Defense rez without losing the current route head", () => {
    assertReplayFacts(checkpoint.validation);
    const { input, runtime } = structuredClone(checkpoint);
    const before = JSON.stringify(input.playerView);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (candidate) => candidate.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(JSON.stringify(input.playerView)).toBe(before);
    expect(action.type).toBe("rez_ice");
    expect(action.payload?.variableRezKind).toBe("alternate_subtype");
    const { root, executor, plan } = expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      target: { kind: "capability", id: "allocate_server_defense" },
    });
    expect(root.instanceId).toBe(executor.instanceId);
    expect(plan.route).toMatchObject({
      capabilityId: "allocate_server_defense",
    });
    const run = input.playerView.run!;
    expect(run.position).toMatchObject({
      kind: "ice",
      serverId: run.attackedServerId,
    });
    if (run.position?.kind !== "ice") throw new Error("Missing rez position");
    const ice = input.playerView.servers.find(
      (s) => s.id === run.attackedServerId,
    )!.ice[run.position.iceIndex]!;
    expect(ice.definitionId).toBe(75);
    expect(action).toMatchObject({
      source: ice.instanceId,
      costs: [{ credits: 7 }],
      payload: {
        cardId: ice.instanceId,
        baseRezCost: 6,
        variableRezAdditionalCost: 1,
        selectedSubtypesAfterRez: "wall",
        rezCostPaid: 7,
      },
    });
  });
});
