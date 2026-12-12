import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-405-prepared-path-hazard-d293.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "SP-296 retains the nonterminal investment reserve after hazard avoidance: %s",
  (funded) => {
    const { input, runtime } = structuredClone(checkpoint) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    // Explicit nonterminal companion. The captured public matchpoint deadline
    // now removes the rig investment reserve, tested separately below.
    input.playerView.opponent.agendaPoints = 0;
    if (funded) input.playerView.own.credits += 2;
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const remote = evaluateRunnerRunTargets({ input }).find(
      (r) =>
        r.targetServerId === "r1" &&
        r.runActionProjection.sourceKind === "basic_action",
    )!;
    expect(remote.routeQuote?.preRunPreparation).toBeUndefined();
    expect(remote.visibleTraceTagHazardUnavoidable).toBe(false);
    const decision = chooseAiAction(input);
    if (!funded) {
      expect(remote.prerunReserveQuote).toMatchObject({
        status: "blocked",
        creditGap: 2,
      });
      const allHands = input.playerView.own.gripOrHq.find(
        (c) => c.definitionId === 159,
      )!;
      const event = input.legalActions.find(
        (a) =>
          a.type === "play_event" &&
          a.source === allHands.instanceId &&
          a.payload?.serverId === "hq",
      )!;
      expect(event).toMatchObject({
        costs: [{ clicks: 1, credits: 3 }],
        payload: {
          cardId: allHands.instanceId,
          noNoisyBreakers: true,
          runnerEventRun: true,
        },
        expiresAtStateVersion: input.playerView.stateVersion,
      });
      const eventRunId = event.actionId;
      const targets = evaluateRunnerRunTargets({ input });
      const eventRun = targets.find((target) => target.actionId === eventRunId);
      expect(eventRun).toMatchObject({
        creditsAfterRun: 0,
        routeQuote: { reachability: "guaranteed_access" },
      });
      expect(
        decision.decisionDebug?.actionAlternatives?.find(
          (candidate) => candidate.actionId === eventRunId,
        )?.whyNot,
      ).toContain("run_route_excluded:post_run_credit_floor");
      expectBasicRun(input, decision, "hq");
      const central = targets.find(
        (target) => target.actionId === decision.actionId,
      )!;
      expect(central.routeQuote).toMatchObject({
        reachability: "guaranteed_access",
        fundingGap: 0,
        unknownIceCount: 0,
      });
      expect(central.visibleIceHazardPenalty).toBe(0);
      expect(central.creditsAfterRun).toBe(5);
      return;
    }
    expect(remote.prerunReserveQuote?.status).toBe("satisfied");
    expectBasicRun(input, decision, "r1");
    expect(decision.actionId).toBe(remote.actionId);
  },
);

it("retains the native last-chance contest without an obsolete rig investment top-up", () => {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const remote = evaluateRunnerRunTargets({ input }).find(
    (target) =>
      target.targetServerId === "r1" &&
      target.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(remote.visibleTraceTagHazardUnavoidable).toBe(false);
  expect(remote.prerunReserveQuote).toMatchObject({
    riskTolerance: "terminal_remote_last_chance",
    status: "satisfied",
    requiredCredits: 0,
    unknownIceCount: 2,
  });
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(remote.actionId);
  expectBasicRun(input, decision, "r1");
});

function expectBasicRun(
  input: AiDecisionInputWithDeckCapabilities,
  decision: ReturnType<typeof chooseAiAction>,
  serverId: "hq" | "r1",
) {
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root:
        serverId === "hq" ? "runner.pressure_central" : "runner.contest_remote",
      target: { kind: "server", id: serverId },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(plan.selectedPlan).toMatchObject({
    instanceId: root.instanceId,
    moduleId: root.moduleId,
  });
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId },
  });
}
