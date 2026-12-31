import { expect, it, vi } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";
import type { Side } from "@netgrid/shared";
import type { AiDecisionChronicle } from "../input-dto";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";

const trace = vi.hoisted(() => ({
  runs: [] as Array<
    Array<{
      chronicle: AiDecisionChronicle | undefined;
      side: Side;
      events: number;
    }>
  >,
}));
vi.mock("../runtime/ai-decision-input", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../runtime/ai-decision-input")>();
  return {
    ...original,
    createSimulationInputBuilder: (
      ...args: Parameters<typeof original.createSimulationInputBuilder>
    ) => {
      const build = original.createSimulationInputBuilder(...args);
      const calls: (typeof trace.runs)[number] = [];
      trace.runs.push(calls);
      return (...inputArgs: Parameters<typeof build>) => {
        const result = build(...inputArgs);
        calls.push({
          chronicle: inputArgs[2].chronicle,
          side: inputArgs[1],
          events: result.playerView.publicEvents.length,
        });
        return result;
      };
    },
  };
});
import { simulateAiGame } from "../simulation";
import { assertAiInputIsSideSafe } from "./side-safe-input";

it("uses one side-aware chronicle for the real simulation loop, never for a later same-ID run or after abort", () => {
  trace.runs.length = 0;
  const config = {
    matchId: "chronicle-simulation-witness",
    seed: "chronicle-bounded-opening",
    maxActions: 6,
    replayPolicy: "always" as const,
    runnerDifficulty: "normal" as const,
    corpDifficulty: "normal" as const,
  };
  const abort = new Error("chronicle capture abort");
  expect(() =>
    simulateAiGame({
      ...config,
      diagnosticAppliedActionCapture: () => {
        throw abort;
      },
    }),
  ).toThrow(abort);
  function run() {
    const captures: AiSimulationAppliedActionCapture[] = [];
    const summary = simulateAiGame({
      ...config,
      diagnosticAppliedActionCapture: (snapshot) => captures.push(snapshot),
    });
    expect(summary.errors).toEqual([]);
    expect(summary.replayOk).toBe(true);
    expect(captures).toHaveLength(config.maxActions);
    expect(new Set(captures.map((c) => c.side))).toEqual(
      new Set(["runner", "corp"]),
    );
    for (const capture of captures) {
      expect(assertAiInputIsSideSafe(capture.input)).toBe(true);
      expect(capture.input.playerView.publicEvents).toHaveLength(
        capture.stateBefore.eventLog.length,
      );
      expect(capture.input.eventTail).toEqual(
        capture.input.playerView.publicEvents.slice(-80),
      );
      expect(capture.decision.fallbackUsed).toBe(false);
      const replay = replayEvents(
        capture.stateBefore,
        capture.stateAfter.eventLog.slice(capture.stateBefore.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(capture.stateAfter));
    }
    return { summary, captures };
  }
  const first = run();
  const second = run();
  expect(second.summary.finalStateHash).toBe(first.summary.finalStateHash);
  expect(second.summary.actionSequence).toEqual(first.summary.actionSequence);
  expect(second.captures).toEqual(first.captures);
  expect(trace.runs).toHaveLength(3);
  expect(trace.runs.map((r) => r.length)).toEqual([
    1,
    config.maxActions,
    config.maxActions,
  ]);
  const chronicles = trace.runs.map((r) => r[0]!.chronicle);
  expect(chronicles.every((c) => c !== undefined)).toBe(true);
  expect(new Set(chronicles).size).toBe(3);
  for (const calls of trace.runs)
    expect(calls.every((c) => c.chronicle === calls[0]!.chronicle)).toBe(true);
});
