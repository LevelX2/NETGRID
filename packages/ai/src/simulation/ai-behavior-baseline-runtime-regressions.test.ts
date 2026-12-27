import { describe, expect, it } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import {
  listMatchProgressionBenchmarkDeckSlots,
  simulateAiGame,
} from "../simulation";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import { resolveBenchmarkDeckSlot } from "./benchmark-deck-slot-resolver";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";
import { runnerStrategicExchangeKinds } from "../runtime/runner-strategic-exchange";

describe("AI behavior baseline runtime regressions", () => {
  // These two checkpoints use the same deck pair, seed and controllers.
  // Keep the 50-action replay as well as the complete 240-action run.
  let shared: ReturnType<typeof captureSeed> | undefined;
  function fastAdvance() {
    return (shared ??= captureSeed(
      "strategy_panel_fast_advance_chrome_rush",
      "ai-behavior-baseline-v1-01",
      [0, 49, 50, 239],
    ));
  }

  it("keeps a card development route bound to the exact visible card action", () => {
    const { summary, at } = fastAdvance();
    const prefix = at(50).state;
    const replay = replayEvents(at(0).state, prefix.eventLog);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(prefix));
    expect(replay.actualFinalStateHash).toBe(
      summary.actionSequence[49]!.stateHashAfter,
    );
    expect(
      summary.errors,
      JSON.stringify(captureDiagnostic(at(49)), undefined, 2),
    ).toEqual([]);
  }, 90_000);

  it("does not spend usable recurring-economy hold capacity on EndTurn", () => {
    const result = runCapturedSeed(
      "strategy_panel_fast_advance_chrome_rush",
      "ai-behavior-baseline-v1-05",
      10,
    );

    expect(
      result.summary.errors,
      JSON.stringify(captureDiagnostic(result.capture), undefined, 2),
    ).toEqual([]);
  });

  it("reaches the final deterministic fast-advance checkpoint without runtime errors", () => {
    const result = runCapturedSeed(
      "strategy_panel_fast_advance_chrome_rush",
      "ai-behavior-baseline-v1-04",
      191,
    );

    expect(
      result.summary.errors,
      JSON.stringify(captureDiagnostic(result.capture), undefined, 2),
    ).toEqual([]);
  }, 60_000);

  it("preserves the owner of an unforced Runner choice window", () => {
    const result = runCapturedSeed(
      "strategy_panel_fast_advance_chrome_rush",
      "ai-behavior-baseline-v1-08",
      106,
    );

    expect(
      result.summary.errors,
      JSON.stringify(captureDiagnostic(result.capture), undefined, 2),
    ).toEqual([]);
  });

  it("keeps strategic-exchange funding out of generic liquidity routes", () => {
    const { summary, at } = fastAdvance();
    expect(summary.replayOk).toBe(true);
    expect(
      summary.errors,
      JSON.stringify(captureDiagnostic(at(239)), undefined, 2),
    ).toEqual([]);
  }, 90_000);

  it("leaves parent-bound strategic-exchange funding exclusively with its parent route", () => {
    const result = runCapturedSeed(
      "strategy_panel_hybrid_score_punish_cheap_bag",
      "ai-behavior-baseline-v1-01",
      46,
    );

    expect(
      result.summary.errors,
      JSON.stringify(captureDiagnostic(result.capture), undefined, 2),
    ).toEqual([]);
  });

  it("keeps the hybrid trace-to-payoff sequence legal through completion or the bounded horizon", () => {
    const slot = listMatchProgressionBenchmarkDeckSlots().find(
      (candidate) =>
        candidate.slotId === "strategy_panel_hybrid_score_punish_cheap_bag",
    )!;
    const resolved = resolveBenchmarkDeckSlot(slot);
    if (!resolved.ok) throw new Error(resolved.reason);
    const summary = simulateAiGame({
      replayPolicy: "always",
      ...resolved.config,
      seed: "ai-behavior-baseline-v1-08",
      maxActions: 112,
      runnerControllerMode: "current_candidate",
      corpControllerMode: "current_candidate",
    });
    expect(summary.errors).toEqual([]);
    // Current route validation can keep this seed in preparation rather than
    // admitting the historically chosen execution by action 111. Guaranteed
    // execution and its trace/payment windows are covered by the forced-trace
    // and Closed Accounts real-Engine regressions.
    expect(summary).toMatchObject({
      replayOk: true,
    });
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(
      summary.actionSequence.some(
        (entry) =>
          entry.planKind === "corp.execute_punish_sequence" ||
          (entry.planKind === "corp.punish_campaign" &&
            entry.debugFacts?.includes(
              "plan_execution:capability:punish_prepare",
            ) === true),
      ),
    ).toBe(true);
    expect(summary.actionSequence.every((entry) => !entry.fallbackUsed)).toBe(
      true,
    );
  }, 90_000);
});

function runCapturedSeed(slotId: string, seed: string, actionIndex: number) {
  const { summary, at } = captureSeed(slotId, seed, [actionIndex]);
  return { summary, capture: at(actionIndex) };
}

function captureSeed(slotId: string, seed: string, actionIndices: number[]) {
  const slot = listMatchProgressionBenchmarkDeckSlots().find(
    (candidate) => candidate.slotId === slotId,
  );
  if (!slot) throw new Error(`Missing benchmark slot ${slotId}.`);
  const resolved = resolveBenchmarkDeckSlot(slot);
  if (!resolved.ok) throw new Error(resolved.reason);
  const captures = new Map<number, AiSimulationDecisionCheckpointCapture>();
  const summary = simulateAiGame({
    replayPolicy: "always",
    seed,
    maxActions: Math.max(...actionIndices) + 1,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    ...resolved.config,
    testOnlyDecisionCheckpointCapture: {
      actionIndices,
      capture: (snapshot) => {
        captures.set(snapshot.actionIndex, snapshot);
      },
    },
  });
  function at(actionIndex: number) {
    const capture = captures.get(actionIndex);
    if (!capture)
      throw new Error(
        `Missing ${slotId}/${seed} checkpoint at action ${actionIndex}.`,
      );
    return capture;
  }
  return { summary, at };
}

function captureDiagnostic(capture: AiSimulationDecisionCheckpointCapture) {
  return {
    side: capture.side,
    stateVersion: capture.state.stateVersion,
    timingPoint: capture.state.timingPoint,
    clicks: capture.input.playerView.own.clicks,
    credits: capture.input.playerView.own.credits,
    pendingChoice: capture.input.playerView.pendingChoice,
    ownGrip: capture.input.playerView.own.gripOrHq.map((card) => ({
      instanceId: card.instanceId,
      definitionId: card.definitionId,
      type: card.type,
    })),
    legalActions: capture.input.legalActions.map((action) => ({
      actionId: action.actionId,
      type: action.type,
      source: action.source,
      payload: action.payload,
    })),
    candidates: buildActionSemanticCandidates({
      ...capture.input,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(capture.input.playerView),
    }).map((candidate) => ({
      actionId: candidate.actionId,
      actionType: candidate.actionType,
      semanticActionType: candidate.semanticActionType,
      sourceCardInstanceId: candidate.sourceCardInstanceId,
      sourceDefinitionId: candidate.sourceDefinitionId,
      strategicExchangeKinds: runnerStrategicExchangeKinds(candidate),
      planOwnerBinding: candidate.planOwnerBinding,
      economyProjection: candidate.economyProjection,
    })),
  };
}
