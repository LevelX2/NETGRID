import assert from "node:assert/strict";
import { hashState } from "../packages/engine/src/index";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
} from "../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture } from "../packages/ai/src/simulation/ai-simulation-config";
import { hash, prepare, maxActions, type Start } from "./corp-paired-decks.mts";
import {
  complete,
  features,
  predict,
  type Model,
  type Pair,
} from "./corp-paired-model.mts";

export const reference = {
  mode: "evaluate",
  scope: "portfolio",
  positionPlanning: true,
  continuation: "bind",
  purposeCredits: true,
  followUpOffers: true,
  resolveTies: true,
  incomeActions: true,
  earlyDefense: true,
  planReview: true,
  goalPressure: true,
} as const satisfies Omit<
  Extract<CorpStrategyExperiment, { mode: "evaluate" }>,
  "evaluate"
>;
type Action = {
  index: number;
  actionId: string;
  direct: boolean;
  side: string;
  type: string;
  stateBefore: string;
  after: string;
  input: string;
  command: string;
  randomness: string;
  history: string;
  beforePoints: number;
};
type Target = {
  index: number;
  a: number;
  b: number;
  action: string;
  input: string;
  rank: string;
  stateBefore: string;
  tier: number;
  runnerSix: boolean;
  effectiveProtection: boolean;
  reachablePoints: number;
};

function proof(d: AiSimulationAppliedActionCapture): Action {
  assert(assertAiInputIsSideSafe(d.input), "simulation:unsafe_actor_input");
  assert(
    !d.decision.fallbackUsed && !d.decision.timeoutUsed,
    "simulation:fallback_or_timeout",
  );
  assert.equal(d.actionIndex, d.input.actionNumber, "simulation:action_index");
  assert(
    d.input.legalActions.some((a) => a.actionId === d.legalAction.actionId),
    "simulation:illegal_action",
  );
  const { stateBefore: s, stateAfter: t } = d;
  return {
    index: d.actionIndex,
    actionId: d.legalAction.actionId,
    direct: d.application.kind === "direct",
    side: d.side,
    type: d.legalAction.type,
    stateBefore: hashState(s),
    after: hashState(t),
    input: hash(d.input),
    command: hash([d.application.kind, d.application.command]),
    randomness: hash([
      s.randomCounter,
      s.randomDrawRecords,
      t.randomCounter,
      t.randomDrawRecords,
      d.application.kind === "direct" ? null : d.application.receipt,
    ]),
    history: hash([s.eventLog.length, t.eventLog.slice(s.eventLog.length)]),
    beforePoints:
      d.side === "corp"
        ? d.input.playerView.own.agendaPoints
        : d.input.playerView.opponent.agendaPoints,
  };
}

