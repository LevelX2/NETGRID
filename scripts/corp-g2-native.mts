import assert from "node:assert/strict";
import { hashState, replayEvents } from "../packages/engine/src/index";
import { agendaPoints } from "../packages/engine/src/game/win-conditions";
import type { GameEvent, GameState } from "../packages/shared/src/index";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
  type CorpStrategicInput,
} from "../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture } from "../packages/ai/src/simulation/ai-simulation-config";
import { hash, prepare, maxActions } from "./corp-paired-decks.mts";
import { reference } from "./corp-paired-native.mts";
import { complete } from "./corp-paired-model.mts";
import { neutral } from "./corp-paired-evaluation-v2-native.mts";
import { extractG2Vector } from "./corp-g2-fit.mts";
import {
  compactAppliedEvidence,
  historicalSelection,
  observeComparedOffers,
  observeFirstTurn,
  observeFollowThrough,
  observeChosenAdditionalIce,
  type AppliedEvidence,
} from "./corp-g2-observation.mts";

export const G2_REFERENCE = {
  ...reference,
  defenseVariants: true,
} as const satisfies Omit<
  Extract<CorpStrategyExperiment, { mode: "evaluate" }>,
  "evaluate"
>;
export type G2Start = {
  id: string;
  phase: string;
  corp: string;
  runner: string;
  corpFamily: string;
  runnerFamily: string;
  seed: string;
  simulationRngSeed: string;
  alternatives: number;
  block: number;
  sampling?: "seeded" | "prioritized";
  preference?: string;
};
type Offer = CorpStrategicInput["alternatives"][number];
type Receipt = NonNullable<
  NonNullable<
    CorpStrategyBatch["windows"][number]["domain"]
  >["search"]["strategicChoice"]
>;
export type ActionProof = {
  index: number;
  command: string;
  input: string;
  legal: string;
  randomness: string;
  history: string;
  stateBefore: string;
  after: string;
  actionId: string;
  direct: boolean;
  side: "corp" | "runner";
  type: string;
  turn: number;
  pointsBefore: { corp: number; runner: number };
  pointsAfter: { corp: number; runner: number };
};
export type Target = {
  index: number;
  baseline: number;
  alternative: number;
  actionId: string;
  input: string;
  role: string;
  site: string | null;
  tier: number;
  rank: string;
  effectiveProtection: boolean;
  reachablePoints: number;
  runnerSix: boolean;
};
export type Scores = (
  x: CorpStrategicInput,
  scores: readonly number[],
) => readonly number[];
type Call = {
  input: string;
  options: string;
  runnerPoints: number;
  corpPoints: number;
  scores: readonly number[];
  used: readonly number[];
  vectors: readonly (readonly number[] | null)[];
  elapsedMs: number;
  corpCredits: number;
  corpClicks: number;
};

function proof(d: AiSimulationAppliedActionCapture): ActionProof {
  assert(assertAiInputIsSideSafe(d.input), "g2:unsafe_actor_input");
  assert(
    !d.decision.fallbackUsed && !d.decision.timeoutUsed,
    "g2:fallback_or_timeout",
  );
  assert.equal(d.actionIndex, d.input.actionNumber, "g2:action_index");
  assert(
    d.input.legalActions.some((a) => a.actionId === d.legalAction.actionId),
    "g2:illegal_action",
  );
  const s = d.stateBefore,
    t = d.stateAfter;
  const before =
    d.side === "corp"
      ? {
          corp: d.input.playerView.own.agendaPoints,
          runner: d.input.playerView.opponent.agendaPoints,
        }
      : {
          corp: d.input.playerView.opponent.agendaPoints,
          runner: d.input.playerView.own.agendaPoints,
        };
  return {
    index: d.actionIndex,
    command: hash([d.application.kind, d.application.command]),
    input: hash(d.input),
    legal: hash(d.input.legalActions),
    randomness: hash([
      s.randomCounter,
      s.randomDrawRecords,
      t.randomCounter,
      t.randomDrawRecords,
      d.application.kind === "direct" ? null : d.application.receipt,
    ]),
    history: hash([s.eventLog.length, t.eventLog.slice(s.eventLog.length)]),
    stateBefore: hashState(s),
    after: hashState(t),
    actionId: d.legalAction.actionId,
    direct: d.application.kind === "direct",
    side: d.side,
    type: d.legalAction.type,
    turn: s.turnSerial ?? 0,
    pointsBefore: before,
    pointsAfter: {
      corp: agendaPoints(t, "corp"),
      runner: agendaPoints(t, "runner"),
    },
  };
}

