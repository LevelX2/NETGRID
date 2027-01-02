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
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { expect, it, vi } from "vitest";
import * as engineActions from "../../../packages/engine/src/game/apply-action";
import { verifyReplay } from "../../../packages/ai/src/simulation/corp-fort.test-support";
import {
  corp,
  runner,
  positions,
  fixture,
  finalChoice,
  twoProjectFork,
  scannerDecision,
  campaignOpening,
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
      if (result.kind === "position") {
        // Fresh score/install quotes may call applyAction *from* this
        // position. Replaying a prefix would start at an older version.
        const { steps } = samples.at(-1)!;
        const calls = vi.mocked(engineActions.applyAction).mock.calls;
        for (const [source] of calls.slice(calls.length - steps))
          expect(source.stateVersion).toBeGreaterThanOrEqual(
            result.value.playerView.stateVersion,
          );
      }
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

type SavedPosition = {
  state: GameState;
  input: Parameters<typeof exportAiRuntimeCheckpoint>[0];
  saved: ReturnType<typeof exportAiRuntimeCheckpoint>;
  deckSnapshot: Parameters<
    typeof createAiDecisionInputJob
  >[2]["ownDeckSnapshot"];
  quoteDeck: Parameters<typeof createMaestroQuote>[2];
  execution: { action: string; state: string; after: string };
  actionIndex: number;
  choice: object;
  method: "uniform" | "reference";
  plan: string;
};

async function measure(
  pool: AiDecisionWorkerPool,
  state: GameState,
  maestro: boolean,
  samples?: Sample[],
  searchMethod?: Parameters<typeof createMaestroQuote>[3],
  previous?: SavedPosition,
) {
  const deck = previous?.deckSnapshot ?? corp;
  const start = performance.now();
  const input = await pool.buildInput(
    createAiDecisionInputJob(state, "corp", {
      difficulty: "hard",
      profileId: maestro ? "corp-maestro-v0.1-hard" : "corp-ai-v0.9-hard",
      decisionId:
        previous?.input.decisionId ??
        state.matchId + ":" + state.stateVersion + ":corp",
      actionNumber: previous?.actionIndex ?? state.stateVersion,
      ownDeckSnapshot: deck,
    }),
  );
  const built = performance.now();
  const quotes = {
    ...playerRuleQueries(state, "corp"),
    ...(maestro
      ? {
          quoteMaestro: createMaestroQuote(
            state,
            input,
            previous ? previous.quoteDeck : corp,
            searchMethod,
          ),
        }
      : {}),
  };
  const id = deck.deckSnapshotId;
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
    if (previous) {
      expect(JSON.parse(JSON.stringify(input))).toEqual(previous.input);
      expect(decision.actionId).toBe(previous.execution.action);
      const c = decision.privateMaestroReceipt?.search?.strategicChoice;
      expect(c?.bindings[c.selected]).toEqual(previous.choice);
      expect(hashState(end)).toBe(previous.execution.state);
      expect(
        createHash("sha256").update(JSON.stringify(runtime)).digest("hex"),
      ).toBe(previous.execution.after);
    }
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
        // A certified prefix already owns its native post-action state.
        // observe() verifies that any new quote work starts at that version,
        // never from an earlier version of the already executed prefix.
        const inspected = samples.filter((s) => s.kind === "position");
        if (maestro)
          expect(inspected.some((s) => s.path!.includes("/"))).toBe(true);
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

// Private, opt-in measurement. Keep the work counters, checks and disk I/O
// out of every clocked sample. Rotate the first method over six paired runs.
const comparisonReport = process.env.MEISTER_BRIDGE_REPORT;
const report = comparisonReport ?? process.env.MEISTER_SEARCH_REPORT;
if (report) {
  // Additional development positions for choosing the single and paired
  // response time limits. Neither the decision nor a budget uses wall time.
  const methods = comparisonReport
    ? (["reference", "uniform"] as const)
    : (["reference", "uniform", "guided"] as const);
  const loads = comparisonReport
    ? [
        {
          name: "campaign_and_agendas",
          boards: () => [
            campaignOpening(),
            finalChoice([424, 405, 493, 582, 567]),
          ],
          groups: [[0], [1], [0, 1]],
        },
      ]
    : [
        {
          name: "opening",
          boards: () => [
            meisterOpening(45),
            meisterOpening(46, 9, "meister-second-46"),
          ],
          groups: [[0], [0, 1]],
        },
        {
          name: "projects_and_hq",
          boards: () => [twoProjectFork(), scannerDecision().fork],
          groups: [[0], [1], [0, 1]],
        },
      ];
  it.each(loads)(
    "compares warmed search procedures on $name",
    async ({ name, boards, groups }) => {
      const states = boards();
      expect(new Set(states.map((state) => state.matchId)).size).toBe(
        states.length,
      );
      const pool = new AiDecisionWorkerPool(2);
      const log = (data: object) =>
        appendFileSync(report, JSON.stringify({ name, ...data }) + "\n");
      const run = async (
        position: number,
        method: (typeof methods)[number],
        samples?: Sample[],
      ) => {
        const state = states[position]!;
        releaseAiMatchRuntime(state.matchId);
        try {
          return await measure(pool, state, true, samples, method);
        } finally {
          releaseAiMatchRuntime(state.matchId);
        }
      };
      try {
        await pool.warmUp();
        const controls = new Map<
          string,
          ReturnType<Awaited<ReturnType<typeof measure>>>["evidence"]
        >();
        for (const method of methods) {
          const ready = await Promise.all(states.map((_, i) => run(i, method)));
          for (const [i, check] of ready.entries()) {
            const { evidence } = check();
            controls.set(method + i, evidence);
            const samples: Sample[] = [];
            const spy = vi.spyOn(engineActions, "applyAction");
            try {
              expect((await run(i, method, samples))().evidence).toEqual(
                evidence,
              );
            } finally {
              spy.mockRestore();
            }
            const c =
              evidence.decision.privateMaestroReceipt?.search?.strategicChoice;
            expect(c?.independentComparison).toBe(true);
            expect(c?.bindings[c.selected]?.action).toBe(
              evidence.decision.actionId,
            );
            const counts = counted(samples);
            expect(samples.some((s) => s.kind === "start")).toBe(true);
            log({
              method,
              position: i,
              start: hashState(states[i]!),
              end: evidence.hash,
              action: evidence.decision.actionId,
              binding: c?.bindings[c.selected],
              calls: samples.length,
              steps: samples.reduce((n, x) => n + x.steps, 0),
              counts,
              samples,
              deck: [corp.deckHash, runner.deckHash],
            });
          }
        }
        for (const group of groups) {
          for (let round = 0; round < 6; round++) {
            const order =
              methods.length === 3 && round % 2
                ? [...methods].reverse()
                : [...methods];
            for (let j = 0; j < methods.length; j++) {
              const method = order[(round + j) % methods.length]!;
              const pending = await Promise.all(
                group.map((i) => run(i, method)),
              );
              for (const [k, check] of pending.entries()) {
                const { timing, evidence } = check();
                const position = group[k]!;
                expect(evidence).toEqual(controls.get(method + position));
                log({
                  method,
                  round,
                  position,
                  parallel: group.length,
                  ...timing,
                });
              }
            }
          }
        }
      } finally {
        pool.close();
      }
    },
    comparisonReport ? 600000 : 300000,
  );
}

// Follow up the slowest observed decisions in two independent games.
// The clock starts only after restoring the observed live commitment.
// Each measurement must reproduce the original input, binding and execution.
const savedPaths = process.env.MEISTER_TIMING_POSITIONS;
const savedReport = process.env.MEISTER_TIMING_REPORT;
if (savedPaths && savedReport) {
  it("replays costly paired development positions on the warm server", async () => {
    const boards = savedPaths
      .split(";")
      .map((file) => JSON.parse(readFileSync(file, "utf8")) as SavedPosition);
    expect(new Set(boards.map((b) => b.state.matchId)).size).toBe(2);
    expect(boards).toHaveLength(2);
    expect(boards[0]!.plan).toBe(boards[1]!.plan);
    const pool = new AiDecisionWorkerPool(2);
    const run = async (position: number) => {
      const row = boards[position]!;
      const { state, input, deckSnapshot, saved, method } = row;
      releaseAiMatchRuntime(state.matchId);
      try {
        expect(method).toBe("uniform");
        expect(row.quoteDeck.deckSnapshotId).toBe(deckSnapshot.deckSnapshotId);
        expect(row.quoteDeck.deckHash).toBe(deckSnapshot.deckHash);
        restoreAiRuntimeCheckpoint(input, deckSnapshot.deckSnapshotId, saved, {
          preserveLiveCommitment: true,
        });
        return await measure(pool, state, true, undefined, method, row);
      } finally {
        releaseAiMatchRuntime(state.matchId);
      }
    };
    try {
      await pool.warmUp();
      for (const test of await Promise.all([run(0), run(1)])) test();
      for (let round = 0; round < 6; round++) {
        const order = round % 2 ? [1, 0] : [0, 1];
        const groups = [[order[0]!], [order[1]!], order];
        for (const group of round % 2 ? groups.reverse() : groups) {
          const batch = await Promise.all(group.map(run));
          for (const [j, check] of batch.entries()) {
            const { timing } = check();
            const position = group[j]!;
            const { actionIndex, plan, method, state } = boards[position]!;
            appendFileSync(
              savedReport,
              JSON.stringify({
                plan,
                method,
                match: state.matchId,
                actionIndex,
                round,
                position,
                parallel: group.length,
                ...timing,
              }) + "\n",
            );
          }
        }
      }
    } finally {
      pool.close();
    }
  }, 900000);
}

// Sample the same decisions at both loads. Read/decompress, warm up, restore
// commitments and check the replay outside the clocked worker exchange.
const mixedFolder = process.env.MEISTER_MIXED_POSITIONS;
const mixedReport = process.env.MEISTER_MIXED_REPORT;
if (mixedFolder && mixedReport) {
  it("checks regular Maestro against mixed development checkpoints at both server loads", async () => {
    type Mixed = SavedPosition & {
      base: string;
      turn: number;
      kind: string;
      clicks: number;
      legal: number;
    };
    const records = Array.from(
      { length: 8 },
      (_, i) =>
        JSON.parse(
          readFileSync(join(mixedFolder, i + 1 + ".json"), "utf8"),
        ) as {
          base: string;
          plan: string;
          match: string;
          actionIndices: number[];
          files: string[];
        },
    );
    expect(new Set(records.map((r) => r.match)).size).toBe(8);
    expect(new Set(records.map((r) => r.plan)).size).toBe(1);
    expect(new Set(records.map((r) => r.base)).size).toBe(1);
    const load = (i: number, j: number) => {
      const record = records[i]!;
      expect(record.files).toHaveLength(16);
      const row = JSON.parse(
        gunzipSync(readFileSync(join(mixedFolder, record.files[j]!))).toString(
          "utf8",
        ),
      ) as Mixed;
      expect(row.base).toBe(record.base);
      expect(row.plan).toBe(record.plan);
      expect(row.state.matchId).toBe(record.match);
      expect(row.actionIndex).toBe(record.actionIndices[j]);
      expect(row.method).toBe("reference");
      expect(row.quoteDeck.deckSnapshotId).toBe(
        row.deckSnapshot.deckSnapshotId,
      );
      expect(row.quoteDeck.deckHash).toBe(row.deckSnapshot.deckHash);
      return row;
    };
    const pool = new AiDecisionWorkerPool(2);
    async function batch(rows: Mixed[], warmup = false) {
      try {
        for (const { state, input, deckSnapshot, saved } of rows) {
          releaseAiMatchRuntime(state.matchId);
          restoreAiRuntimeCheckpoint(
            input,
            deckSnapshot.deckSnapshotId,
            saved,
            {
              preserveLiveCommitment: true,
            },
          );
          expect(
            JSON.parse(
              JSON.stringify(
                exportAiRuntimeCheckpoint(input, deckSnapshot.deckSnapshotId),
              ),
            ),
          ).toEqual(saved);
        }
        // No search override. This is the live H path, compared with the
        // simulator's explicit reference arm at each checkpoint.
        const checks = await Promise.all(
          rows.map((row) =>
            measure(pool, row.state, true, undefined, undefined, row),
          ),
        );
        for (const [i, check] of checks.entries()) {
          const { timing, evidence } = check();
          expect(evidence.decision.fallbackUsed).toBeFalsy();
          expect(evidence.decision.timeoutUsed).toBeFalsy();
          if (warmup) continue;
          const { base, plan, state, actionIndex, turn, kind, clicks, legal } =
            rows[i]!;
          appendFileSync(
            mixedReport!,
            JSON.stringify({
              base,
              plan,
              match: state.matchId,
              actionIndex,
              turn,
              kind,
              clicks,
              legal,
              parallel: rows.length,
              ...timing,
            }) + "\n",
          );
        }
      } finally {
        for (const row of rows) releaseAiMatchRuntime(row.state.matchId);
      }
    }
    try {
      await pool.warmUp();
      await batch([load(0, 0), load(1, 0)], true);
      // Rotate opponents in a round robin. Each board occurs once per
      // load. Alternate single-first and parallel-first for every match.
      const ring = Array.from({ length: records.length }, (_, i) => i);
      for (let j = 0; j < 16; j++) {
        for (let i = 0; i < 4; i++) {
          const a = load(ring[i]!, j);
          const b = load(ring[7 - i]!, j);
          const groups = [[a], [b], [a, b]];
          for (const rows of j % 2 ? groups.reverse() : groups)
            await batch(rows);
        }
        ring.splice(1, 0, ring.pop()!);
      }
    } finally {
      pool.close();
    }
  }, 1800000);
}
