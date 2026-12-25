// Paired development sample. No observations enter the controller.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { inspectIceOffer } from "./lib/corp-linear-rez.mts";
import {
  simulateAiGame,
  type CorpStrategyBatch,
} from "../packages/ai/src/simulation";
import { prepare, maxActions } from "./corp-paired-decks.mts";
import { compareCommonPrefix } from "./lib/corp-linear-full-evaluation.mts";
import {
  observeFort,
  fortCohort,
  fortMetrics,
} from "./lib/corp-linear-fort.mts";

const decks = {
  ivory: "standard_corp_ivory_bastion",
  speed: "standard_corp_original_speed_v10",
  fast: "standard_corp_universal_fast_advance",
  lab: "standard_classic_corp_remote_lab_deflection_2026_07_01",
};
const runners = [
  "standard_runner_rd_express",
  "standard_runner_bit_denial_lock",
  "standard_runner_ice_destruction_runner",
];
type Arm = "A" | "M" | "F" | "H";
function play(
  id: string,
  corp: string,
  runner: string,
  arm: Arm,
  trace = false,
  traceRez = false,
) {
  const decks = {
    corp: prepare(corp).snapshot,
    runner: prepare(runner).snapshot,
  };
  const matchId = "fort:" + createHash("sha256").update(id).digest("hex");
  const obs = observeFort(id, matchId, trace);
  const batches: CorpStrategyBatch[] = [];
  const iceOffers: {
    index: number;
    choice: string;
    spent: number;
    facts: NonNullable<ReturnType<typeof inspectIceOffer>>;
  }[] = [];
  const game = simulateAiGame({
    replayPolicy: "always",
    matchId,
    seed: id,
    simulationRngSeed: id + "-rng",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    maxActions,
    deckSnapshots: decks,
    corpStrategyCapture: (b) => batches.push(b),
    ...(arm === "A"
      ? {}
      : {
          corpOrderTrial: {
            mode: "plan_competition" as const,
            centralDefense: true as const,
            developmentDiscount: 0.5,
            hqHold: true as const,
            contestedInstall: true as const,
            ...(arm === "F" || arm === "H" ? { earlyFort: true as const } : {}),
            ...(arm === "H" ? { scoreHorizon: true as const } : {}),
          },
        }),
    diagnosticAppliedActionCapture: traceRez
      ? (d) => {
          obs.capture(d);
          if (d.side !== "corp") return;
          const facts = inspectIceOffer(d.input);
          if (!facts) return;
          const spent = d.stateBefore.corp.credits - d.stateAfter.corp.credits;
          iceOffers.push({
            index: d.actionIndex,
            choice: d.legalAction.type,
            spent,
            facts,
          });
        }
      : obs.capture,
  });
  assert(
    game.replayOk &&
      game.errors.length === 0 &&
      game.terminationKind !== "runtime_failure",
    JSON.stringify([
      id,
      arm,
      game.errors,
      game.replayErrors,
      game.runtimeFailures,
    ]).slice(0, 1200),
  );
  assert.equal(batches.length, 1);
  const { proofs, turns, scores, thefts, runs, installs, main } = obs;
  assert.equal(proofs.length, game.actions);
  assert.equal(game.finalStateHash, proofs.at(-1)!.stateAfter);
  assert.equal(game.finalStateHash, batches[0]!.study.finalStateHash);
  for (const a of proofs)
    assert.equal(a.stateAfter, game.actionSequence[a.index]!.stateHashAfter);
  const decisions = batches[0]!.windows.flatMap((w) => {
    const c = w.domain?.search.strategicChoice;
    if (!c?.competition) return [];
    const result = c.competition;
    const winner = result.rows?.find((x) => x.index === c.selected);
    return [
      {
        index: w.index,
        reason: result.reason,
        changed: c.reference !== c.selected,
        from: c.options[c.reference]!.site,
        to: c.options[c.selected]!.site,
        tie: "tieBreak" in result && !!result.tieBreak,
        transfer: !!c.hqTransfer,
        reuse: winner?.reuse ?? null,
        fort: result.rows?.some((r) => !!r.fort) ?? false,
        ...(trace && result.rows
          ? {
              prices: result.rows.map((r) => ({
                selected: r.index === c.selected,
                action: c.bindings[r.index]!.action,
                total: r.total,
                timing: r.components.timing,
                potential: r.components.potential,
                transfer: r.hqTransfer,
                protected: r.protected,
                schedule: r.schedule,
                hold: r.hold?.counted,
                development: r.development,
              })),
            }
          : {}),
        execution:
          batches[0]!.planExecutions?.find((r) => r.index === w.index)
            ?.status ?? null,
      },
    ];
  });
  const result = {
    arm,
    winner: game.winner,
    reason: game.gameEndReason,
    termination: game.terminationKind,
    actions: game.actions,
    points: game.finalAgendaPoints,
    final: game.finalStateHash,
    turns,
    scores,
    thefts,
    runs,
    installs,
    main,
    decisions,
    ...(trace ? { agendaHistory: obs.agendaHistory } : {}),
    ...(traceRez ? { iceOffers } : {}),
  };
  return {
    proofs,
    result,
    hashes: [decks.corp.deckHash, decks.runner.deckHash],
  };
}
function prefix(left: ReturnType<typeof play>, right: ReturnType<typeof play>) {
  assert.deepEqual(left.hashes, right.hashes);
  const p = compareCommonPrefix(left.proofs, right.proofs);
  if (p.firstCommandDifference)
    assert.equal(p.firstCommandDifference.side, "corp");
  else assert.deepEqual(p.unmatchedTail, { reference: 0, linear: 0 });
  return p.firstCommandDifference?.index ?? null;
}
function paired(id: string, corp: string, runner: string) {
  const a = play(id, corp, runner, "A");
  const m = play(id, corp, runner, "M");
  const f = play(id, corp, runner, "F");
  return {
    id,
    corp,
    runner,
    hashes: a.hashes,
    initial: a.proofs[0]!.stateBefore,
    states: a.proofs.map((x) => x.stateAfter),
    am: prefix(a, m),
    af: prefix(a, f),
    mf: prefix(m, f),
    arms: [a.result, m.result, f.result],
  };
}
const targets = Object.entries(decks).flatMap(([group, corp]) =>
  runners.map((runner, i) => ({
    id: "fort-free-dev-20261221-" + group + "-" + (i + 1),
    corp,
    runner,
  })),
);
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "--spec") {
  console.log(
    JSON.stringify({ targets, maxActions, arms: ["A", "M", "F"] }, null, 2),
  );
} else {
  const summary = args[0] === "--summary";
  const horizon = args[0] === "--horizon";
  const rez = args[0] === "--rez";
  const ids = summary || horizon || rez ? args.slice(1) : args;
  assert(
    ids.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => targets.some((t) => t.id === id)),
    "fort:provide_unique_start_ids",
  );
  const rows: ReturnType<typeof paired>[] = [];
  for (const id of ids) {
    const t = targets.find((x) => x.id === id)!;
    if (rez) {
      const h = play(id, t.corp, t.runner, "H", true, true);
      const {
        actions,
        final,
        scores,
        thefts,
        runs,
        iceOffers,
        agendaHistory,
        termination,
        points,
      } = h.result;
      console.log(
        JSON.stringify({
          id,
          initial: h.proofs[0]!.stateBefore,
          hashes: h.hashes,
          final,
          termination,
          points,
          actions,
          scores,
          thefts,
          runs,
          iceOffers,
          agendaHistory,
        }),
      );
      continue;
    }
    if (horizon) {
      const f = play(id, t.corp, t.runner, "F", true);
      const h = play(id, t.corp, t.runner, "H", true);
      console.log(
        JSON.stringify({
          id,
          initial: f.proofs[0]!.stateBefore,
          hashes: f.hashes,
          difference: prefix(f, h),
          arms: [f.result, h.result],
        }),
      );
      continue;
    }
    const pair = paired(id, t.corp, t.runner);
    if (summary) rows.push(pair);
    else console.log(JSON.stringify(pair));
  }
  if (summary) {
    const { complete, matched } = fortCohort(rows);
    const measures = (["A", "M", "F"] as const).map((arm, i) => {
      const games = complete.map((r) => r.arms[i]!);
      assert(games.every((g) => g.arm === arm));
      return {
        arm,
        wins: games.filter((g) => g.winner === "corp").length,
        matched: matched[i],
        ...fortMetrics(games),
      };
    });
    const starts = rows.map(({ id, initial, am, af, mf, arms }) => ({
      id,
      initial,
      am,
      af,
      mf,
      finals: arms.map((a) => a.final),
      terminations: arms.map((a) => a.termination),
    }));
    console.log(JSON.stringify({ starts, measures }, null, 2));
  }
}