export function playG2(
  start: G2Start,
  lane: "A" | "B" | "T" | "C" | "C0",
  target?: Target,
  model?: Scores,
  extract = extractG2Vector,
) {
  assert((lane === "T") === Boolean(target), "g2:intervention_mode");
  assert((lane === "C" || lane === "C0") === Boolean(model), "g2:model_mode");
  const t0 = performance.now(),
    calls: Record<string, Call> = {},
    actions: ActionProof[] = [];
  const snapshots = {
    corp: prepare(start.corp).snapshot,
    runner: prepare(start.runner).snapshot,
  };
  let batch: CorpStrategyBatch | undefined, initial: GameState | undefined;
  const events: GameEvent[] = [];
  const applied: AppliedEvidence[] = [];
  const g = simulateAiGame({
    seed: start.seed,
    simulationRngSeed: start.simulationRngSeed,
    matchId: start.id,
    maxActions,
    agendaPointsToWin: 7,
    rulesFormatId: "unlimited",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    deckSnapshots: snapshots,
    ...(lane === "A"
      ? {}
      : {
          corpStrategyCapture(b: CorpStrategyBatch) {
            assert(!batch, "g2:duplicate_confirmed_batch");
            batch = b;
          },
          corpStrategyExperiment: {
            ...G2_REFERENCE,
            evaluate(x: CorpStrategicInput) {
              const index = actions.length;
              assert(!calls[index], "g2:evaluator_index");
              const when = performance.now(),
                scores = evaluateDeterministicCorpStrategy(x);
              const input = hash(x);
              let used: readonly number[] = scores;
              if (target?.index === index) {
                assert.equal(input, target.input, "g2:target_input");
                assert(
                  complete(x.alternatives[target.alternative]!),
                  "g2:incomplete_target",
                );
                used = scores.map((n, j) =>
                  j === target.alternative ? Math.max(...scores) + 1000 : n,
                );
              } else if (model) used = model(x, scores);
              assert(
                scores.length === x.alternatives.length &&
                  scores.every(Number.isFinite) &&
                  used.length === scores.length &&
                  used.every(Number.isFinite),
                "g2:invalid_scores",
              );
              if (lane === "C0")
                assert.deepEqual(used, scores, "g2:zero_influence_values");
              calls[index] = {
                input,
                options: hash(x.alternatives),
                runnerPoints: x.context.position.runnerPoints,
                corpPoints: x.context.position.corpPoints,
                scores,
                used,
                vectors: x.alternatives.map((_, i) => extract(x, i)),
                elapsedMs: performance.now() - when,
                corpCredits: x.context.position.corpCredits,
                corpClicks: x.context.position.clicks,
              };
              return used;
            },
          } satisfies CorpStrategyExperiment,
        }),
    diagnosticAppliedActionCapture(d) {
      assert.equal(actions.length, d.actionIndex, "g2:action_gap");
      if (!initial) initial = d.stateBefore;
      actions.push(proof(d));
      applied.push(compactAppliedEvidence(d));
      events.push(
        ...d.stateAfter.eventLog.slice(d.stateBefore.eventLog.length),
      );
    },
  });
  assert(g.replayOk !== false && !g.replayErrors.length, "g2:replay");
  assert.equal(g.actions, actions.length, "g2:missing_action_proof");
  assert.equal(
    g.finalStateHash,
    actions.at(-1)?.after ?? g.finalStateHash,
    "g2:final_hash",
  );
  for (const [i, a] of actions.entries()) {
    assert.equal(
      a.after,
      g.actionSequence[i]?.stateHashAfter,
      "g2:action_hash",
    );
    if (i)
      assert.equal(
        a.stateBefore,
        actions[i - 1]?.after,
        "g2:broken_hash_chain",
      );
  }
  if (lane !== "A") {
    assert(batch, "g2:no_confirmed_portfolio_batch");
    const s = (batch as CorpStrategyBatch).study.source;
    assert.equal(s.seed, start.seed);
    assert.equal(s.simulationRngSeed, start.simulationRngSeed);
    assert.equal(s.runnerDeckHash, snapshots.runner.deckHash);
    assert.equal(s.corpDeckHash, snapshots.corp.deckHash);
    assert.equal(s.agendaPointsToWin, 7);
    assert.equal(s.formatId, "unlimited");
  }
  const b = batch as CorpStrategyBatch | undefined;
  const receipts: Record<string, Receipt | null> = {};
  const kinds: Record<string, string> = {};
  for (const w of b?.windows ?? []) {
    receipts[w.index] = w.domain?.search.strategicChoice ?? null;
    kinds[w.index] = w.kind;
  }
  for (const [i, c] of Object.entries(calls)) {
    const r = receipts[i];
    assert(
      r &&
        !r.block &&
        r.values &&
        Number.isInteger(r.selected) &&
        r.options[r.selected],
      "g2:missing_offer_receipt",
    );
    assert.equal(hash(r.options), c.options, "g2:ordered_offers");
    assert.deepEqual(r.values, c.used, "g2:score_witness");
    assert.equal(
      r.bindings[r.selected]?.action,
      actions[Number(i)]?.actionId,
      "g2:chosen_binding",
    );
  }
  const measurements = (b?.windows ?? []).flatMap((w) => {
    const r = receipts[w.index];
    if (!r) return [];
    return [
      {
        index: w.index,
        offers: observeComparedOffers(r, w.planOffers?.bindings ?? null, true),
        firstTurn: observeFirstTurn(
          applied,
          w.index,
          w.kind === "plan" && !r.block,
        ),
        continuation: observeFollowThrough(w.index, b?.positionReviews),
        additionalIce:
          !r.block && !!r.values
            ? observeChosenAdditionalIce(w, r, applied)
            : null,
      },
    ];
  });
  const historical = historicalSelection(
    b?.windows ?? [],
    new Map(Object.entries(calls).map(([i, c]) => [Number(i), c])),
    actions,
    new Set(
      b?.positionReviews?.filter((r) => r.matched).map((r) => r.index) ?? [],
    ),
  );
  const winner = g.winner === "corp" || g.winner === "runner" ? g.winner : null;
  return {
    lane,
    start,
    deckHashes: {
      corp: snapshots.corp.deckHash,
      runner: snapshots.runner.deckHash,
    },
    calls,
    actions,
    applied,
    historical,
    measurements,
    receipts,
    kinds,
    matchedReviews: (b?.positionReviews ?? [])
      .filter((r) => r.matched)
      .map((r) => r.index),
    reviews: b?.positionReviews ?? [],
    replay: { initial, events },
    result: {
      winner,
      reason: g.gameEndReason ?? null,
      termination: g.terminationKind,
      replayOk: g.replayOk,
      finalStateHash: g.finalStateHash,
      actions: g.actions,
      turns: g.turns,
      points: g.finalAgendaPoints,
      runtimeFailures: g.runtimeFailures,
      errors: g.errors,
      seconds: (performance.now() - t0) / 1000,
      maxRssKiB: process.resourceUsage().maxRSS,
      modelWindows: Object.values(calls).filter((c) =>
        c.vectors.every((v) => v !== null),
      ).length,
      incompleteWindows: Object.values(calls).filter((c) =>
        c.vectors.some((v) => v === null),
      ).length,
    },
  };
}
export type G2Game = ReturnType<typeof playG2>;

