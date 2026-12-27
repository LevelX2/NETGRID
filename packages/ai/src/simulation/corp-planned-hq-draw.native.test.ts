import assert from "node:assert/strict";
import { test } from "vitest";
import { createHash } from "node:crypto";
import {
  simulateAiGame,
  maestroPlanCompetition,
  explainCorpDecisions,
  type CorpStrategyBatch,
} from "../simulation";
import { deck } from "./corp-strategy-choice.test-support";
import { unconfirmedHqCover } from "./corp-planned-hq-draw";

// Synthetic development starts, with both seeds derived before the game.
function settings(n: 15 | 18 | 22) {
  const list = {
    15: "standard_classic_corp_remote_lab_deflection_2026_07_01",
    18: "standard_corp_universal_fast_advance",
    22: "standard_corp_trq10_a3_2",
  }[n];
  const matchId = "meister-c3-v1-0" + n;
  const seed = (purpose: string) =>
    createHash("sha256")
      .update(JSON.stringify([matchId, purpose]))
      .digest("hex");
  return {
    matchId,
    seed: seed("game"),
    simulationRngSeed: seed("ai"),
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    replayPolicy: "always",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    deckSnapshots: {
      corp: deck(list),
      runner: deck("standard_classic_runner_prep_economy_pressure_2026_07_01"),
    },
  } as const;
}
function sample(no: 15 | 18 | 22, on: boolean, limit = 5) {
  const frames: CorpStrategyBatch[] = [];
  const commands: {
    action: string;
    input: string;
    type: string;
    version: number;
  }[] = [];
  const game = simulateAiGame({
    ...settings(no),
    maxActions: limit,
    corpOrderTrial: on
      ? { ...maestroPlanCompetition, plannedHqDraw: true }
      : maestroPlanCompetition,
    corpDecisionDetails: true,
    corpStrategyCapture(b) {
      frames.push(b);
    },
    diagnosticAppliedActionCapture(d) {
      commands.push({
        action: d.legalAction.actionId,
        input: JSON.stringify(d.input),
        type: d.legalAction.type,
        version: d.stateBefore.stateVersion,
      });
    },
  });
  assert.deepEqual(game.errors, []);
  assert.equal(game.replayOk, true);
  assert.equal(frames.length, 1);
  const batch = frames[0]!;
  const c = batch.windows.find((w) => w.index === limit - 1)!.domain!.search
    .strategicChoice!;
  const d = explainCorpDecisions(batch).find(
    (w) => w.index === limit - 1,
  )!.decision!;
  assert.equal(d.competition!.reason, c.competition!.reason);
  assert.equal(commands.at(-1)!.action, c.bindings[c.selected]!.action);
  return { commands, c, d };
}

test("C3 retains the prior offer at a shared draw, with the original prices and no invented suffix", () => {
  const base = sample(18, false),
    trial = sample(18, true);
  assert.deepEqual(base.commands.slice(0, -1), trial.commands.slice(0, -1));
  assert.equal(base.commands.at(-1)!.input, trial.commands.at(-1)!.input);
  assert.equal(base.commands.at(-1)!.type, "gain_credit");
  assert.equal(trial.commands.at(-1)!.type, "play_operation");
  assert.equal(base.c.competition!.reason, "change");
  assert.equal(trial.c.competition!.reason, "unconfirmed_hq_cover");
  assert.deepEqual(trial.c.competition!.rows, base.c.competition!.rows);
  assert.deepEqual(trial.c.bindings, base.c.bindings);
  assert.equal(trial.c.selected, base.c.reference);
  assert.equal(trial.d.competition!.execution, null);
  const c = base.c;
  const ranked = {
    reason: "change",
    rows: c.competition!.rows!,
    leaders: [c.selected],
  };
  const entries = c.bindings.map((binding) => ({ binding }));
  assert(unconfirmedHqCover(ranked, c.reference, c.options, entries));
  const bound = entries.map(({ binding }, i) => ({
    binding: { ...binding, need: i === c.reference ? "bound" : binding.need },
  }));
  assert(!unconfirmedHqCover(ranked, c.reference, c.options, bound));
  const changed = c.options.map((o, i) =>
    i !== c.selected
      ? o
      : {
          ...o,
          forecast: { ...o.forecast, steps: o.forecast.steps.slice(0, 1) },
        },
  );
  assert(!unconfirmedHqCover(ranked, c.reference, changed, entries));
  const risk = ranked.rows.map((r) =>
    r.index !== c.reference
      ? r
      : { ...r, attack: { ...r.attack, maximum: r.attack.maximum + 1 } },
  );
  assert(
    !unconfirmedHqCover(
      { ...ranked, rows: risk },
      c.reference,
      c.options,
      entries,
    ),
  );
});

for (const [n, k] of [
  [15, 5],
  [22, 4],
] as const)
  test(
    "C3 keeps H on last-click credit or a projected installation " + n,
    () => {
      const base = sample(n, false, k + 1),
        trial = sample(n, true, k + 1);
      assert.equal(base.c.competition!.reason, "change");
      assert.equal(base.commands.at(-1)!.type, "gain_credit");
      assert.deepEqual(trial.commands, base.commands);
      assert.deepEqual(trial.c.competition, base.c.competition);
    },
  );

test("C3 cannot run with a partial H configuration", () => {
  assert.throws(
    () =>
      simulateAiGame({
        ...settings(18),
        maxActions: 1,
        corpOrderTrial: { mode: "plan_competition", plannedHqDraw: true },
        corpStrategyCapture() {},
      }),
    /corp_order:config/,
  );
});
