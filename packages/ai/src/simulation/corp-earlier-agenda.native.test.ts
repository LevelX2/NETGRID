import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "vitest";
import {
  simulateAiGame,
  maestroPlanCompetition,
  explainCorpDecisions,
  type CorpStrategyBatch,
} from "../simulation";
import { soleAgendaAtTarget } from "./corp-plan-competition";
import { deck } from "./corp-strategy-choice.test-support";

function settings() {
  const matchId = "meister-c3-v1-038";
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
      corp: deck("standard_corp_trq10_a3_2"),
      runner: deck("standard_runner_bit_denial_lock"),
    },
  } as const;
}

function sample(earlier: boolean) {
  const frames: CorpStrategyBatch[] = [];
  const commands: string[] = [];
  const game = simulateAiGame({
    ...settings(),
    maxActions: 133,
    corpOrderTrial: earlier
      ? { ...maestroPlanCompetition, earlierAgenda: true }
      : maestroPlanCompetition,
    corpDecisionDetails: true,
    corpStrategyCapture(b) {
      frames.push(b);
    },
    diagnosticAppliedActionCapture(d) {
      if (earlier && d.actionIndex === 132) {
        const { servers } = d.input.playerView;
        const card = servers
          .find((s) => s.id === "r2")
          ?.root.find((c) => c.instanceId === "c2hb");
        assert(card);
        assert(soleAgendaAtTarget(servers, servers, "c2hb", "r2"));
        assert(!soleAgendaAtTarget(servers, servers, "c2hb", "r1"));
        assert(!soleAgendaAtTarget(servers, servers, "c2hb", "new_remote"));
        assert(!soleAgendaAtTarget(servers, servers, "other", "r2"));
        assert(!soleAgendaAtTarget(servers, [], "c2hb", "r2"));
        const other = { id: "r3", root: [{ ...card, instanceId: "other" }] };
        assert(!soleAgendaAtTarget(servers, [...servers, other], "c2hb", "r2"));
      }
      commands.push(
        createHash("sha256")
          .update(JSON.stringify([d.input, d.application]))
          .digest("hex"),
      );
    },
  });
  assert.deepEqual(game.errors, []);
  assert.equal(game.replayOk, true);
  assert.equal(frames.length, 1);
  return {
    commands,
    windows: explainCorpDecisions(frames[0]!),
  };
}

test("D1a retains the original paths and prices the earlier install without borrowing the safer fort", () => {
  const base = sample(false),
    trial = sample(true);
  // The added ending changes the comparison at 120. Later turns no longer
  // have the same starting position, even when the action number matches.
  assert.deepEqual(trial.commands.slice(0, 120), base.commands.slice(0, 120));
  assert.notEqual(trial.commands[120], base.commands[120]);
  assert.equal(trial.commands.length, 133);
  for (const index of [120, 131]) {
    const w = trial.windows.find((w) => w.index === index)!;
    const d = w.decision!;
    assert.equal(w.clicks, 3);
    const extra = w.candidates.filter((c) => c.score?.additional);
    assert.equal(extra.length, 1);
    const h = extra[0]!;
    assert.equal(h.beforeScoreTrial?.feasible, false);
    assert.equal(
      h.beforeScoreTrial?.disposition,
      "corp_score_protection_required",
    );
    assert.equal(h.action, "cc.c2hb.r1.c2hb");
    const slot = d.options.find((o) => o.binding.action === h.action)!;
    const price = d.competition!.rows!.find((p) => p.index === slot.index)!;
    assert.equal(price.schedule?.kind, "next");
    assert.equal(price.schedule.access, 1);
    assert.equal(price.protected, false);
    assert.equal(price.contested?.funded, true);
    assert(
      price.endings?.every(
        (e) => e.path.length === 3 && e.path[0] === "install_card",
      ),
    );
    const rows = d.competition!.rows!;
    assert.equal(d.competition!.reason, "tie");
    assert.equal(d.selected, d.reference);
    assert.equal(w.execution.action, d.options[d.reference]!.binding.action);
    for (const other of rows.filter((p) => p !== price))
      assert(other.total > price.total);
    if (index === 131) {
      const protectedSite = d.options.find(
        (o) => o.binding.action === "cc.c2hb.r2.c2hb",
      )!;
      assert.equal(d.selected, protectedSite.index);
      const selected = rows.find((p) => p.index === protectedSite.index)!;
      assert.equal(selected.schedule?.access, 0);
      continue;
    }

    const old = base.windows.find((w) => w.index === index)!.decision!;
    assert.equal(old.competition!.reason, "change");
    assert.equal(d.options.length, old.options.length + 1);
    for (const o of old.options) {
      const retained = d.options.find(
        (x) => x.binding.action === o.binding.action,
      )!;
      assert.deepEqual(retained.binding, o.binding);
      const original = old.competition!.rows!.find((p) => p.index === o.index)!;
      const current = rows.find((p) => p.index === retained.index)!;
      for (const ending of original.endings!) {
        const same = current.endings!.find(
          (e) => e.path.join() === ending.path.join(),
        );
        assert.deepEqual(same, ending);
      }
      if (o.binding.action === "cb") {
        const newPath = current.endings!.find(
          (e) => e.path.join() === "gain_credit,install_card,install_card",
        );
        assert(newPath);
        assert.equal(newPath.schedule?.access, 0);
        assert.equal(newPath.total, current.total);
        assert(current.total > original.total);
        const previousBest = old.competition!.rows!.find(
          (p) => p.index === old.selected,
        )!;
        assert.equal(current.total, previousBest.total);
      } else {
        assert.equal(current.total, original.total);
      }
    }
  }
}, 120_000);

test("D1a requires H and cannot share its switch with the earlier draw experiment", () => {
  for (const trial of [
    { mode: "plan_competition", earlierAgenda: true },
    { ...maestroPlanCompetition, earlierAgenda: true, plannedHqDraw: true },
  ] as const)
    assert.throws(
      () =>
        simulateAiGame({
          ...settings(),
          maxActions: 1,
          corpOrderTrial: trial,
          corpStrategyCapture() {},
        }),
      /corp_order:config/,
    );
});
