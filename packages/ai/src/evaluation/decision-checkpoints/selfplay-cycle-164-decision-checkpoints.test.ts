import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import brainDrainInformationBudgetJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-164-01-brain-drain-information-budget-d201.json";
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

describe("selfplay cycle 164 decision checkpoints", () => {
  it("keeps visible random core damage mitigation above an information-probe spend limit", () => {
    const capture = structuredClone<unknown>(
      brainDrainInformationBudgetJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    const { input } = capture;
    const run = input.playerView.run!;
    const ice = run.encounteredIce!;
    const quote = ice.effectiveRunQuote!;
    expect(quote).toMatchObject({
      iceInstanceId: ice.instanceId,
      iceDefinitionId: 11,
      effectiveStrength: 3,
      subroutines: [
        {
          type: "random_damage",
          damageType: "core",
          amount: 3,
          sourceDefinitionId: ice.definitionId,
        },
      ],
    });
    const continuation = input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    expect(continuation.payload?.unbrokenSubroutineCount).toBe(1);
    expect(continuation.encounterSubroutineIds).toEqual(
      quote.subroutines.map((s) => s.id),
    );
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(input, deckSnapshotId!, capture.runtime);
    const decision = chooseAiAction(input);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "runner.contest_remote",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: run.attackedServerId },
      },
    );
    expect(executor.parentInstanceId).toBe(root.instanceId);
    expect(executor.target).toMatchObject({ kind: "window", id: `run:${run.runId}` });
    const breaker = input.playerView.own.rig!.find(
      (card) => card.definitionId === 266,
    )!;
    expect(breaker.strength).toBeLessThan(quote.effectiveStrength);
    expect(action).toMatchObject({
      type: "pump_breaker",
      source: breaker.instanceId,
      costs: [{ credits: 1 }],
      payload: {
        breakerId: breaker.instanceId,
        iceId: ice.instanceId,
        pumpStrengthAmount: 1,
      },
    });
    expect(decision.reasonCode).toBe("plan_first.runner.convert_run_window");
    expect(plan.route).toMatchObject({
      actionType: action.type,
      capabilityId: "convert_active_run_window",
    });
    expect(decision.evidence).toContain(
      `plan_assessment_evidence:runner_visible_encounter_requires_mitigation:${ice.definitionId}`,
    );
  });
});
