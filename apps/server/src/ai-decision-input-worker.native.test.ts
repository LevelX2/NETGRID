import * as ai from "@netgrid/ai";
import { assertAiInputIsSideSafe } from "@netgrid/ai/product-simulation";
import { hashState } from "@netgrid/engine";
import { describe, expect, it, vi } from "vitest";
import { AiDecisionWorkerPool } from "./ai-decision-worker-pool";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

const STEPS = 12;

class RecordingPool extends AiDecisionWorkerPool {
  readonly built: {
    job: ai.AiDecisionInputJob;
    input: ai.AiDecisionInputWithDeckCapabilities;
  }[] = [];
  readonly planned: Parameters<AiDecisionWorkerPool["choose"]>[0][] = [];

  override async buildInput(job: ai.AiDecisionInputJob) {
    const copy = structuredClone(job);
    const input = await super.buildInput(job);
    this.built.push({ job: copy, input: structuredClone(input) });
    return input;
  }

  override choose(...args: Parameters<AiDecisionWorkerPool["choose"]>) {
    this.planned.push(structuredClone(args[0]));
    return super.choose(...args);
  }
}

async function play(workers?: AiDecisionWorkerPool) {
  const service = new MultiplayerService(new InMemoryMatchStorage(), {
    tokenSalt: "ai-input-worker",
    now: () => "2026-12-22T12:00:00.000Z",
    ...(workers ? { aiDecisionWorkers: workers } : {}),
  });
  try {
    const match = await service.createMatch({
      hostSide: "runner",
      mode: "ai_vs_ai",
      aiPacingMode: "manual",
      aiTraceMode: "detailed",
      seed: "ai-input-worker",
    });
    const steps = [];
    for (let step = 0; step < STEPS; step += 1) {
      const result = await service.advanceAi({
        matchId: match.matchId,
        side: "runner",
        sessionToken: match.hostSessionToken,
        mode: "single_step",
      });
      if (!result.ok) throw new Error(result.error.code);
      const record = (await service.loadForTest(match.matchId))!;
      const state = record.gameState!;
      steps.push({
        // Match identities are random, the game itself is bound to the seed.
        game: { ...state, matchId: "", eventLog: [] },
        actions: state.eventLog.map((event) => [
          event.publicPayload.actor,
          event.publicPayload.actionType,
        ]),
        trace: record.aiDecisionTraces!.at(-1)!.selectedActionType,
      });
      expect(record.eventLog.at(-1)?.stateHashAfter).toBe(hashState(state));
    }
    return steps;
  } finally {
    service.closeStorage();
  }
}

describe("AI input in the decision worker", () => {
  it("plays the same game as the in-process build and keeps the state out of the planner job", async () => {
    const direct = await play();
    const buildOnMainThread = vi.spyOn(ai, "buildAiDecisionInput");
    const workers = new RecordingPool(1);
    try {
      expect(await play(workers)).toEqual(direct);
      expect(buildOnMainThread).not.toHaveBeenCalled();
    } finally {
      buildOnMainThread.mockRestore();
      workers.close();
    }

    expect(workers.built).toHaveLength(STEPS);
    expect(workers.planned).toHaveLength(STEPS);
    // Later decisions depend on memory that the previous ones left behind.
    expect(workers.built.some(({ job }) => job.strategicIntent)).toBe(true);
    for (const { job, input } of workers.built) {
      expect(job.state).toHaveProperty("cardInstances");
      expect(input).toEqual(structuredClone(ai.runAiDecisionInputJob(job)));
      ai.releaseAiMatchRuntime(job.state.matchId);
    }
    for (const input of workers.planned) {
      expect(assertAiInputIsSideSafe(input)).toBe(true);
      expect(JSON.stringify(input)).not.toContain('"cardInstances"');
    }
  }, 120_000);

  it("reports a failed build and serves the next job", async () => {
    const source = new RecordingPool(1);
    try {
      await play(source);
      const { job, input } = source.built[0]!;
      const workers = new AiDecisionWorkerPool(1);
      try {
        await expect(
          workers.buildInput({
            ...job,
            options: {
              ...job.options,
              ownDeckSnapshot: { ...job.options.ownDeckSnapshot, cards: [] },
            },
          }),
        ).rejects.toMatchObject({ code: "ai_deck_snapshot_empty" });
        expect(await workers.buildInput(job)).toEqual(input);
      } finally {
        workers.close();
      }
    } finally {
      source.close();
    }
  }, 120_000);
});
