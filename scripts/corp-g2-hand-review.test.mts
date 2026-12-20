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

test("the private HQ audit verifies each direct alternative on the same board", () => {
  const seed = "corp-hand-audit";
  const frames: Capture[] = [];
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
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
  const before = hashState(frame.stateBefore);
  const review = reviewHand(initial, frame, w);
  assert.equal(hashState(frame.stateBefore), before);
  assert.equal(review.before, before);
  assert.equal(
    review.releases,
    review.rows.filter((r) => r.projectedDelta !== null && r.projectedDelta < 0)
      .length,
  );
  assert.equal(
    new Set(review.rows.map((r) => r.action)).size,
    review.rows.length,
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
