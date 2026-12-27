import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import noNeedTutorJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-fd7671-01-no-need-tutor-plan.json";
import centralTrashJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-fd7671-02-matchpoint-central-trash-reserve.json";
import releaseRunLockJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-fd7671-03-release-run-lock.json";
import exposeTargetJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-fd7671-04-expose-valuable-position.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match FD7671 runner decision checkpoints", () => {
  it("does not let a no-need tutor suppress the free HQ information run", () => {
    const checkpoint = fixture(noNeedTutorJson);
    const result = expectCheckpointToPass(checkpoint);
    const { action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.pressure_central",
        target: { kind: "server", id: "hq" },
      },
    );
    expect(action).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { serverId: "hq" },
    });
    const after = play(checkpoint, result);
    expect(after.run?.attackedServerId).toBe("hq");
    expect(after.runner.credits).toBe(
      checkpoint.engine.testOnlyGameState.runner.credits,
    );
    expect(after.runner.clicks).toBe(
      checkpoint.engine.testOnlyGameState.runner.clicks - 1,
    );
  });

  it("pressures the score-remote ICE before run-lock release", () => {
    expectIcePressure(fixture(releaseRunLockJson));
  });

  it("rejects the historical installed-Seeya choice without its Remote execution origin", () => {
    // This capture predates the source/target-bound Remote continuation.
    // Current positive selection and Engine replay are covered by
    // runner-remote-expose-preparation-real-engine.test.ts.
    expect(() => runAiDecisionCheckpoint(fixture(exposeTargetJson))).toThrow(
      "window_origin_missing",
    );
  });

  it("does not release the run lock without a click for the follow-up run", () => {
    const noFollowUpClick = mutateFixture(releaseRunLockJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.clicks = 1;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C01-NO-FOLLOW-UP-CLICK";
      checkpoint.expectation = {
        ...checkpoint.expectation,
        forbiddenActions: [
          { type: "trigger_ability", abilityId: "pay_to_remove_run_lock" },
        ],
      };
    });

    expectIcePressure(noFollowUpClick);
  });

  it("keeps the first HQ check run available before installing missing decoder coverage", () => {
    const missingDecoder = mutateFixture(noNeedTutorJson, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const decoderId = state.runner.rig.programs.find(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 228,
      );
      if (!decoderId) throw new Error("Expected installed Cyfermaster");
      state.runner.rig.programs = state.runner.rig.programs.filter(
        (instanceId) => instanceId !== decoderId,
      );
      state.runner.stack.push(decoderId);
      state.runner.memoryUsed -= 1;
      state.cardInstances[decoderId] = {
        ...state.cardInstances[decoderId]!,
        zone: { side: "runner", zone: "stack" },
      };
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C02-EARLY-CHECK-BEFORE-COVERAGE";
      checkpoint.expectation = {
        acceptableActions: [
          { type: "start_run", targetServerId: "hq" },
          { type: "gain_credit" },
        ],
        forbiddenActions: [{ sourceDefinitionId: 311 }],
      };
    });

    const result = expectCheckpointToPass(missingDecoder);
    const hq = result.input.legalActions.filter(
      (a) =>
        a.type === "start_run" &&
        a.source === "basic_action" &&
        a.payload?.serverId === "hq",
    );
    expect(hq).toHaveLength(1);
    expect(hq[0]!.costs).toEqual([{ clicks: 1 }]);
    expect(
      evaluateRunnerRunTargets({ input: result.input }).find(
        (t) => t.actionId === hq[0]!.actionId,
      ),
    ).toMatchObject({
      targetServerId: "hq",
      pathPassability: "reachable",
      recommendation: "run_if_free",
    });
    if (result.selectedAction!.type === "start_run")
      expect(result.selectedAction!.actionId).toBe(hq[0]!.actionId);
  });

  it("denies the prospective HQ campaign pool while distinguishing it from current cash", () => {
    expectProspectiveCampaignTrash(fixture(centralTrashJson));
  });

  it("denies the prospective HQ campaign pool when more credits are available", () => {
    const surplusCredits = mutateFixture(centralTrashJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.credits = 12;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C03-TRASH-SURPLUS";
    });

    expectProspectiveCampaignTrash(surplusCredits);
  });

  it("denies the prospective pool without inventing a current payout when no click remains", () => {
    const noFollowUpClick = mutateFixture(centralTrashJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.clicks = 0;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C05-TRASH-WITHOUT-RUN-CLICK";
    });

    expectProspectiveCampaignTrash(noFollowUpClick);
  });

  it("still requires the Remote origin when only one expose target remains", () => {
    const soleTarget = mutateFixture(exposeTargetJson, (checkpoint) => {
      const pendingChoice = checkpoint.engine.testOnlyGameState.pendingChoice;
      if (!pendingChoice) throw new Error("Expected expose choice");
      const state = checkpoint.engine.testOnlyGameState;
      const remote = state.corp.servers.find((s) => s.id === "r1")!;
      const hiddenRoots = remote.root.filter(
        (id) => !state.cardInstances[id]!.faceup,
      );
      expect(hiddenRoots).toHaveLength(1);
      pendingChoice.options = pendingChoice.options.filter(
        (option) => option.value === hiddenRoots[0],
      );
      expect(pendingChoice.options).toHaveLength(1);
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C04-SOLE-EXPOSE-TARGET";
      checkpoint.expectation = {
        choice: { mustSelectOptionIds: [pendingChoice.options[0]!.id] },
      };
    });

    expect(() => runAiDecisionCheckpoint(soleTarget)).toThrow(
      "window_origin_missing",
    );
  });
});

