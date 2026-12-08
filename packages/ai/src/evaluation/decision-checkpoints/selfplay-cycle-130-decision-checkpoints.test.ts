import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import multiSourceDamagePreventionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-130-01-multi-source-damage-prevention-d308.json";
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

describe("selfplay cycle 130 decision checkpoints", () => {
  it("rejects a second Force Shield prevention without the current run origin", () => {
    const capture = structuredClone<unknown>(
      multiSourceDamagePreventionJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const shield = capture.input.playerView.own.rig?.find(
      (card) => card.definitionId === 240,
    );
    const prevention = capture.input.playerView.pendingChoice?.options.find(
      (option) =>
        option.value === 1 &&
        option.id ===
          `card_implementation_damage_prevent_${shield?.instanceId}_0_1__prevent_amount_1`,
    );
    if (!prevention)
      throw new Error("Expected the recorded Force Shield option");
    prevention.metadata = { optionKind: "prevent_damage", amount: 1 };
    expect(shield).toMatchObject({ definitionId: 240, type: "program" });
    expect(() => chooseAiAction(capture.input as AiDecisionInput)).toThrow(
      expect.objectContaining({
        code: "window_origin_missing",
        context: expect.objectContaining({ owner: "window_resolution" }),
      }),
    );
    // Positive multi-source prevention executes through today's native run
    // windows in runner/run-window/private-rd-order.native.test.ts.
  });
});