export function validateRestoredReplay(g: G2Game) {
  if (!g.replay.initial) {
    assert.equal(g.actions.length, 0, "g2:missing_initial_replay");
    return;
  }
  const replay = replayEvents(g.replay.initial, g.replay.events);
  assert(
    replay.ok && replay.actualFinalStateHash === g.result.finalStateHash,
    "g2:restore_replay",
  );
}

const priority = new Set(["score", "defense", "economy"]);
export function selectG2(g: G2Game) {
  const targets: Target[] = [],
    excluded: Record<string, number> = {};
  const skip = (reason: string) => {
    excluded[reason] = (excluded[reason] ?? 0) + 1;
  };
  for (const [key, r] of Object.entries(g.receipts)) {
    const index = Number(key),
      x = g.calls[index],
      a = g.actions[index];
    if (!r || !x || r.block || !r.values) {
      skip(r?.block ?? "no_free_comparison");
      continue;
    }
    if (
      g.kinds[index] !== "plan" ||
      !a?.direct ||
      g.matchedReviews.includes(index)
    ) {
      skip("binding");
      continue;
    }
    assert.equal(
      r.bindings[r.selected]?.action,
      a.actionId,
      "g2:reference_binding",
    );
    const incumbent = r.options[r.selected]!;
    if (!complete(incumbent)) {
      skip("incomplete_incumbent");
      continue;
    }
    for (const [j, o] of r.options.entries()) {
      if (j === r.selected) continue;
      if (r.bindings[j]?.action === a.actionId) {
        skip("same_command");
        continue;
      }
      if (!complete(o)) {
        skip("incomplete_alternative");
        continue;
      }
      const runnerSix = x.runnerPoints === 6;
      const before = o.outlook?.before.attack,
        after = o.outlook?.after.attack;
      const effectiveProtection =
        o.provider === "defense" &&
        !!before &&
        !!after &&
        (after.maximum < before.maximum ||
          (before.terminal && !after.terminal));
      const reachablePoints = o.outlook!.after.points - x.corpPoints;
      const preferred =
        priority.has(o.role) &&
        priority.has(incumbent.role) &&
        o.role !== incumbent.role;
      const roles = [o.role, incumbent.role];
      const nativePreference =
        g.start.preference === "economy-defense"
          ? roles.includes("economy") && roles.includes("defense")
          : g.start.preference === "score-economy-defense"
            ? roles.includes("score") &&
              (roles.includes("economy") || roles.includes("defense"))
            : g.start.preference === "thin-credits"
              ? x.corpCredits <= 3
              : g.start.preference === "last-score-window"
                ? x.corpClicks <= 1 && roles.includes("score")
                : g.start.preference === "runner-5-or-6"
                  ? x.runnerPoints >= 5
                  : g.start.preference === "fort-hand-rare"
                    ? roles.some((role) =>
                        [
                          "remote",
                          "hand",
                          "ambush",
                          "purge",
                          "punish",
                        ].includes(role),
                      )
                    : false;
      const historicalTier =
        runnerSix && effectiveProtection
          ? 0
          : preferred
            ? 1
            : o.role !== incumbent.role
              ? 2
              : 3;
      targets.push({
        index,
        baseline: r.selected,
        alternative: j,
        actionId: r.bindings[j]!.action,
        input: x.input,
        role: o.role,
        site: o.site ?? null,
        tier:
          g.start.sampling === "seeded"
            ? 0
            : historicalTier + (nativePreference ? 0 : 4),
        rank: hash([g.start.seed, "g2-selection-v1", index, j]),
        effectiveProtection,
        reachablePoints,
        runnerSix,
      });
    }
  }
  targets.sort((a, b) => a.tier - b.tier || a.rank.localeCompare(b.rank, "en"));
  const first = targets[0],
    selected = first ? [first] : [];
  if (first && g.start.alternatives > 1) {
    const more = targets
      .filter((t) => t.index === first.index && t.actionId !== first.actionId)
      .sort(
        (a, b) =>
          Number(a.role === first.role) - Number(b.role === first.role) ||
          Number(a.site === first.site) - Number(b.site === first.site) ||
          a.rank.localeCompare(b.rank, "en"),
      );
    if (more[0]) selected.push(more[0]);
  }
  return {
    selected,
    eligible: targets.length,
    eligibleDecisions: new Set(targets.map((t) => t.index)).size,
    sixPointProtection: targets.filter(
      (t) => t.runnerSix && t.effectiveProtection,
    ).length,
    reachableScore: targets.filter((t) => t.reachablePoints > 0).length,
    excluded,
  };
}

