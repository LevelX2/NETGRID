import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  activeRunRootPlan,
  reassessActiveInformationRunParent,
} from "../../runner/run-window/run-window-origin";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

import { bindExplicitZeroPublicStealQuotes } from "./synthetic-public-steal-quotes.test-support";

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};
function capture(index: number): Capture {
  const captured = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-28a78-d${index}-replay.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Capture;
  if (index === 85 || index === 90) {
    // Reserve admission is an ordinary-run contract. The native matchpoint
    // deadline now releases speculative buffers for the last contest.
    captured.input.playerView.opponent.agendaPoints = 2;
    bindExplicitZeroPublicStealQuotes(captured.input, [521]);
  }
  return captured;
}
function replay(value: Capture) {
  const { input, runtime } = structuredClone(value);
  expect(Object.values(value.validation).every(Boolean)).toBe(true);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  return { input, decision };
}

function remoteRun(input: AiDecisionInputWithDeckCapabilities) {
  const action = input.legalActions.find(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "r1",
  )!;
  expect(action).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return action;
}

describe("match 28a78 run costs and admission", () => {
  it("D88 quotes only the remaining ETR and keeps its bound executor", () => {
    const original = capture(88);
    const { input, decision } = replay(original);
    const root = activeRunRootPlan(
      original.runtime.residentPlanPortfolio,
      input,
    );
    const quote = reassessActiveInformationRunParent(input, root);
    expect(quote?.informationBoundaryReassessment).toMatchObject({
      knownPathCost: 2,
      fundingGap: 0,
      knownPathReachable: true,
    });

    const {
      root: parent,
      executor,
      action,
      plan,
    } = expectCurrentPlanBinding(input, decision, {
      root: "runner.contest_remote",
      executor: "runner.convert_run_window",
      target: { kind: "server", id: "r1" },
    });
    const run = input.playerView.run!;
    expect(run.attackedServerId).toBe("r1");
    expect(executor).toMatchObject({
      parentInstanceId: parent.instanceId,
      target: { kind: "window", id: `run:${run.runId}` },
    });
    expect(plan.selectedStep?.parentInstanceId).toBe(parent.instanceId);
    expect(parent.instanceId).toBe(root!.instanceId);
    if (run.position?.kind !== "ice") throw Error("Expected an ICE encounter");
    const ice = input.playerView.servers.find(
      (s) => s.id === run.attackedServerId,
    )!.ice[run.position.iceIndex]!;
    expect(ice.definitionId).toBe(459);
    const breaker = input.playerView.own.rig!.find(
      (c) => c.definitionId === 228,
    )!;
    expect(action).toMatchObject({
      type: "break_subroutine",
      source: breaker.instanceId,
      costs: [{ credits: 2 }],
      payload: {
        breakerId: breaker.instanceId,
        iceId: ice.instanceId,
        subroutineIndex: 1,
      },
    });
  });
  it.each([85, 90])(
    "D%i ordinary companion does not start an information run with a blocked reserve",
    (index) => {
      const { input, decision } = replay(capture(index));
      const basic = remoteRun(input);
      const target = evaluateRunnerRunTargets({ input }).find(
        (t) => t.actionId === basic.actionId,
      )!;
      expect(target.prerunReserveQuote).toMatchObject({
        status: "blocked",
        creditGap: 11,
      });
      expect(decision.actionId).not.toBe(basic.actionId);
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        input,
        decision,
        { root: "runner.develop_board_and_hand" },
      );
      expect(executor.instanceId).toBe(root.instanceId);
      expect(plan.selectedPlan).toMatchObject({
        moduleId: root.moduleId,
        instanceId: root.instanceId,
      });
      expect(plan.executionOrigin?.rootPlanInstanceId).toBe(root.instanceId);
      expect(
        input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === action.source,
        )?.definitionId,
      ).toBe(313);
      expect(action).toMatchObject({
        type: "play_event",
        costs: [{ clicks: 1, credits: 3 }],
      });
    },
  );
  it("quotes a satisfied ordinary reserve once its exact credit gap is funded", () => {
    const funded = capture(90);
    const basic = remoteRun(funded.input);
    const remote = () =>
      evaluateRunnerRunTargets({ input: funded.input }).find(
        (target) => target.actionId === basic.actionId,
      )!;
    expect(remote().prerunReserveQuote?.status).toBe("blocked");
    funded.input.playerView.own.credits +=
      remote().prerunReserveQuote!.creditGap;
    expect(remote().prerunReserveQuote).toMatchObject({
      riskTolerance: "standard",
      status: "satisfied",
      creditGap: 0,
    });
    expect(remote().routeQuote).toMatchObject({
      reachability: "conditional_access",
    });
    expect(remoteRun(funded.input).actionId).toBe(basic.actionId);
  });
  it("fails closed when the remaining-subroutine contract is absent", () => {
    const value = capture(88);
    const action = value.input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    delete action.encounterSubroutineIds;
    expect(() => replay(value)).toThrow("missing_action_semantics");
  });
  it("does not buy an unaffordable ETR after the first break", () => {
    const value = capture(88);
    value.input.playerView.own.credits = 1;
    value.input.legalActions = value.input.legalActions.filter(
      (a) => a.type !== "break_subroutine",
    );
    const root = activeRunRootPlan(
      value.runtime.residentPlanPortfolio,
      value.input,
    );
    expect(
      reassessActiveInformationRunParent(value.input, root)
        ?.informationBoundaryReassessment,
    ).toMatchObject({
      knownPathCost: 2,
      fundingGap: 1,
      knownPathReachable: false,
    });
  });
  it("quotes zero encounter costs when the engine reports no open subroutines", () => {
    const value = capture(88);
    const action = value.input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    action.encounterSubroutineIds = [];
    action.payload!.unbrokenSubroutineCount = 0;
    action.payload!.encounterWillEndRun = false;
    const root = activeRunRootPlan(
      value.runtime.residentPlanPortfolio,
      value.input,
    );
    expect(
      reassessActiveInformationRunParent(value.input, root)
        ?.informationBoundaryReassessment,
    ).toMatchObject({ knownPathCost: 0, fundingGap: 0 });
  });
  it("retains the parent during a payment interruption without a continuation quote", () => {
    const value = capture(88);
    value.input.legalActions = [];
    const root = activeRunRootPlan(
      value.runtime.residentPlanPortfolio,
      value.input,
    );
    expect(reassessActiveInformationRunParent(value.input, root)).toBe(root);
  });
});
