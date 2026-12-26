import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import boundedScoreProtectionStagingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-126-01-bounded-score-protection-staging-d205.json";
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

describe("selfplay cycle 126 decision checkpoints", () => {
  it("searches for genuinely missing defense without treating two installed layers as funded protection", () => {
    const capture = structuredClone<unknown>(
      boundedScoreProtectionStagingJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const decision = chooseAiAction(capture.input as AiDecisionInput);
    const { action, plan, executor } = expectCurrentPlanBinding(capture.input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(action).toMatchObject({
      type: "draw_card",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(plan.route).toMatchObject({
      actionType: "draw_card",
      capabilityId: "allocate_server_defense",
    });
    expect(executor.moduleState).toMatchObject({
      kind: "defense",
      signals: expect.arrayContaining([
        expect.objectContaining({
          phase: "draw_for_ice",
          serverId: "hq",
          actionIds: expect.arrayContaining([action.actionId]),
        }),
      ]),
    });
  });
});