function expectProspectiveCampaignTrash(
  checkpoint: AiDecisionCheckpointV1,
): void {
  const result = expectCheckpointToPass(checkpoint);
  const state = checkpoint.engine.testOnlyGameState;
  const accessed = state.run!.accessedCardId!;
  expect(state.run!.attackedServerId).toBe("rd");
  expect(state.cardInstances[accessed]!.definitionId).toBe(549);
  const { action } = expectCurrentPlanBinding(result.input, result.decision!, {
    root: "runner.convert_run_window",
  });
  expect(result.input.playerView.run?.accessedCard).toMatchObject({
    instanceId: "current-access", definitionId: 549, known: true,
  });
  expect(action).toMatchObject({
    source: "current-access",
    costs: [{ credits: 3 }],
    payload: { accessTrashTotalCost: 3 },
  });
  const after = play(checkpoint, result);
  expect(after.corp.archives).toContain(accessed);
  expect(after.corp.rd).not.toContain(accessed);
  expect(after.runner.credits).toBe(state.runner.credits - 3);
  expect(after.runner.clicks).toBe(state.runner.clicks);
  expect(result.decision?.evidence).toEqual(
    expect.arrayContaining([
      "plan_action_assessment_evidence:runner_access_trash_visible_stored_credits:0",
      "plan_action_assessment_evidence:runner_access_trash_prospective_hosted_credits:15",
      "plan_action_assessment_evidence:runner_access_trash_prospective_rez_cost:4",
      "plan_action_assessment_evidence:runner_access_trash_impact_classes:prospective_economy",
    ]),
  );
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    ["cp-fd7671-01-no-need-tutor-plan"],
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

function play(
  checkpoint: AiDecisionCheckpointV1,
  result: ReturnType<typeof runAiDecisionCheckpoint>,
) {
  const state = checkpoint.engine.testOnlyGameState;
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  return applyNativeDecision(state, "runner", result.decision!);
}

function expectIcePressure(checkpoint: AiDecisionCheckpointV1) {
  const result = expectCheckpointToPass(checkpoint);
  const { root, action, plan } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    {
      root: "runner.contest_remote",
      target: { kind: "server", id: "r1" },
    },
  );
  const remote = result.input.playerView.servers.find((s) => s.id === "r1")!;
  const position = 3;
  const target = remote.ice[position]!;
  expect(plan.assessmentEvidenceCodes).toContain(
    `runner_targeted_ice_trash_preflight:${remote.id}:${target.instanceId}`,
  );
  expect(root.moduleState).toMatchObject({
    signal: {
      targetedIceTrashCommitment: {
        sourceActionId: action.actionId,
        sourceCardInstanceId: action.source,
        sourceDefinitionId: 298,
        plannedAtStateVersion: result.input.playerView.stateVersion,
        serverId: remote.id,
        targetIcePosition: position,
        targetIceInstanceId: target.instanceId,
        targetIceState: "rez_or_trash",
      },
    },
  });
  expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const state = checkpoint.engine.testOnlyGameState;
  const after = play(checkpoint, result);
  expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  expect(after.runner.credits).toBe(state.runner.credits - 1);
  expect(after.runnerTurnFlags?.runnerRunLockCreditCost).toBe(2);
  const iceId = state.corp.servers.find((s) => s.id === remote.id)!.ice[
    position
  ]!;
  expect(after.pendingChoice?.options).toContainEqual(
    expect.objectContaining({
      value: iceId,
      metadata: expect.objectContaining({
        targetServerId: remote.id,
        targetIcePosition: position,
      }),
    }),
  );
}
