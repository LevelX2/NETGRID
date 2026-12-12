import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import successJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-2f116732-d112.json";
import endgameJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-2f116732-d240.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../../runner-run-target-evaluation";
import { runnerCurrentRunHasSafeCompletionReward } from "../../runtime/runner-known-access-payoff-context";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
function replay(json: unknown) {
  const capture = structuredClone(json) as Capture;
  const snapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
  if (!snapshotId) throw new Error("Missing captured own deck snapshot");
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(capture.input, snapshotId, capture.runtime);
  return {
    input: capture.input,
    decision: chooseAiAction(capture.input as AiDecisionInput),
  };
}

describe("match 2f116732 Runner decisions", () => {
  it("D112 converts the visible successful-run reward after the last ICE", () => {
    const { input, decision } = replay(successJson);
    expectCurrentPlanBinding(input, decision, {
      root: "runner.convert_run_window",
      executor: "runner.convert_run_window",
    });
    const continuation = currentOffer(input, "continue_run");
    expect(continuation.costs).toEqual([]);
    expect(decision).toMatchObject({
      actionId: continuation.actionId,
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.convert_run_window",
        planFirstDecision: {
          route: {
            semanticActionType: "run.continue",
            stateVersion: input.playerView.stateVersion,
          },
        },
      },
    });
  });
  it("D112 preserves the no-payoff exit without a success reward", () => {
    const capture = structuredClone<unknown>(successJson) as Capture;
    const rig = capture.input.playerView.own.rig;
    if (!rig) throw new Error("Missing captured Runner rig");
    capture.input.playerView.own.rig = rig.filter((c) => c.type !== "resource");
    const { decision } = replay(capture);
    expect(decision.actionId).toBe(currentOffer(capture.input, "jack_out").actionId);
    expect(decision.decisionDebug?.planKind).toBe("runner.convert_run_window");
  });
  it("D112 never turns an unknown root or an unfinished ICE path into a safe reward", () => {
    const capture = structuredClone<unknown>(successJson) as Capture;
    const server = capture.input.playerView.servers.find((s) => s.id === "r1")!;
    server.root = [
      {
        instanceId: "hidden_control",
        known: false,
        rezzed: false,
        advancementCounters: 0,
      },
    ];
    expect(
      runnerCurrentRunHasSafeCompletionReward(capture.input as AiDecisionInput),
    ).toBe(false);
    const unfinished = structuredClone<unknown>(successJson) as Capture;
    unfinished.input.playerView.run!.position = {
      kind: "ice",
      serverId: "r1",
      iceIndex: 0,
    };
    expect(
      runnerCurrentRunHasSafeCompletionReward(
        unfinished.input as AiDecisionInput,
      ),
    ).toBe(false);
  });
  it("D240 uses the reachable matchpoint HQ route with its actual safety floor", () => {
    const { input, decision } = replay(endgameJson);
    expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      executor: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
    });
    const targets = evaluateRunnerRunTargets({
      input: input as AiDecisionInput,
    });
    expect(targets.find((t) => t.targetServerId === "hq")).toMatchObject({
      pathCost: 5,
      creditsAfterRun: 6,
      fundingNeed: { reason: "none", protectedLiquidReserve: 3 },
      recommendation: "run_now",
    });
    const rdRun = currentOffer(input, "start_run", "rd");
    expect(
      targets.find((t) => t.targetServerId === "rd" && t.actionId === rdRun.actionId)
        ?.prerunReserveQuote?.status,
    ).toBe("blocked");
    expect(decision).toMatchObject({
      actionId: currentOffer(input, "start_run", "hq").actionId,
      fallbackUsed: false,
      decisionDebug: {
        planKind: "runner.pressure_central",
        planFirstDecision: {
          route: {
            semanticActionType: "run.start",
            stateVersion: input.playerView.stateVersion,
          },
        },
      },
    });
  });
  it("D112 does not pay for the completion reward or ignore a known damage access", () => {
    const paid = structuredClone<unknown>(successJson) as Capture;
    currentOffer(paid.input, "continue_run").costs = [
      { credits: 1 },
    ];
    expect(
      runnerCurrentRunHasSafeCompletionReward(paid.input as AiDecisionInput),
    ).toBe(false);
    const danger = structuredClone<unknown>(successJson) as Capture;
    danger.input.playerView.servers.find((s) => s.id === "r1")!.root = [
      {
        ...danger.input.playerView.opponent.scoreArea[0]!,
        instanceId: "visible_damage_control",
      },
    ];
    expect(
      runnerCurrentRunHasSafeCompletionReward(danger.input as AiDecisionInput),
    ).toBe(false);
  });
  it("D240 still funds a real post-run safety gap and protects a current remote threat", () => {
    const underfunded = structuredClone<unknown>(endgameJson) as Capture;
    underfunded.input.playerView.own.credits = 6;
    const hq = evaluateRunnerRunTargets({
      input: underfunded.input as AiDecisionInput,
    }).find((t) => t.targetServerId === "hq");
    expect(hq).toMatchObject({
      recommendation: "gain_credits_first",
      fundingNeed: {
        reason: "post_run_floor_gap",
        protectedLiquidReserve: 3,
        postRunFloorGap: 2,
      },
    });
    const threatened = structuredClone<unknown>(endgameJson) as Capture;
    const agenda = threatened.input.playerView.opponent.scoreArea[0]!;
    if (agenda.advancementRequirement === undefined)
      throw new Error("Missing declared threat advancement requirement");
    threatened.input.playerView.servers.find((s) => s.id === "r1")!.root = [
      {
        ...agenda,
        instanceId: "visible_threat_control",
        advancementCounters: agenda.advancementRequirement,
        effectiveStealCostQuote: {
          agendaInstanceId: "visible_threat_control",
          serverId: "r1",
          stateVersion: threatened.input.playerView.stateVersion,
          creditCost: 0,
          complete: true,
        },
      },
    ];
    const reserved = evaluateRunnerRunTargets({
      input: threatened.input as AiDecisionInput,
    }).find((t) => t.targetServerId === "hq");
    // A completely known paid path retains its own safety floor. The current
    // remote pressure reserve remains a separate Economy obligation.
    expect(reserved?.fundingNeed.protectedLiquidReserve).toBe(3);
    expect(
      buildRunnerEconomyPosture({ input: threatened.input })
        .creditReservePolicy,
    ).toMatchObject({
      remoteScoreThreat: "urgent",
      remotePressureReserveActive: true,
    });
    expect(
      buildRunnerEconomyPosture({ input: threatened.input }).creditReservePolicy
        .remotePressureReserve,
    ).toBeGreaterThan(3);
    // The affordable terminal Remote is executed directly. Its priority is
    // not encoded by inflating an unrelated HQ route's scalar reserve.
    const decision = replay(threatened).decision;
    expect(
      threatened.input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      ),
    ).toMatchObject({ type: "start_run", payload: { serverId: "r1" } });
    expect(
      evaluateRunnerRunTargets({
        input: threatened.input as AiDecisionInput,
      }).find((t) => t.targetServerId === "r1"),
    ).toMatchObject({
      pathCost: 7,
      routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
    });
  });
});