type CallEvidence = {
  input: string;
  options: string;
  runnerPoints: number;
  corpPoints: number;
  vectors: (number[] | null)[];
};
type Play = ReturnType<typeof play>;
function play(start: Start, target?: Target, model?: Model) {
  const started = performance.now();
  const snapshots = {
    corp: prepare(start.corp).snapshot,
    runner: prepare(start.runner).snapshot,
  };
  const calls = new Map<number, CallEvidence>(),
    actions: Action[] = [];
  let batch: CorpStrategyBatch | undefined;
  const g = simulateAiGame({
    seed: start.seed,
    simulationRngSeed: start.simulationRngSeed,
    matchId: start.id,
    maxActions,
    agendaPointsToWin: 7,
    rulesFormatId: "unlimited",
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    deckSnapshots: snapshots,
    corpStrategyCapture(b) {
      assert(!batch);
      batch = b;
    },
    diagnosticAppliedActionCapture(d) {
      assert.equal(actions.length, d.actionIndex, "simulation:action_gap");
      actions.push(proof(d));
      if (
        process.env.NETGRID_PAIRED_DIAGNOSTICS === "1" &&
        d.actionIndex % 25 === 0
      )
        process.stderr.write(
          JSON.stringify({
            stage: target ? "counterfactual" : (model?.method ?? "reference"),
            action: d.actionIndex,
            rssMiB: Math.round(process.memoryUsage.rss() / 1048576),
            heapMiB: Math.round(process.memoryUsage().heapUsed / 1048576),
            elapsedSeconds: Math.round((performance.now() - started) / 1000),
          }) + "\n",
        );
    },
    corpStrategyExperiment: {
      ...reference,
      evaluate(x) {
        const index = actions.length;
        assert(!calls.has(index), "simulation:ambiguous_evaluator_index");
        const witness = {
          input: hash(x),
          options: hash(x.alternatives),
          runnerPoints: x.context.position.runnerPoints,
          corpPoints: x.context.position.corpPoints,
          vectors: x.alternatives.map((o, i) =>
            complete(o) ? features(x, i) : null,
          ),
        };
        calls.set(index, witness);
        const scores = evaluateDeterministicCorpStrategy(x);
        if (target?.index === index) {
          assert.equal(witness.input, target.input, "pair:target_input");
          assert(complete(x.alternatives[target.b]!), "pair:incomplete_target");
          return scores.map((s, i) =>
            i === target.b ? Math.max(...scores) + 1000 : s,
          );
        }
        if (!model || !x.alternatives.every(complete)) return scores;
        return scores.map(
          (s, i) =>
            s +
            12 * Math.max(-1, Math.min(1, predict(model, witness.vectors[i]!))),
        );
      },
    },
  });
  assert(batch, "simulation:missing_confirmed_batch");
  assert.deepEqual(g.errors, [], "simulation:runtime_errors");
  assert(
    g.replayOk !== false && !g.replayErrors.length,
    "simulation:native_replay_failed",
  );
  assert.equal(g.terminationKind, "game_result", "simulation:nonterminal");
  assert(
    g.winner === "corp" || g.winner === "runner",
    "simulation:invalid_winner",
  );
  assert.equal(g.actions, actions.length, "simulation:missing_action_proof");
  assert.equal(
    g.finalStateHash,
    actions.at(-1)?.after,
    "simulation:final_hash",
  );
  for (const [i, a] of actions.entries()) {
    assert.equal(
      a.after,
      g.actionSequence[i]?.stateHashAfter,
      "simulation:action_hash",
    );
    if (i)
      assert.equal(
        a.stateBefore,
        actions[i - 1]?.after,
        "simulation:broken_hash_chain",
      );
  }
  const b = batch as CorpStrategyBatch;
  assert.equal(b.study.source.seed, start.seed);
  assert.equal(b.study.source.simulationRngSeed, start.simulationRngSeed);
  assert.equal(b.study.source.runnerDeckHash, snapshots.runner.deckHash);
  assert.equal(b.study.source.corpDeckHash, snapshots.corp.deckHash);
  assert.equal(b.study.source.formatId, "unlimited");
  assert.equal(b.study.source.agendaPointsToWin, 7);
  const receipts = new Map(
    b.windows.map((w) => [w.index, w.domain?.search.strategicChoice ?? null]),
  );
  for (const [i, x] of calls) {
    const c = receipts.get(i);
    assert(c && !c.block && c.values, "simulation:missing_offer_receipt");
    assert.equal(hash(c.options), x.options, "simulation:receipt_offer_order");
  }
  return {
    calls,
    receipts,
    actions,
    kinds: new Map(b.windows.map((w) => [w.index, w.kind])),
    matchedReviews: new Set(
      b.positionReviews?.filter((r) => r.matched).map((r) => r.index),
    ),
    missingFollowUp:
      b.positionReviews?.filter((r) => r.reason === "not_offered").length ?? 0,
    turnNumbers: g.actionSequence.map((a) => a.turnNumber),
    scoreIndices: g.actionSequence.flatMap((a, i) =>
      a.side === "corp" && a.actionType === "score_agenda" ? [i] : [],
    ),
    summary: {
      winner: g.winner,
      reason: g.gameEndReason,
      actions: g.actions,
      finalStateHash: g.finalStateHash,
      points: g.finalAgendaPoints,
      turns: g.turns,
      scoringWindows: b.study.agendaWindows.filter(
        (w) => w.actionType === "score_agenda",
      ).length,
    },
    seconds: (performance.now() - started) / 1000,
  };
}

