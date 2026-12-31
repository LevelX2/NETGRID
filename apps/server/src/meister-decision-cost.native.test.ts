import {
  createAiDecisionInputJob,
  createMaestroQuote,
  exportAiRuntimeCheckpoint,
  releaseAiMatchRuntime,
  restoreAiRuntimeCheckpoint,
  type MaestroQuote,
} from "@netgrid/ai";
import { applyAction, hashState, playerRuleQueries } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { appendFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import * as engineActions from "../../../packages/engine/src/game/apply-action";
import { verifyReplay } from "../../../packages/ai/src/simulation/corp-fort.test-support";
import {
  corp,
  runner,
  positions,
  fixture,
  finalChoice,
} from "../../../packages/ai/src/simulation/meister-money-clicks.test-support";
import { meisterOpening } from "../../../packages/ai/src/simulation/meister-opening.test-support";
import { assertAiInputIsSideSafe } from "../../../packages/ai/src/simulation/side-safe-input";
import { AiDecisionWorkerPool } from "./ai-decision-worker-pool";
import type { LiveAiQuotes } from "./ai-decision-worker";

// Observe only the server half of a worker exchange. Each callback is
// synchronous. No trace, clock or additional field reaches the planner.
type Sample = { kind: string; path: string | undefined; steps: number };
function observe(quotes: LiveAiQuotes, samples: Sample[]): LiveAiQuotes {
  const handles = new Map<number, string>();
  function count<T>(kind: string, path: string | undefined, run: () => T): T {
    const calls = vi.mocked(engineActions.applyAction).mock.calls;
    const before = calls.length;
    const value = run();
    samples.push({ kind, path, steps: calls.length - before });
    return value;
  }
  const native = quotes.quoteMaestro;
  const quoteMaestro: MaestroQuote | undefined =
    native &&
    ((request) => {
      const path =
        request.kind === "start"
          ? request.head
          : request.kind === "next"
            ? handles.get(request.handle)
            : request.kind === "position"
              ? [request.head, ...request.path].join("/")
              : undefined;
      const result = count(request.kind, path, () => native(request));
      if (result.kind === "step" && result.value.known) {
        for (const option of result.value.continuations)
          handles.set(option.handle, path + "/" + option.handle);
      }
      return result;
    });
  return {
    ...(quoteMaestro ? { quoteMaestro } : {}),
    quoteCorpPunishRoute: (q) =>
      count("punish", undefined, () => quotes.quoteCorpPunishRoute(q)),
    quoteRandomizedIceInstallSelection: (q) =>
      count("ice", undefined, () =>
        quotes.quoteRandomizedIceInstallSelection(q),
      ),
    quoteRandomizedTurnPlanSelection: (q) =>
      count("plan", undefined, () =>
        quotes.quoteRandomizedTurnPlanSelection(q),
      ),
    quoteRandomizedTraceBidSelection: (q) =>
      count("trace", undefined, () =>
        quotes.quoteRandomizedTraceBidSelection(q),
      ),
  };
}

async function measure(
  pool: AiDecisionWorkerPool,
  state: GameState,
  maestro: boolean,
  samples?: Sample[],
) {
  const start = performance.now();
  const input = await pool.buildInput(
    createAiDecisionInputJob(state, "corp", {
      difficulty: "hard",
      profileId: maestro ? "corp-maestro-v0.1-hard" : "corp-ai-v0.9-hard",
      decisionId: state.matchId + ":" + state.stateVersion + ":corp",
      actionNumber: state.stateVersion,
      ownDeckSnapshot: corp,
    }),
  );
  const built = performance.now();
  const quotes = {
    ...playerRuleQueries(state, "corp"),
    ...(maestro
      ? { quoteMaestro: createMaestroQuote(state, input, corp) }
      : {}),
  };
  const id = corp.deckSnapshotId;
  const { decision, runtime } = await pool.choose(
    input,
    exportAiRuntimeCheckpoint(input, id),
    samples ? observe(quotes, samples) : quotes,
  );
  restoreAiRuntimeCheckpoint(input, id, runtime, {
    preserveLiveCommitment: true,
  });
  const ready = performance.now();
  return () => {
    expect(assertAiInputIsSideSafe(input)).toBe(true);
    if (decision.selectionKind !== "direct")
      throw Error("expected_direct_opening");
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      clientKnownStateVersion: state.stateVersion,
      actionId: decision.actionId,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.code);
    const end = applied.state;
    verifyReplay(state, end);
    return {
      timing: { input: built - start, total: ready - start },
      evidence: {
        decision,
        runtime,
        hash: hashState(end),
        counter: end.randomCounter,
      },
    };
  };
}

