import * as ai from "@netgrid/ai";
import { assertAiInputIsSideSafe } from "../../../packages/ai/src/simulation/side-safe-input";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteMatchStorage } from "./storage-sqlite";
import { hashState } from "@netgrid/engine";
import { describe, expect, it, vi } from "vitest";
import { hiddenStateVariants } from "../../../packages/ai/src/test-fixtures/hidden-state-variants.test-support";
import { AiDecisionWorkerPool } from "./ai-decision-worker-pool";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

const STEPS = 12;
const SEED = "ai-input-worker-sentinel-seed";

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

async function play(workers?: AiDecisionWorkerPool, maestro = false, trial = false) {
  const directory = maestro
    ? mkdtempSync(join(tmpdir(), "meister-private-trace-"))
    : undefined;
  const storage = directory
    ? new SqliteMatchStorage({
        dbPath: join(directory, "match.db"),
        backupDir: directory,
      })
    : new InMemoryMatchStorage();
  const service = new MultiplayerService(storage, {
    tokenSalt: "ai-input-worker",
    now: () => "2026-12-22T12:00:00.000Z",
    ...(workers ? { aiDecisionWorkers: workers } : {}),
  });
  try {
    const match = await service.createMatch({
      hostSide: "runner",
      mode: "ai_vs_ai",
      aiPacingMode: "manual",
      ...(maestro ? { corpAiVariant: "maestro" as const } : {}),
      ...(trial ? { corpDifficulty: "hard" as const } : {}),
      aiTraceMode: "detailed",
      seed: SEED,
    });
    const steps = [];
    let privateReceipts = 0;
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
      const trace = record.aiDecisionTraces!.at(-1)!;
      const event = state.eventLog.at(-1)!;
      expect(trace.eventId).toBe(event.eventId);
      expect(event.privatePayload?.[trace.side]?.action).toMatchObject({
        actionId: trace.selectedActionId,
        side: trace.side,
        clientKnownStateVersion: event.stateVersionBefore,
      });
      if (maestro && trace.traceJson.privateMaestroReceipt) {
        const receipt = trace.traceJson.privateMaestroReceipt;
        if (trial) expect(receipt).toMatchObject({ trial: "D" });
        else expect(receipt).not.toHaveProperty("trial");
        expect(receipt).toMatchObject({
          matchId: match.matchId,
          stateVersion: event.stateVersionBefore,
          appliedActionId: trace.selectedActionId,
        });
        expect(JSON.stringify(event.publicPayload)).not.toContain(
          "privateMaestroReceipt",
        );
        expect(JSON.stringify(event.privatePayload)).not.toContain(
          "privateMaestroReceipt",
        );
        const bundle = await service.storageMaintenanceMatchAnalysis(
          match.matchId,
          {
            includeDecisionTraces: true,
          },
        );
        expect(
          bundle?.traces?.find(
            (item) => item.decisionIndex === trace.decisionIndex,
          )?.detail.privateMaestroReceipt,
        ).toEqual(receipt);
        privateReceipts++;
      }
      steps.push({
        // Match identities are random, the game itself is bound to the seed.
        game: { ...state, matchId: "", eventLog: [] },
        actions: state.eventLog.map((event) => [
          event.publicPayload.actor,
          event.publicPayload.actionType,
        ]),
        trace: trace.selectedActionType,
      });
      expect(record.eventLog.at(-1)?.stateHashAfter).toBe(hashState(state));
    }
    if (maestro) expect(privateReceipts).toBeGreaterThan(0);
    return steps;
  } finally {
    service.closeStorage();
    if (directory) rmSync(directory, { recursive: true, force: true });
  }
}

describe("AI input in the decision worker", () => {
  it("applies the local hard Maestro trial in both decision paths", async () => {
    vi.stubEnv("NETGRID_DEPLOYMENT_PROFILE", "local");
    vi.stubEnv("NETGRID_MAESTRO_TRIAL", "D");
    const workers = new RecordingPool(1);
    try {
      const direct = await play(undefined, true, true);
      expect(await play(workers, true, true)).toEqual(direct);
    } finally {
      workers.close();
      vi.unstubAllEnvs();
    }
  }, 120_000);

  it("uses Maestro for the Corporation alone and makes identical moves on the worker", async () => {
    const direct = await play(undefined, true);
    const workers = new RecordingPool(1);
    const choose = vi.spyOn(workers, "choose");
    try {
      expect(await play(workers, true)).toEqual(direct);
      let windows = 0;
      for (const [input, , quotes] of choose.mock.calls) {
        expect(input.profileId).toBe(
          input.side === "corp"
            ? "corp-maestro-v0.1-normal"
            : "runner-ai-v0.9-normal",
        );
        expect(Boolean(quotes.quoteMaestro)).toBe(ai.isMaestroWindow(input));
        if (quotes.quoteMaestro) windows++;
      }
      expect(windows).toBeGreaterThan(1);
    } finally {
      choose.mockRestore();
      workers.close();
    }
  }, 120_000);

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
    for (const [index, input] of workers.planned.entries()) {
      const { job, input: builtInput } = workers.built[index]!;
      expect(input.matchId).toBe(job.state.matchId);
      expect(input.playerView).toEqual(builtInput.playerView);
      expect(input.legalActions).toEqual(builtInput.legalActions);
      expect(assertAiInputIsSideSafe(input)).toBe(true);
      const serialized = JSON.stringify(input);
      expect(serialized).not.toContain('"cardInstances"');
      expect(serialized).not.toContain('"stateHashAfter"');
      expect(serialized).not.toContain(SEED);
    }
  }, 120_000);

  it("builds the same worker input for positions the acting side cannot tell apart", async () => {
    const source = new RecordingPool(1);
    const workers = new AiDecisionWorkerPool(1);
    const sides = new Set<string>();
    try {
      await play(source);
      for (const { job, input } of source.built)
        for (const variant of hiddenStateVariants(job.state, job.side)) {
          const seen = await workers.buildInput({
            ...job,
            state: variant.state,
          });
          const context = `${job.options.decisionId}, ${variant.name}`;
          if (variant.changesSeed)
            expect(seen.variationKey, context).not.toBe(input.variationKey);
          expect(
            { ...seen, variationKey: input.variationKey },
            context,
          ).toEqual(input);
          sides.add(job.side);
        }
    } finally {
      workers.close();
      source.close();
    }
    expect(sides).toEqual(new Set(["runner", "corp"]));
  }, 180_000);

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
