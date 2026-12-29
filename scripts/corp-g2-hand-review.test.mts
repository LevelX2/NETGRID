import assert from "node:assert/strict";
import { test } from "node:test";
import {
  simulateAiGame,
  explainCorpDecisions,
  type CorpStrategyBatch,
} from "../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../packages/ai/src/simulation/ai-simulation-config";
import { hashState } from "../packages/engine/src/index";
import { prepare } from "./corp-paired-decks.mts";
import { reviewHand } from "./lib/corp-hand-review.mts";
import { reviewDevelopment } from "./lib/corp-development-review.mts";

function firstPosition(seed: string) {
  const frames: Capture[] = [];
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    replayPolicy: "always",
    seed,
    simulationRngSeed: seed + ":sim-rng",
    matchId: seed,
    agendaPointsToWin: 7,
    maxActions: 5,
    rulesFormatId: "unlimited",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    deckSnapshots: {
      corp: prepare("standard_corp_universal_fast_advance").snapshot,
      runner: prepare("standard_runner_ice_destruction_runner").snapshot,
    },
    corpStrategyExperiment: { mode: "observe", explainDecisions: true },
    corpStrategyCapture: (b) => batches.push(b),
    diagnosticAppliedActionCapture: (d) => frames.push(d),
  });
  assert(game.replayOk && game.errors.length === 0 && batches.length === 1);
  const w = explainCorpDecisions(batches[0]!)[0]!;
  const initial = frames[0]!.stateBefore;
  const frame = frames[w.index]!;
  return { initial, frame, w };
}

test("the development audit distinguishes immediate timing from a later conditional score", () => {
  const { initial, frame, w } = firstPosition("corp-development-audit");
  const before = hashState(frame.stateBefore);
  const result = reviewDevelopment(initial, frame, w);
  assert.equal(result.before, before);
  assert.equal(hashState(frame.stateBefore), before);
  assert.equal(result.rows.length, 2);
  assert.deepEqual(
    result.rows.map((row) =>
      row.steps.map((s) => {
        assert(s.exit.risk);
        return s.exit.reserve;
      }),
    ),
    [
      [null, 3, 1],
      [3, 1, 0],
    ],
  );
  for (const row of result.rows) {
    const q = row.quote;
    assert(q.complete && q.outcome.kind === "conditional_next_corp_turn");
    const last = row.steps.at(-1)!;
    assert.equal(last.credits, q.after.credits);
    assert.equal(last.markers, q.after.advancement);
    assert.equal(last.points, q.before.agendaPoints);
    assert(last.exit.risk);
    assert.equal(last.exit.reserve, q.outcome.minimumOpeningCredits);
    assert.deepEqual(
      row.steps.map((x) => x.type),
      ["install_card", "advance_card", "advance_card"],
    );
    for (const step of row.steps) {
      const e = step.exit;
      assert(e.risk && e.hash && e.continuation);
      assert.equal(e.continuation.agendaCardId, q.agendaCardId);
      assert.equal(e.continuation.serverId, q.serverId);
      assert.equal(e.risk.risk.stateVersion, step.version + 1);
      assert.equal(e.withReserve !== null, e.continuation.complete);
      const trace = (e.withReserve ?? e.risk).agendaWindow;
      assert.equal(trace.from, w.version);
      assert.equal(trace.version, step.version + 1);
      assert.equal(trace.sites.length, 1);
      const site = trace.sites[0]!;
      assert.equal(site.source, q.agendaCardId);
      assert.equal(site.server, q.serverId);
      assert.equal(site.publicFace, false);
      assert.equal(site.prior, null);
      assert.equal(site.markers, step.markers);
      assert.equal(site.firstMarker, step.type === "advance_card");
      if (e.continuation.complete) {
        assert.deepEqual(site.timing, {
          remaining: e.continuation.remainingAdvancementCounters,
          minimum: e.reserve,
          terminal: e.continuation.terminalScore,
        });
      } else {
        assert.equal(site.timing, e.continuation.reason);
      }
      const risk = (e.withReserve ?? e.risk).risk;
      if (risk.knowledge === "known")
        assert.deepEqual(
          site.access,
          risk.servers.find((s) => s.serverId === q.serverId)!
            .accessProbability,
        );
      else {
        assert.equal(site.access, null);
        assert.equal(trace.unresolved, risk.reason);
      }
    }
  }
  const first = result.rows[0]!.steps[0]!.exit;
  assert(first.risk && first.continuation && !first.continuation.complete);
  assert.equal(first.continuation.reason, "not_completable_next_corp_turn");
  assert.throws(
    () => reviewDevelopment(initial, frame, { ...w, index: w.index + 1 }),
    /window_binding/,
  );
  const changed = structuredClone(frame);
  const a = changed.input.legalActions.find(
    (a) => a.actionId === result.rows[0]!.action,
  )!;
  a.corpScoreDevelopmentQuote = result.rows[1]!.quote;
  assert.throws(() => reviewDevelopment(initial, changed, w), /stale_quote/);
});

test("the private HQ audit verifies each direct alternative on the same board", () => {
  const { initial, frame, w } = firstPosition("corp-hand-audit");
  assert.equal(reviewDevelopment(initial, frame, w).rows.length, 0);
  const before = hashState(frame.stateBefore);
  const review = reviewHand(initial, frame, w);
  assert.equal(hashState(frame.stateBefore), before);
  assert.equal(review.before, before);
  assert.equal(
    review.releases,
    review.rows.filter((r) => r.projectedDelta !== null && r.projectedDelta < 0)
      .length,
  );
  const hq = new Set(
    frame.input.playerView.own.gripOrHq.map((c) => c.instanceId),
  );
  assert.deepEqual(
    review.rows.map((r) => r.action).sort(),
    frame.input.legalActions
      .filter(
        (a) =>
          hq.has(a.source) ||
          a.type === "draw_card" ||
          a.type === "end_turn" ||
          a.type === "gain_credit",
      )
      .map((a) => a.actionId)
      .sort(),
  );
  const chosen = review.rows.filter((r) => r.actual);
  assert.equal(chosen.length, 1);
  assert.equal(chosen[0]!.effect?.hash, w.execution.hash);
  for (const [type, delta] of [
    ["gain_credit", 0],
    ["draw_card", 1],
    ["end_turn", 0],
  ] as const) {
    const id = frame.input.legalActions.find((a) => a.type === type)!.actionId;
    const r = review.rows.find((row) => row.action === id)!;
    assert.equal(r.effect?.delta, delta);
    if (type === "draw_card") {
      assert.equal(r.effect?.added, 1);
      assert.equal(r.source, null);
    }
  }
  const uses = review.rows.filter((r) => r.source && r.effect?.sourceLeft);
  assert(uses.length > 0 && uses.some((r) => r.effect?.delta === -1));
  assert(new Set(uses.map((r) => r.source)).size < uses.length);
  assert.throws(
    () => reviewHand(initial, frame, { ...w, version: w.version + 1 }),
    /window_binding/,
  );
  const hand = w.observation.hand!;
  const distorted = {
    ...hand,
    projections: [
      ...hand.projections,
      { action: "unknown", source: "unknown", delta: 0 },
    ],
  };
  assert.throws(
    () =>
      reviewHand(initial, frame, {
        ...w,
        observation: { ...w.observation, hand: distorted },
      }),
    /projection_binding/,
  );
  assert.throws(
    () =>
      reviewHand(initial, frame, {
        ...w,
        observation: { ...w.observation, legal: w.observation.legal.slice(1) },
      }),
    /observed_actions/,
  );
});
