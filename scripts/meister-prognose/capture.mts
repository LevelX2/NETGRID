import assert from "node:assert/strict";
import { hash } from "../corp-paired-decks.mts";
import { bind, catalog, settings, type Start } from "./design.mts";
import {
  simulateAiGame,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
  type CorpPositionBatch,
} from "../../packages/ai/src/simulation";
import {
  validateCorpPositionFeatures,
  type CorpPositionFeatures,
} from "../../packages/ai/src/simulation/corp-position-features";

// Positive model schema. Indices, outcome and opportunity tags remain
// outside features. A new sensor needs a new, explicit analysis decision.
export const predictors = [
  "turnSerial",
  "clicks",
  "corpCredits",
  "installRezOnlyCredits",
  "runnerCredits",
  "corpPoints",
  "runnerPoints",
  "hqCards",
  "hqAgendas",
  "hqIce",
  "hqOperations",
  "rdCards",
  "remoteForts",
  "installedAgendas",
  "ice",
  "rezzedIce",
  "runnerHandSize",
  "runnerTags",
  "visibleRigCards",
  "visibleBreakers",
  "runnerRunStarts",
  "runnerEventPlays",
  "runnerInstalls",
  "centralPressureEvents",
  "remotePressureEvents",
  "installedCardsKnownToRunner",
  "hqPressure",
  "rdPressure",
  "remotePressure",
  "remoteEventShare",
] as const satisfies readonly (keyof CorpPositionFeatures)[];

export function project(features: CorpPositionFeatures) {
  validateCorpPositionFeatures(features);
  assert.equal(Object.keys(features).length, predictors.length);
  return predictors.map((k) => features[k]);
}

type Window = CorpStrategyBatch["windows"][number];
function free(w: Window) {
  if (w.kind !== "plan") return false;
  const choice = w.domain?.search.strategicChoice;
  assert(
    choice &&
      choice.index === w.index &&
      choice.version === w.before.stateVersion,
    "unbound choice",
  );
  assert.equal(choice.selected, choice.reference);
  assert.equal(choice.values, null);
  if (choice.block !== null) return false;
  assert(choice.options.length >= 2);
  return true;
}

export function observe(batch: CorpStrategyBatch) {
  const { study, windows } = batch;
  assert.equal(study.schema, "corp-position-v1");
  const pending = new Map(
    study.positions.map((p) => [p.features.turnSerial, p]),
  );
  assert.equal(study.positions.length, pending.size);
  const rows = [];
  for (const w of windows) {
    const turn = w.features.turnSerial;
    const position = pending.get(turn);
    const first = position !== undefined;
    if (position) {
      assert.equal(position.actionIndex, w.index);
      assert.equal(position.stateVersion, w.before.stateVersion);
      assert.deepEqual(position.features, w.features);
      pending.delete(turn);
    }
    const open = free(w);
    if (first || open)
      rows.push({
        index: w.index,
        version: w.before.stateVersion,
        first,
        open,
        reason:
          w.domain?.search.strategicChoice?.block ?? (open ? "open" : w.kind),
        x: project(position?.features ?? w.features),
      });
  }
  assert.equal(pending.size, 0, "unobserved first main window");
  return rows;
}

type Decks = ReturnType<typeof catalog>;

function play(s: Start, decks: Decks, mode: "plain" | "positions" | "observe") {
  const start = performance.now();
  const snapshots = bind(s, decks);
  const batches: CorpStrategyBatch[] = [];
  const positions: CorpPositionBatch[] = [];
  const checks: string[] = [];
  const game = simulateAiGame({
    ...settings,
    matchId: s.id,
    seed: s.seed,
    simulationRngSeed: s.simulationRngSeed,
    deckSnapshots: snapshots,
    deckPerformance: false,
    ...(mode === "observe"
      ? {
          corpStrategyCapture: (b: CorpStrategyBatch) => batches.push(b),
          corpStrategyExperiment: {
            mode: "observe",
            scope: "portfolio",
          } as const,
        }
      : mode === "positions"
        ? {
            corpPositionCapture: (b: CorpPositionBatch) => positions.push(b),
          }
        : {}),
    ...(s.split === "check"
      ? {
          diagnosticAppliedActionCapture(d) {
            assert(assertAiInputIsSideSafe(d.input));
            checks.push(
              hash([
                d.input,
                d.application,
                d.stateAfter.randomCounter,
                d.stateAfter.randomDrawRecords,
              ]),
            );
          },
        }
      : {}),
  });
  assert.equal(game.matchId, s.id);
  assert.equal(game.seed, s.seed);
  assert.equal(game.replayOk, true);
  assert.deepEqual(game.replayErrors, []);
  assert.deepEqual(game.errors, []);
  assert(
    !game.runtimeFailures?.length && game.terminationKind !== "runtime_failure",
  );
  assert.equal(game.actions, game.actionSequence.length);
  assert(game.actionSequence.every((a) => !a.fallbackUsed && !a.timeoutUsed));
  const trace = {
    hash: game.finalStateHash,
    actions: game.actions,
    winner: game.winner,
    termination: game.terminationKind,
    replay: game.replayOk,
    commands: hash(
      game.actionSequence.map((a) => [
        a.stateVersionBefore,
        a.side,
        a.actionType,
        a.selectedActionId,
        a.stateHashAfter,
      ]),
    ),
    points: game.finalAgendaPoints,
  };
  const seconds = (performance.now() - start) / 1000;
  if (mode === "plain") return { trace, checks, seconds, positions: null };
  assert.equal(batches.length + positions.length, 1);
  const pos = mode === "positions" ? positions[0]! : batches[0]!.study;
  assert.equal(pos.matchId, s.id);
  assert.equal(pos.finalStateHash, trace.hash);
  assert.equal(pos.termination, trace.termination);
  assert.equal(
    pos.corpWin,
    game.winner === "corp" ? 1 : game.winner === "runner" ? 0 : null,
  );
  return { trace, checks, seconds, positions: pos, batch: batches[0] };
}

export function capture(s: Start, decks: Decks) {
  const run = play(s, decks, "observe");
  const observed = run.batch;
  assert(observed);
  const { source, positions, corpWin, turnsWithoutMain } = observed.study;
  assert.equal(source.seed, s.seed);
  assert.equal(source.simulationRngSeed, s.simulationRngSeed);
  assert.equal(source.corpDeckHash, decks.get(s.corp)!.snapshot.deckHash);
  assert.equal(source.runnerDeckHash, decks.get(s.runner)!.snapshot.deckHash);
  const rows = observe(observed);
  const controls = [];
  if (s.split === "check")
    for (const mode of ["plain", "positions"] as const) {
      const c = play(s, decks, mode);
      assert.deepEqual(c.trace, run.trace);
      assert.deepEqual(c.checks, run.checks);
      assert.equal(c.checks.length, run.trace.actions);
      if (c.positions) assert.deepEqual(c.positions.positions, positions);
      controls.push({ mode, seconds: c.seconds, applied: hash(c.checks) });
    }
  return {
    trace: run.trace,
    source,
    controls,
    seconds: run.seconds,
    rssKiB: process.resourceUsage().maxRSS,
    turnsWithoutMain,
    corpWin,
    rows,
  };
}
