import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

import zeroCreditRdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-01-zero-credit-rd-risk.json";
import junkyardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-02-junkyard-not-economy.json";
import blockedInsideJobJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-03-inside-job-blocked-unpayable.json";
import knownAbortJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-04-known-unpayable-run-abort.json";
import earlyCheckRunJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-05-early-remote-check-run.json";
import livewireJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-06-livewire-real-economy.json";
import fundedRdTargetEvaluationJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-07-funded-known-rd-target-evaluation.json";
import reachableInsideJobJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-four-match-02-inside-job-rd.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match E8886 runner decision checkpoints", () => {
  it.each([
    [
      "E8886-F01 develops coverage before a zero-credit unknown R&D path",
      zeroCreditRdJson,
    ],
    ["E8886-F02 does not treat empty-heap Junkyard as economy", junkyardJson],
    [
      "E8886-F03 rejects an action-specific unpayable Inside Job",
      blockedInsideJobJson,
    ],
    ["E8886-F04 jacks out of a known unpayable remaining path", knownAbortJson],
  ])("satisfies %s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it("uses the exact remote ICE-pressure event before committing the early check-run", () => {
    expectCheckpointToPass(fixture(earlyCheckRunJson));
  });

  it("classifies a fully known and exactly funded R&D path as runnable without requiring it to win central target selection", () => {
    const current = fixture(fundedRdTargetEvaluationJson);
    // The test concerns the current known ICE and the exact payment, not a
    // memory assembled from unrelated historic run events.
    current.engine.eventPrefix = [];
    current.engine.testOnlyGameState.eventLog = [];
    current.engine.stateHash = hashGameState(current.engine.testOnlyGameState);
    current.source.kind = "synthetic_companion";
    current.expectation.runTargets![0]!.recommendation = "run_now";
    expectCheckpointToPass(current);
  });

  it("keeps Livewire's Contacts as real economy", () => {
    expectCheckpointToPass(fixture(livewireJson));
  });

  it("keeps a reachable Inside Job line legal while funding its reserve", () => {
    const result = runAiDecisionCheckpoint(fixture(reachableInsideJobJson));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    expect(
      result.input.legalActions.some(
        (action) =>
          action.type === "play_event" &&
          result.input.playerView.own.gripOrHq.some(
            (card) =>
              card.definitionId === 306 && card.instanceId === action.source,
          ) &&
          action.payload?.serverId === "rd",
      ),
    ).toBe(true);
  });

  it("keeps recovery setup available when the heap has a visible target", () => {
    const recoveryTarget = mutateFixture(junkyardJson, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const target = state.runner.grip.find(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 291,
      );
      if (!target) throw new Error("Expected Bodyweight recovery target");
      state.runner.grip = state.runner.grip.filter(
        (instanceId) => instanceId !== target,
      );
      state.runner.heap.push(target);
      state.cardInstances[target] = {
        ...state.cardInstances[target]!,
        zone: { side: "runner", zone: "heap" },
      };
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "E8886-C04-RECOVERY-TARGET";
      const junkyard = state.runner.grip.find(
        (id) => state.cardInstances[id]!.definitionId === 377,
      );
      if (!junkyard) throw Error("Expected Junkyard BBS in grip");
      checkpoint.expectation = {
        acceptableActions: [{ type: "gain_credit" }],
        planExecution: {
          acceptablePlanKinds: ["runner.economy"],
          acceptableCapabilities: ["gain_general_liquid_credits"],
          requiredAssessmentEvidence: [
            `runner_development_funding:card:${junkyard}`,
          ],
        },
      };
    });

    const result = runAiDecisionCheckpoint(recoveryTarget);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { root, plan, executor } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.develop_board_and_hand",
        executor: "runner.economy",
        target: { kind: "card", id: "377" },
      },
    );
    expect(plan.executionOrigin?.rootPlanInstanceId).toBe(root.instanceId);
    expect(root).toMatchObject({
      phase: "fund",
      viability: "ready",
      moduleState: {
        signal: {
          definitionId: 377,
          fundingGap: 2,
          supportNeedId: executor.parentNeedId,
        },
      },
    });
    expect(executor.parentNeedId).toBeDefined();
  });

  it("assigns an installed Junkyard top-card recovery action to the development plan", () => {
    const installedRecovery = mutateFixture(junkyardJson, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const junkyard = state.runner.grip.find(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 377,
      );
      const target = state.runner.grip.find(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 291,
      );
      if (!junkyard || !target)
        throw new Error("Expected Junkyard and recovery target");
      state.runner.grip = state.runner.grip.filter(
        (instanceId) => instanceId !== junkyard && instanceId !== target,
      );
      state.runner.rig.resources.push(junkyard);
      state.runner.heap.push(target);
      state.cardInstances[junkyard] = {
        ...state.cardInstances[junkyard]!,
        zone: { side: "runner", zone: "rig" },
      };
      state.cardInstances[target] = {
        ...state.cardInstances[target]!,
        zone: { side: "runner", zone: "heap" },
      };
      state.runner.credits = 9;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "E8886-C06-INSTALLED-TOP-RECOVERY";
      checkpoint.expectation = {
        forbiddenActions: [{ type: "end_turn" }],
      };
    });

    const result = runAiDecisionCheckpoint(installedRecovery);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const state = installedRecovery.engine.testOnlyGameState;
    const recovery = result.input.legalActions.find(
      (a) =>
        a.payload?.cardImplementationEffectKind === "move_top_trash_to_grip",
    )!;
    expect(state.cardInstances[recovery.source!]!.definitionId).toBe(377);
    expect(recovery).toMatchObject({
      costs: [{ clicks: 1, credits: 1 }],
      payload: {
        targetCardId: state.runner.heap.at(-1),
        targetDefinitionId: 291,
      },
    });
    expect(
      residentPlanPortfolioSnapshot(result.input)!.instances,
    ).toContainEqual(
      expect.objectContaining({
        moduleId: "runner.develop_board_and_hand",
        viability: "ready",
        phase: "execute",
        moduleState: expect.objectContaining({
          signal: expect.objectContaining({
            definitionId: 377,
            actionIds: [recovery.actionId],
          }),
        }),
      }),
    );
  });

  it("continues when the same remaining known path is now affordable", () => {
    const fundedContinuation = mutateFixture(knownAbortJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.credits = 2;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "E8886-C05-FUNDED-CONTINUE";
      checkpoint.expectation = {
        acceptableActions: [{ type: "continue_run" }],
      };
    });

    expectCheckpointToPass(fundedContinuation);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "cp-e8886-03-inside-job-blocked-unpayable",
      "cp-four-match-02-inside-job-rd",
    ],
  );
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
