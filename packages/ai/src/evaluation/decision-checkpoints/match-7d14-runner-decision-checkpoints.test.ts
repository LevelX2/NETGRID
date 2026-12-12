import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyAction, hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import staleFundingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7d14-01-urgent-run-over-stale-funding.json";
import fundedInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7d14-01b-urgent-run-over-funded-install.json";
import matchpointDiscardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-7d14-02-matchpoint-discard.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 7D14 runner decision checkpoints", () => {
  it.each([
    ["stale funding", staleFundingJson],
    ["funded", fundedInstallJson],
  ] as const)(
    "installs HQ Interface for the exact central-pressure payoff with %s",
    (_name, json) => {
      const cp = fixture(json);
      const { input, decision } = expectCheckpointToPass(cp);
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        input,
        decision!,
        {
          root: "runner.pressure_central",
          target: { kind: "server", id: "hq" },
        },
      );
      expect(executor.instanceId).toBe(root.instanceId);
      const source = interfaceInGrip(cp);
      expect(action).toMatchObject({
        type: "install_card",
        source,
        costs: [{ clicks: 1, credits: 4 }],
        payload: { cardId: source },
      });
      expect(plan.assessmentEvidenceCodes).toContain(
        "runner_access_payoff_campaign:hq:" + source,
      );
      const before = cp.engine.testOnlyGameState;
      const state = structuredClone(before);
      state.eventLog = structuredClone(cp.engine.eventPrefix);
      const installed = applyAction(state, {
        matchId: before.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: before.stateVersion,
      });
      if (!installed.ok) throw new Error(installed.error.message);
      expect(installed.state.runner.rig.hardware).toContain(source);
      expect(installed.state.runner.grip).not.toContain(source);
      expect(installed.state.runner.credits).toBe(before.runner.credits - 4);
      expect(installed.state.runner.clicks).toBe(before.runner.clicks - 1);
    },
  );

  it("retains HQ closeout and immediate liquidity at matchpoint discard", () => {
    expectCheckpointToPass(fixture(matchpointDiscardJson));
  });

  it("draws the remote's missing sentry answer when the competing R&D path is not payable", () => {
    const noPayableRun = mutateFixture(staleFundingJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.credits = 0;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "7D14-C01-FUND-WITHOUT-PAYABLE-RUN";
      checkpoint.expectation = {
        acceptableActions: [{ type: "draw_card" }],
        runTargets: [
          {
            action: { type: "start_run" },
            targetServerId: "rd",
            pathPassability: "blocked_unpayable",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["runner.rig_and_coverage"],
          acceptableCapabilities: ["draw_for_answer_breaker_sentry"],
          requiredAssessmentEvidence: [
            "runner_known_remote_coverage_project:r1",
          ],
        },
      };
    });

    expectCheckpointToPass(noPayableRun);
  });

  it("may discard the hand copy when the same HQ interface is installed", () => {
    const installedEquivalent = mutateFixture(
      matchpointDiscardJson,
      (checkpoint) => {
        const state = checkpoint.engine.testOnlyGameState;
        const handInstanceId = interfaceInGrip(checkpoint);
        const installedInstanceId = "runner_341_companion_installed";
        const handCard = state.cardInstances[handInstanceId];
        if (!handCard) throw new Error("Expected HQ Interface in grip");
        state.cardInstances[installedInstanceId] = {
          ...handCard,
          instanceId: installedInstanceId,
          zone: { side: "runner", zone: "rig" },
        };
        state.runner.rig.hardware.push(installedInstanceId);
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId = "7D14-C02-DISCARD-INSTALLED-EQUIVALENT";
        checkpoint.expectation = {
          discardChoice: {
            mustDiscardDefinitionIds: [341],
          },
        };
      },
    );

    expectCheckpointToPass(installedEquivalent);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "cp-7d14-01-urgent-run-over-stale-funding",
      "cp-7d14-01b-urgent-run-over-funded-install",
    ],
  );
  return checkpoint;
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

function interfaceInGrip(cp: AiDecisionCheckpointV1) {
  const state = cp.engine.testOnlyGameState;
  const copies = state.runner.grip.filter(
    (id) => state.cardInstances[id]!.definitionId === 341,
  );
  expect(copies).toHaveLength(1);
  return copies[0]!;
}
