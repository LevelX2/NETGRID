import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import type { DevelopmentState } from "../../runner/hand-development/development-types";
import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import delayedEconomyReserveJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-c6eedf46-01-delayed-economy-reserve.json";
import immediateEconomyJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-06-livewire-real-economy.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match C6EEDF46 runner risk and economy checkpoints", () => {
  it("funds the current R&D-interface plan instead of spending the reserve on delayed economy", () => {
    const checkpoint = fixture(delayedEconomyReserveJson);
    const result = expectCheckpointToPass(checkpoint);
    const { root, executor, plan, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.develop_board_and_hand",
        executor: "runner.economy",
      },
    );
    expect(plan.executionOrigin?.rootPlanInstanceId).toBe(root.instanceId);
    const cards = result.input.playerView.own.gripOrHq.filter(
      (card) => card.definitionId === 351,
    );
    expect(cards).toHaveLength(1);
    const signal = (root.moduleState as DevelopmentState).signal;
    expect(signal).toMatchObject({
      definitionId: 351,
      phase: "fund",
      developmentId: `card:${cards[0]!.instanceId}`,
      fundingGap: 2,
      developmentFundingMilestone: { targetCredits: 6, observedCredits: 4 },
    });
    expect(signal.supportNeedId).toBeDefined();
    expect(executor.parentNeedId).toBe(signal.supportNeedId);
    expect(signal.fundingRouteActionIds).toContain(action.actionId);
    expect(plan.assessmentEvidenceCodes).toContain(
      `runner_development_funding:${signal.developmentId}`,
    );
    expect(action).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    expectLiquidity(checkpoint, result, 1);
  });

  it("uses the funded R&D-interface preparation route after R&D cadence is consumed", () => {
    const fundedDelayedEconomy = mutateFixture(
      delayedEconomyReserveJson,
      (checkpoint) => {
        checkpoint.engine.testOnlyGameState.runner.credits = 10;
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId = "C6EEDF46-C01-FUNDED-DELAYED-ECONOMY";
        checkpoint.expectation = {
          acceptableActions: [
            {
              type: "install_card",
              sourceDefinitionId: 351,
            },
          ],
          planExecution: {
            acceptablePlanKinds: ["runner.pressure_central"],
            acceptableCapabilities: ["develop_351"],
            requiredAssessmentEvidence: [
              "central_pressure_preparation_actions:1",
            ],
          },
        };
      },
    );

    const result = expectCheckpointToPass(fundedDelayedEconomy);
    const { root, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.pressure_central",
        target: { kind: "server", id: "rd" },
      },
    );
    expect(root.moduleState).toMatchObject({
      signal: {
        preparationActionIds: [action.actionId],
        accessPayoffCampaign: {
          payoffCardInstanceId: action.source,
          payoffDefinitionId: 351,
          installCost: 4,
        },
      },
    });
    expect(action.costs).toEqual([{ clicks: 1, credits: 4 }]);
    const after = expectLiquidity(fundedDelayedEconomy, result, -4);
    expect(after.runner.rig.hardware).toContain(action.source);
    const riggedInvestmentsInstanceId =
      result.input.playerView.own.gripOrHq.find(
        (card) => card.definitionId === 386,
      )?.instanceId;
    expect(riggedInvestmentsInstanceId).toBeDefined();
    expect(
      result.input.legalActions.some(
        (action) =>
          action.type === "install_card" &&
          action.source === riggedInvestmentsInstanceId,
      ),
    ).toBe(true);
  });

  it("keeps an immediate net-positive economy action available", () => {
    const checkpoint = fixture(immediateEconomyJson);
    const result = expectCheckpointToPass(checkpoint);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "runner.economy" },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(plan.executionOrigin?.rootPlanInstanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      type: "play_event",
      costs: [{ clicks: 1, credits: 0 }],
      payload: { gainCreditsAmount: 3 },
    });
    expect(result.input.playerView.own.gripOrHq).toContainEqual(
      expect.objectContaining({ instanceId: action.source, definitionId: 309 }),
    );
    const after = expectLiquidity(checkpoint, result, 3);
    expect(after.runner.heap).toContain(action.source);
  });

  it("does not expose the later damage cards to the historical decision", () => {
    const checkpoint = fixture(delayedEconomyReserveJson);
    const serializedPublicPrefix = JSON.stringify(
      checkpoint.engine.eventPrefix.map((e) => e.publicPayload),
    );
    expect(serializedPublicPrefix).not.toMatch(
      /"\w*definitionId":(?:496|519)\b/i,
    );
    expect(serializedPublicPrefix).not.toContain("Chance Observation");
    expect(serializedPublicPrefix).not.toContain("Urban Renewal");
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    ["cp-c6eedf46-01-delayed-economy-reserve"],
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

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}

function expectLiquidity(
  checkpoint: AiDecisionCheckpointV1,
  result: ReturnType<typeof runAiDecisionCheckpoint>,
  delta: number,
) {
  const state = checkpoint.engine.testOnlyGameState;
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  const after = applyNativeDecision(state, "runner", result.decision!);
  expect(after.runner.credits).toBe(state.runner.credits + delta);
  expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  return after;
}
