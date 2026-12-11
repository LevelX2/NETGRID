import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import preserveKrashJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-23d6-01-preserve-krash-break-target-d37.json";
import brokerFundingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-23d6-02-broker-before-unconvertible-funding-d130.json";
import coverageSearchJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-23d6-03-aujourdoui-coverage-search-d164.json";
import coverageThresholdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-23d6-04-aujourdoui-over-credit-base-d176.json";
import riskyViacoxJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-23d6-05-avoid-risky-viacox-install-d148.json";
import safeViacoxJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-23d6-06-allow-safe-viacox-install-d58.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 23D6 runner remediation decision checkpoints", () => {
  it.each([
    [
      "preserves Krash by breaking Viral 15's program-trash subroutine",
      preserveKrashJson,
    ],
    [
      "keeps the P5 Broker plan below productive P4 HQ information",
      brokerFundingJson,
    ],
    [
      "installs Aujourd'Oui to close urgent breaker coverage",
      coverageSearchJson,
    ],
    [
      "lets urgent coverage search outrank a base credit",
      coverageThresholdJson,
    ],
    [
      "avoids installing Viacox into a materially unsafe forced-run board",
      riskyViacoxJson,
    ],
    [
      "prefers the current HQ information plan on the earlier safe Viacox board",
      safeViacoxJson,
    ],
  ])("%s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("keeps immediately convertible Lucidrine funding liquid", () => {
    const checkpoint = mutateFixture(brokerFundingJson, (fixture) => {
      fixture.engine.testOnlyGameState.runner.credits = 7;
      fixture.engine.testOnlyGameState.runner.clicks = 2;
      fixture.source.kind = "synthetic_companion";
      fixture.source.findingId = "23D6-F2-LIQUID-FUNDING-CONTROL";
      fixture.expectation = {
        acceptableActions: [{ type: "start_run", targetServerId: "hq" }],
        forbiddenActions: [
          { type: "activated_card_ability", sourceDefinitionId: 366 },
        ],
        planExecution: {
          acceptablePlanKinds: ["runner.pressure_central"],
          acceptableCapabilities: ["pressure_hq_information"],
        },
      };
    });

    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  });

  it("keeps profitable Broker investment below executable HQ information", () => {
    const result = runAiDecisionCheckpoint(fixture(brokerFundingJson));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { plan, portfolio } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.pressure_central",
        target: { kind: "server", id: "hq" },
      },
    );
    const bank = portfolio.instances.find(
      (p) => p.moduleId === "runner.credit_bank",
    )!;
    expect(bank).toBeDefined();
    // The current bank head stays represented; P5 investment cannot preempt P4 information.
    expect(plan.turnPlanning!.heads).toContainEqual(
      expect.objectContaining({
        moduleId: "runner.credit_bank",
        rootPlanInstanceId: bank.instanceId,
      }),
    );
    expect(plan.priority?.effectiveClass).toBe("P4");
  });

  it("keeps Viacox legal even when the current HQ information plan wins", () => {
    const result = runAiDecisionCheckpoint(fixture(safeViacoxJson));

    expect(
      result.input.legalActions.some(
        (action) => action.actionId === "rc.c161.c161",
      ),
    ).toBe(true);
  });

  it("keeps deck-strategy coverage setup at development priority without a visible interrupt", () => {
    const checkpoint = mutateFixture(coverageThresholdJson, (fixture) => {
      for (const server of fixture.engine.testOnlyGameState.corp.servers) {
        for (const iceId of server.ice) {
          const ice = fixture.engine.testOnlyGameState.cardInstances[iceId];
          if (ice) ice.rezzed = false;
        }
      }
      fixture.source.kind = "synthetic_companion";
      fixture.source.findingId = "23D6-F3-NO-COVERAGE-NEED-CONTROL";
      fixture.expectation = {
        acceptableActions: [
          {
            actionId: "rc.c28p.c28p",
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["runner.rig_and_coverage"],
          acceptableCapabilities: ["setup_search_engine_breaker_sentry"],
          requiredAssessmentEvidence: ["deck_strategy_open_sentry_coverage"],
        },
      };
    });

    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.priority
        ?.effectiveClass,
    ).toBe("P5");
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(value) as AiDecisionCheckpointV1;
  if (value === brokerFundingJson)
    checkpoint.expectation = {
      acceptableActions: [{ type: "start_run", targetServerId: "hq" }],
      planExecution: {
        acceptablePlanKinds: ["runner.pressure_central"],
        acceptableCapabilities: ["pressure_hq_information"],
      },
    };
  return bindHistoricalRunEventCadence(checkpoint, [
    "cp-23d6-02-broker-before-unconvertible-funding-d130",
    "cp-23d6-06-allow-safe-viacox-install-d58",
  ]);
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
