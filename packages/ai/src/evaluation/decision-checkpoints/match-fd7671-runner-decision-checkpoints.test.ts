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
  it.each([
    [
      "does not let a no-need tutor plan suppress the free HQ run",
      noNeedTutorJson,
    ],
    [
      "pressures the score-remote ICE before run-lock release",
      releaseRunLockJson,
    ],
  ])("%s", (_label, json) => {
    const checkpoint = fixture(json);
    if (json === noNeedTutorJson) {
      // The visible HQ is a free information check. A successful-run window
      // alone does not certify material access payoff.
      checkpoint.expectation.planExecution = {
        acceptablePlanKinds: ["runner.pressure_central"],
        acceptableCapabilities: ["pressure_hq_information"],
      };
    }
    expectCheckpointToPass(checkpoint);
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
        forbiddenActions: [{ actionId: "rx" }],
      };
    });

    expectCheckpointToPass(noFollowUpClick);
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
        acceptableActions: [{ actionId: "rs.hq" }, { type: "gain_credit" }],
        forbiddenActions: [{ sourceDefinitionId: 311 }],
        runTargets: [
          {
            actionId: "rs.hq",
            pathPassability: "reachable",
            recommendation: "run_if_free",
          },
        ],
      };
    });

    expectCheckpointToPass(missingDecoder);
  });

  it("denies the prospective HQ campaign pool while distinguishing it from current cash", () => {
    expectProspectiveCampaignTrash(fixture(centralTrashJson));
  });

  it("denies the prospective HQ campaign pool when more credits are available", () => {
    const surplusCredits = mutateFixture(centralTrashJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.credits = 12;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C03-TRASH-SURPLUS";
      checkpoint.expectation = {
        acceptableActions: [{ type: "trash_accessed_card" }],
        planExecution: { acceptablePlanKinds: ["runner.convert_run_window"] },
      };
    });

    expectProspectiveCampaignTrash(surplusCredits);
  });

  it("denies the prospective pool without inventing a current payout when no click remains", () => {
    const noFollowUpClick = mutateFixture(centralTrashJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.clicks = 0;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C05-TRASH-WITHOUT-RUN-CLICK";
      checkpoint.expectation = {
        acceptableActions: [{ type: "trash_accessed_card" }],
        planExecution: { acceptablePlanKinds: ["runner.convert_run_window"] },
      };
    });

    expectProspectiveCampaignTrash(noFollowUpClick);
  });

  it("still requires the Remote origin when only one expose target remains", () => {
    const soleTarget = mutateFixture(exposeTargetJson, (checkpoint) => {
      const pendingChoice = checkpoint.engine.testOnlyGameState.pendingChoice;
      if (!pendingChoice) throw new Error("Expected expose choice");
      pendingChoice.options = pendingChoice.options.filter(
        (option) => option.id === "card_h12xsk9g",
      );
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "FD7671-C04-SOLE-EXPOSE-TARGET";
      checkpoint.expectation = {
        choice: { mustSelectOptionIds: ["card_h12xsk9g"] },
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
  checkpoint.expectation = {
    acceptableActions: [
      {
        type: "trash_accessed_card",
        actionId: "rv.c3e5.3",
      },
    ],
    planExecution: { acceptablePlanKinds: ["runner.convert_run_window"] },
  };
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  expect(result.selectedAction?.costs).toEqual([{ credits: 3 }]);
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

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
