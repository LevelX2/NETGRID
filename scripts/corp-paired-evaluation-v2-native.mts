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
  scores: number[];
};
export function play(start: Start, model?: Model) {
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
            stage: model?.method ?? "reference",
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
        const scores = evaluateDeterministicCorpStrategy(x);
        const witness = {
          input: hash(x),
          scores,
          options: hash(x.alternatives),
          runnerPoints: x.context.position.runnerPoints,
          corpPoints: x.context.position.corpPoints,
          vectors: x.alternatives.map((o, i) =>
            complete(o) ? features(x, i) : null,
          ),
        };
        calls.set(index, witness);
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
  for (const [i, x] of calls) {
    const c = receipts.get(i)!;
    const expected =
      !model || x.vectors.some((v) => v === null)
        ? x.scores
        : x.scores.map(
            (n, j) =>
              n + 12 * Math.max(-1, Math.min(1, predict(model, x.vectors[j]!))),
          );
    assert(
      x.scores.every(Number.isFinite) && expected.every(Number.isFinite),
      "evaluation:nonfinite_values",
    );
    assert.deepEqual(c.values, expected, "evaluation:score_witness");
    assert(
      Number.isInteger(c.selected) &&
        c.selected >= 0 &&
        c.selected < expected.length,
      "evaluation:invalid_selection",
    );
  }
  return {
    calls: [...calls],
    receipts: [...receipts],
    actions,
    decisionSummaries: Object.fromEntries(
      [...calls.keys()].map((i) => [
        i,
        describe(
          {
            calls,
            receipts,
            actions,
            turnNumbers: g.actionSequence.map((a) => a.turnNumber),
            scoreIndices: g.actionSequence.flatMap((a, j) =>
              a.side === "corp" && a.actionType === "score_agenda" ? [j] : [],
            ),
          },
          i,
        ),
      ]),
    ),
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
function describe(
  p: {
    calls: Map<number, CallEvidence>;
    receipts: Map<
      number,
      | NonNullable<
          CorpStrategyBatch["windows"][number]["domain"]
        >["search"]["strategicChoice"]
      | null
    >;
    actions: Action[];
    turnNumbers: (number | undefined)[];
    scoreIndices: number[];
  },
  index: number,
) {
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

export type Evidence = ReturnType<typeof play>;

// Only fields controlled by the policy are projected out. Everything else,
// including rejected offers, origins and ordered command/plan bindings, stays.
export function neutral<T extends object>(r: T | null) {
  if (!r) return null;
  const {
    values: _v,
    selected: _s,
    ...binding
  } = r as T & {
    values?: unknown;
    selected?: unknown;
  };
  return binding;
}

export function proveEvaluation(a: Evidence, b: Evidence) {
  const index = firstDifference(a.actions, b.actions);
  const end = index ?? a.actions.length;
  if (index === null)
    assert.equal(
      hash(a.actions),
      hash(b.actions),
      "evaluation:unchanged_commands_changed_state",
    );
  else assertPrefix(a.actions, b.actions, index);
  const ar = new Map(a.receipts),
    br = new Map(b.receipts);
  const ac = new Map(a.calls),
    bc = new Map(b.calls);
  let sameCommandDifferentIntent = 0;
  let changedValues = 0;
  for (let i = 0; i < end + (index === null ? 0 : 1); i++) {
    assert.equal(ar.has(i), br.has(i), "evaluation:receipt_presence");
    assert.equal(ac.has(i), bc.has(i), "evaluation:evaluator_presence");
    const x = ar.get(i),
      y = br.get(i);
    assert.equal(
      hash(neutral(x ?? null)),
      hash(neutral(y ?? null)),
      "evaluation:ordered_offers_and_bindings",
    );
    assert.equal(
      hash(ac.get(i) ?? null),
      hash(bc.get(i) ?? null),
      "evaluation:visible_evaluator_input",
    );
    if (i === index)
      assert(x && y && ac.has(i) && bc.has(i), "evaluation:nonfree_difference");
    if (x && y) {
      if (hash(x.values ?? null) !== hash(y.values ?? null)) changedValues++;
      if (i !== index && x.selected !== y.selected) {
        assert.equal(
          x.bindings[x.selected]?.action,
          a.actions[i]?.actionId,
          "evaluation:a_intent_binding",
        );
        assert.equal(
          y.bindings[y.selected]?.action,
          b.actions[i]?.actionId,
          "evaluation:b_intent_binding",
        );
        sameCommandDifferentIntent++;
      }
    }
  }
  return {
    index,
    sameCommandDifferentIntent,
    changedValues,
    decision:
      index === null
        ? null
        : {
            a: a.decisionSummaries[index],
            b: b.decisionSummaries[index],
            aSelected: ar.get(index)?.selected,
            bSelected: br.get(index)?.selected,
            referenceValues: ar.get(index)?.values,
            modelValues: br.get(index)?.values,
          },
  };
}