function counted(samples: Sample[]) {
  const counts = new Map<string, { calls: number; steps: number }>();
  for (const { kind, path, steps } of samples) {
    const key = path ? kind + "/" + path.split("/").length : kind;
    const row = counts.get(key) ?? { calls: 0, steps: 0 };
    row.calls++;
    row.steps += steps;
    counts.set(key, row);
  }
  return Object.fromEntries(counts);
}

it("preserves the live decision, commitment and replay while counting server work", async () => {
  const pool = new AiDecisionWorkerPool(1);
  try {
    await pool.warmUp();
    for (const rd of [45, 46] as const) {
      const state = meisterOpening(rd);
      for (const maestro of [true, false]) {
        releaseAiMatchRuntime(state.matchId);
        const reference = (await measure(pool, state, maestro))();
        releaseAiMatchRuntime(state.matchId);
        const samples: Sample[] = [];
        const spy = vi.spyOn(engineActions, "applyAction");
        try {
          const measured = (await measure(pool, state, maestro, samples))();
          expect(measured.evidence).toEqual(reference.evidence);
        } finally {
          spy.mockRestore();
          releaseAiMatchRuntime(state.matchId);
        }
        if (maestro) {
          expect(samples.some((s) => s.kind === "start" && s.steps > 0)).toBe(
            true,
          );
          expect(samples.filter((s) => s.kind === "context")).toHaveLength(1);
        } else expect(samples.some((s) => s.kind === "context")).toBe(false);
        for (const sample of samples.filter((s) => s.kind === "position"))
          expect(sample.steps).toBe(sample.path!.split("/").length);
        if (process.env.MEISTER_COST_REPORT)
          appendFileSync(
            process.env.MEISTER_COST_REPORT,
            JSON.stringify({
              rd,
              maestro,
              start: hashState(state),
              deck: [corp.deckHash, runner.deckHash],
              counts: counted(samples),
              calls: samples.length,
              samples,
              steps: samples.reduce((n, x) => n + x.steps, 0),
              action: reference.evidence.decision.actionId,
              hash: reference.evidence.hash,
            }) + "\n",
          );
      }
    }
  } finally {
    pool.close();
  }
}, 120000);

// Separate opt-in timing pass. No observer, spy, disk I/O or replay in the
// measured interval. Exercise two different matches through one shared pool.
if (process.env.MEISTER_COST_REPORT) {
  const cases = [
    {
      name: "opening",
      boards: () => [
        meisterOpening(46),
        meisterOpening(46, 9, "meister-load-second"),
      ],
      groups: [[0], [0, 1]],
    },
    {
      name: "mixed",
      boards: () => [fixture(positions[0]), finalChoice([493], 5)],
      groups: [[0], [1], [0, 1]],
    },
  ];
  it.each(cases)(
    "measures warmed decisions with one and two concurrent matches ($name)",
    async ({ name, boards, groups }) => {
      const pool = new AiDecisionWorkerPool(2);
      const states = boards();
      const report = process.env.MEISTER_COST_REPORT!;
      try {
        for (const maestro of [true, false]) {
          const run = async (position: number, samples?: Sample[]) => {
            const state = states[position]!;
            releaseAiMatchRuntime(state.matchId);
            try {
              return await measure(pool, state, maestro, samples);
            } finally {
              releaseAiMatchRuntime(state.matchId);
            }
          };
          const warm = (await Promise.all(states.map((_, i) => run(i)))).map(
            (check) => check(),
          );
          if (name === "mixed") {
            for (const [i, state] of states.entries()) {
              const samples: Sample[] = [];
              const spy = vi.spyOn(engineActions, "applyAction");
              try {
                const observed = (await run(i, samples))();
                expect(observed.evidence).toEqual(warm[i]!.evidence);
              } finally {
                spy.mockRestore();
              }
              appendFileSync(
                report,
                JSON.stringify({
                  name,
                  i,
                  maestro,
                  start: hashState(state),
                  counts: counted(samples),
                  calls: samples.length,
                  steps: samples.reduce((n, x) => n + x.steps, 0),
                  samples,
                  action: warm[i]!.evidence.decision.actionId,
                  hash: warm[i]!.evidence.hash,
                }) + "\n",
              );
            }
          }
          for (const group of groups) {
            const timings = [];
            for (let i = 0; i < 20; i++) {
              const results = (await Promise.all(group.map((j) => run(j)))).map(
                (check) => check(),
              );
              for (const [j, result] of results.entries()) {
                const position = group[j]!;
                expect(result.evidence).toEqual(warm[position]!.evidence);
                timings.push({ position, ...result.timing });
              }
            }
            appendFileSync(
              report,
              JSON.stringify({
                name,
                maestro,
                parallel: group.length,
                timings,
              }) + "\n",
            );
          }
        }
      } finally {
        pool.close();
      }
    },
    300000,
  );
}