export function firstDifference(
  a: readonly Pick<Action, "command">[],
  b: readonly Pick<Action, "command">[],
) {
  for (let i = 0; i < Math.min(a.length, b.length); i++)
    if (a[i]!.command !== b[i]!.command) return i;
  return a.length === b.length ? null : Math.min(a.length, b.length);
}
export function assertPrefix(
  a: readonly Action[],
  b: readonly Action[],
  index: number,
) {
  assert(a[index] && b[index], "pair:target_missing");
  assert.equal(hash(a.slice(0, index)), hash(b.slice(0, index)), "pair:prefix");
  for (const k of ["stateBefore", "input"] as const)
    assert.equal(a[index][k], b[index][k], `pair:target_${k}`);
}
const priority = new Set(["score", "defense", "economy"]);
function select(start: Start, a: Play) {
  const targets: Target[] = [];
  const excluded: Record<string, number> = {};
  const skip = (reason: string) => {
    excluded[reason] = (excluded[reason] ?? 0) + 1;
  };
  for (const [index, c] of a.receipts) {
    const x = a.calls.get(index),
      action = a.actions[index]!;
    if (!c || !x || c.block || !c.values) {
      skip(c?.block ?? "no_free_comparison");
      continue;
    }
    if (
      a.kinds.get(index) !== "plan" ||
      !action.direct ||
      a.matchedReviews.has(index)
    ) {
      skip("binding");
      continue;
    }
    assert.equal(
      c.bindings[c.selected]?.action,
      action.actionId,
      "pair:actual_reference_binding",
    );
    const incumbent = c.options[c.selected]!;
    if (!complete(incumbent)) {
      skip("incomplete_incumbent");
      continue;
    }
    for (const [j, o] of c.options.entries()) {
      if (j === c.selected) continue;
      if (c.bindings[j]?.action === action.actionId) {
        skip("same_command");
        continue;
      }
      if (!complete(o)) {
        skip("incomplete_alternative");
        continue;
      }
      const runnerSix = x.runnerPoints === 6;
      const effectiveProtection =
        o.provider === "defense" &&
        !!o.outlook?.before.attack &&
        !!o.outlook.after.attack &&
        (o.outlook.after.attack.maximum < o.outlook.before.attack.maximum ||
          (o.outlook.before.attack.terminal &&
            !o.outlook.after.attack.terminal));
      const reachablePoints = o.outlook!.after.points - x.corpPoints;
      const preferred =
        priority.has(o.role) &&
        priority.has(incumbent.role) &&
        o.role !== incumbent.role;
      const tier =
        runnerSix && effectiveProtection
          ? 0
          : preferred
            ? 1
            : o.role !== incumbent.role
              ? 2
              : 3;
      targets.push({
        index,
        a: c.selected,
        b: j,
        action: c.bindings[j]!.action,
        input: x.input,
        stateBefore: action.stateBefore,
        tier,
        runnerSix,
        effectiveProtection,
        reachablePoints,
        rank: hash([start.seed, "selection", index, j]),
      });
    }
  }
  targets.sort((a, b) => a.tier - b.tier || a.rank.localeCompare(b.rank, "en"));
  return {
    eligible: targets.length,
    eligibleDecisions: new Set(targets.map((t) => t.index)).size,
    sixPointProtection: targets.filter(
      (t) => t.runnerSix && t.effectiveProtection,
    ).length,
    reachableScore: targets.filter((t) => t.reachablePoints > 0).length,
    target: targets[0],
    excluded,
  };
}

