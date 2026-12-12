import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { LegalAction } from "@netgrid/shared";
import { applyAction, hashGameState } from "@netgrid/engine";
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
  it("breaks Viral 15's program-trash subroutine with Krash", () => {
    const cp = fixture(preserveKrashJson);
    const result = runAiDecisionCheckpoint(cp);
    expect(result.ok, result.message).toBe(true);
    const before = cp.engine.testOnlyGameState;
    const { root, executor, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.convert_run_window",
        target: { kind: "window", id: "run:" + before.run!.runId },
      },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    const ice = result.input.playerView.run!.encounteredIce!;
    const index = ice.effectiveRunQuote!.subroutines.findIndex(
      (s) => s.type === "set_run_pass_rezzed_ice_program_trash",
    );
    expect(index).toBeGreaterThanOrEqual(0);
    expect(action).toMatchObject({
      costs: [{ credits: 2 }],
      payload: {
        iceId: ice.instanceId,
        breakerId: action.source,
        subroutineIndex: index,
        targetIceDefinitionId: 488,
      },
    });
    const after = play(cp, action);
    expect(after.runner.credits).toBe(before.runner.credits - 2);
    expect(after.run!.brokenSubroutineIndexes).toEqual([index]);
    expect(after.runner.rig.programs).toContain(action.source);
  });

  it.each([
    ["D164", coverageSearchJson, "P4"],
    ["D176", coverageThresholdJson, "P5"],
  ] as const)(
    "installs Aujourd'Oui for sentry coverage at %s",
    (_label, json, priority) => {
      expectCoverage(fixture(json), priority);
    },
  );

  it.each([
    ["unsafe", riskyViacoxJson],
    ["safe", safeViacoxJson],
  ] as const)(
    "keeps Viacox legal but unselected on the %s board",
    (_label, json) => {
      const cp = fixture(json);
      const result = runAiDecisionCheckpoint(cp);
      expect(result.ok, result.message).toBe(true);
      const viacox = result.input.playerView.own.gripOrHq.filter(
        (c) => c.definitionId === 189,
      );
      expect(viacox).toHaveLength(1);
      const id = viacox[0]!.instanceId;
      const install = result.input.legalActions.find(
        (a) => a.type === "install_card" && a.source === id,
      )!;
      expect(install).toMatchObject({
        costs: [{ clicks: 1, credits: 3 }],
        payload: { cardId: id },
      });
      expect(result.selectedAction!.actionId).not.toBe(install.actionId);
      const after = play(cp, install);
      expect(after.runner.credits).toBe(
        cp.engine.testOnlyGameState.runner.credits - 3,
      );
      expect(after.runner.rig.resources).toContain(id);
    },
  );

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
    const cp = fixture(brokerFundingJson);
    const result = runAiDecisionCheckpoint(cp);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { plan, portfolio, action } = expectCurrentPlanBinding(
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
    });
    expect(play(cp, action).run?.attackedServerId).toBe("hq");
    const broker = result.input.playerView.own.rig!.find(
      (c) => c.definitionId === 366,
    )!;
    const load = result.input.legalActions.find(
      (a) =>
        a.type === "activated_card_ability" &&
        a.source === broker.instanceId &&
        a.payload?.hostedCreditAddAmount === 3,
    )!;
    expect(load.costs).toEqual([{ clicks: 1 }]);
    const saved = play(cp, load);
    expect(saved.cardInstances[broker.instanceId]!.counters?.bit).toBe(3);
    expect(saved.runner.credits).toBe(
      cp.engine.testOnlyGameState.runner.credits,
    );
    const bank = portfolio.instances.find(
      (p) =>
        p.moduleId === "runner.credit_bank" &&
        p.target?.kind === "bank" &&
        p.target.id === broker.instanceId,
    )!;
    expect(bank.moduleState).toMatchObject({
      phase: "build",
      signal: { actionIds: expect.arrayContaining([load.actionId]) },
    });
    expect(plan.turnPlanning!.heads).toContainEqual(
      expect.objectContaining({
        moduleId: "runner.credit_bank",
        rootPlanInstanceId: bank.instanceId,
        executorPlanInstanceId: bank.instanceId,
        actionId: load.actionId,
        selectedInLine: false,
      }),
    );
    expect(plan.priority?.effectiveClass).toBe("P4");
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
            type: "install_card",
            sourceDefinitionId: 363,
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["runner.rig_and_coverage"],
          acceptableCapabilities: ["setup_search_engine_breaker_sentry"],
          requiredAssessmentEvidence: ["deck_strategy_open_sentry_coverage"],
        },
      };
    });

    expectCoverage(checkpoint, "P5");
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(value) as AiDecisionCheckpointV1;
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

function expectCoverage(cp: AiDecisionCheckpointV1, priority: string) {
  const result = runAiDecisionCheckpoint(cp);
  expect(result.ok, result.message).toBe(true);
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    {
      root: "runner.rig_and_coverage",
      target: { kind: "capability", id: "breaker_sentry" },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(plan.priority?.effectiveClass).toBe(priority);
  expect(action).toMatchObject({
    costs: [{ clicks: 1, credits: 0 }],
    payload: { cardId: action.source },
  });
  const before = cp.engine.testOnlyGameState;
  expect(before.runner.grip).toContain(action.source);
  const after = play(cp, action);
  expect(after.runner.grip).not.toContain(action.source);
  expect(after.cardInstances[action.source!]!.zone).toMatchObject({
    side: "runner",
    zone: "rig",
  });
  expect(after.runner.credits).toBe(before.runner.credits);
  expect(after.runner.clicks).toBe(before.runner.clicks - 1);
}
function play(cp: AiDecisionCheckpointV1, action: LegalAction) {
  const before = cp.engine.testOnlyGameState;
  const state = structuredClone(before);
  state.eventLog = structuredClone(cp.engine.eventPrefix);
  expect(action.expiresAtStateVersion).toBe(before.stateVersion);
  const applied = applyAction(state, {
    matchId: before.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  if (!applied.ok) throw new Error(applied.error.message);
  return applied.state;
}