const same = (a: unknown, b: unknown, code: string) =>
  assert.equal(hash(a), hash(b), code);
const evidence = (x: Call | undefined) =>
  x
    ? {
        options: x.options,
        input: x.input,
        vectors: x.vectors,
        scores: x.scores,
      }
    : null;
export function compareG2(a: G2Game, b: G2Game, target?: Target) {
  same(a.start, b.start, "g2:origin");
  same(a.deckHashes, b.deckHashes, "g2:decks");
  const end = Math.min(a.actions.length, b.actions.length);
  let split: number | null = null,
    intents = 0,
    scoreChanges = 0;
  for (let i = 0; i < end; i++)
    if (a.actions[i]!.command !== b.actions[i]!.command) {
      split = i;
      break;
    }
  if (split === null)
    assert.equal(
      a.actions.length,
      b.actions.length,
      "g2:unchanged_commands_changed_duration",
    );
  const comparable = a.lane !== "A" && b.lane !== "A";
  for (let i = 0; i < (split === null ? end : split + 1); i++) {
    const aa = a.actions[i]!,
      bb = b.actions[i]!;
    if (i === split) {
      same(
        [aa.stateBefore, aa.input, aa.legal],
        [bb.stateBefore, bb.input, bb.legal],
        "g2:split_input",
      );
    } else same(aa, bb, "g2:prefix");
    if (comparable) {
      const x = a.receipts[i] ?? null,
        y = b.receipts[i] ?? null;
      same(neutral(x), neutral(y), "g2:ordered_offers_and_bindings");
      same(
        evidence(a.calls[i]),
        evidence(b.calls[i]),
        "g2:visible_evaluator_input",
      );
      if (i === split)
        assert(x && y && a.calls[i] && b.calls[i], "g2:nonfree_difference");
      if (x && y) {
        if (hash(x.values) !== hash(y.values)) scoreChanges++;
        if (i !== split && x.selected !== y.selected) {
          assert.equal(
            x.bindings[x.selected]?.action,
            aa.actionId,
            "g2:reference_intent",
          );
          assert.equal(
            y.bindings[y.selected]?.action,
            bb.actionId,
            "g2:other_intent",
          );
          intents++;
        }
      }
    }
  }
  if (b.lane === "C0")
    assert(
      split === null && intents === 0 && scoreChanges === 0,
      "g2:nonidentical_zero_control",
    );
  if (target) {
    if (split !== target.index) {
      assert(
        split === null || split > target.index,
        "g2:unexpected_early_intervention",
      );
      return {
        valid: false,
        reason: "intervention_not_applied",
        split,
        intents,
        scoreChanges,
      } as const;
    }
    const bAction = b.actions[split]!;
    assert(
      bAction.direct && bAction.actionId === target.actionId,
      "g2:unexpected_intervention_command",
    );
  }
  if (!a.result.winner || !b.result.winner)
    return {
      valid: false,
      reason: "nonterminal",
      split,
      intents,
      scoreChanges,
    } as const;
  const label = (Number(b.result.winner === "corp") -
    Number(a.result.winner === "corp")) as -1 | 0 | 1;
  return {
    valid: true,
    split,
    intents,
    scoreChanges,
    label,
    choice:
      split === null
        ? null
        : {
            a: a.actions[split],
            b: b.actions[split],
            aSelected: a.receipts[split]?.selected ?? null,
            bSelected: b.receipts[split]?.selected ?? null,
          },
  } as const;
}