function assertReceipts(a: Play, b: Play, index: number) {
  const prefix = (p: Play) => [...p.receipts].filter(([i]) => i < index);
  assert.equal(hash(prefix(a)), hash(prefix(b)), "pair:prefix_offer_binding");
  const ra = a.receipts.get(index),
    rb = b.receipts.get(index);
  assert(ra && rb, "pair:missing_target_receipt");
  assert.equal(
    hash([ra.options, ra.bindings]),
    hash([rb.options, rb.bindings]),
    "pair:target_offer_binding",
  );
}
function describe(p: Play, index: number) {
  const c = p.receipts.get(index),
    o = c?.options[c.selected],
    a = p.actions[index];
  return {
    action: a?.type ?? null,
    role: o?.role ?? null,
    site: o?.site ?? null,
    turn: p.turnNumbers[index] ?? null,
    runnerPoints: p.calls.get(index)?.runnerPoints ?? null,
    projectedCorpScore: o?.outlook?.after.points ?? null,
    corpPointsBefore: a?.beforePoints ?? null,
    nextCorpScore: p.scoreIndices.some((i) => i >= index)
      ? p.scoreIndices.find((i) => i >= index)! - index
      : -1,
  };
}
export function runStart(
  start: Start,
  models?: { linear: Model; neural: Model },
) {
  let a: Play;
  try {
    a = play(start);
  } catch (error) {
    return {
      status: "reference-rejected",
      completedGames: 0,
      stage: "reference",
      diagnosis: diagnose(error),
    } as const;
  }
  if (models) {
    const comparisons = Object.entries(models).map(([method, m]) => {
      try {
        const b = play(start, undefined, m),
          index = firstDifference(a.actions, b.actions);
        if (index !== null) {
          assertPrefix(a.actions, b.actions, index);
          assertReceipts(a, b, index);
          assert(
            a.calls.has(index) && b.calls.has(index),
            "evaluation:nonfree_difference",
          );
        } else {
          assert.equal(
            hash(a.actions),
            hash(b.actions),
            "evaluation:unchanged_commands_changed_state",
          );
        }
        return {
          method,
          completedGames: 1,
          game: b.summary,
          seconds: b.seconds,
          firstChanged: index,
          decision:
            index === null
              ? null
              : { a: describe(a, index), b: describe(b, index) },
          missingFollowUp: b.missingFollowUp,
        };
      } catch (error) {
        return { method, completedGames: 0, diagnosis: diagnose(error) };
      }
    });
    return {
      status: "evaluation",
      completedGames: 1 + comparisons.reduce((s, c) => s + c.completedGames, 0),
      reference: a.summary,
      seconds: a.seconds,
      comparisons,
    } as const;
  }
  const { target, ...selection } = select(start, a);
  const summary = { reference: a.summary, seconds: a.seconds, selection };
  if (!target)
    return { status: "no-pair", completedGames: 1, ...summary } as const;
  let b: Play;
  try {
    b = play(start, target);
  } catch (error) {
    return {
      status: "counterfactual-rejected",
      completedGames: 1,
      ...summary,
      diagnosis: diagnose(error),
    } as const;
  }
  try {
    assertPrefix(a.actions, b.actions, target.index);
    assertReceipts(a, b, target.index);
    const difference = firstDifference(a.actions, b.actions);
    const checked = b.actions[target.index];
    if (
      difference !== target.index ||
      !checked?.direct ||
      checked.actionId !== target.action
    ) {
      assert(
        difference === null || difference > target.index,
        "pair:unexpected_command",
      );
      assert.equal(
        a.actions[target.index]?.command,
        checked?.command,
        "pair:unexpected_target_command",
      );
      return {
        status: "intervention-not-applied",
        completedGames: 2,
        ...summary,
        counterfactual: b.summary,
        counterfactualSeconds: b.seconds,
      } as const;
    }
    const x = a.calls.get(target.index)!;
    const label = (Number(b.summary.winner === "corp") -
      Number(a.summary.winner === "corp")) as Pair["target"];
    return {
      status: "pair",
      completedGames: 2,
      ...summary,
      counterfactual: b.summary,
      counterfactualSeconds: b.seconds,
      receipt: hash([
        target,
        a.actions.slice(0, target.index),
        a.receipts.get(target.index),
      ]),
      decision: {
        index: target.index,
        a: describe(a, target.index),
        b: describe(b, target.index),
      },
      pair: {
        a: x.vectors[target.a]!,
        b: x.vectors[target.b]!,
        target: label,
        group: start.corpGroup,
      },
    } as const;
  } catch (error) {
    return {
      status: "pair-rejected",
      completedGames: 2,
      ...summary,
      counterfactual: b.summary,
      counterfactualSeconds: b.seconds,
      diagnosis: diagnose(error),
    } as const;
  }
}

// Diagnostics are local only. Exported reports aggregate stage/status, never
// arbitrary exception details or raw execution records.
const diagnose = (e: unknown) => (e instanceof Error ? e.message : String(e));
