import assert from "node:assert/strict";
import {
  createGameAfterSetup,
  getPlayerView,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { expect, test } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { createForecastQuote } from "../runtime/maestro-forecast";
import { bindPlanForecast } from "../runtime/maestro";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { assertAiInputIsSideSafe } from "./side-safe-input";

import {
  maestroPlanCompetition,
  prepareCorpDeck,
  simulateAiGame,
} from "../simulation";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import { projectCorpPosition } from "./corp-position-features";
import { createCorpStrategyRecorder } from "./corp-strategy-recorder";
import {
  preparePlanCompetition,
  soleAgendaAtTarget,
} from "./corp-plan-competition";
import { requireCorpDomain } from "./corp-ice-competition";
import { play, read, verifyReplay } from "./corp-fort.test-support";

import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { deck } from "./corp-strategy-choice.test-support";

const snapshot = deck("standard_corp_trq10_a3_2");
const runner = deck("standard_runner_bit_denial_lock");

// Isolate the two three-click comparisons. Free play now protects r1
// before installing the agenda, so it no longer visits these positions.
function position(protectedFort: boolean) {
  const initial = createGameAfterSetup({
    seed: "earlier-agenda",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  const state = play(initial, read(initial, "corp", "mandatory_draw"));
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(24)
    .withRunnerCredits(30)
    .withRezzedCorpIceOnServer("hq", 456)
    .withRezzedCorpIceOnServer("rd", 449)
    .withCorpIceOnServer("r1", 93)
    .withCorpCardInHq(494)
    .withCorpCardInHq(401);
  if (protectedFort) board.withCorpIceOnServer("r2", 459);
  else board.withCorpCardInHq(459);
  // The builder always addresses the first copy, already installed at r1.
  const second = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 93,
  );
  assert(second);
  state.corp.rd.splice(state.corp.rd.indexOf(second), 1);
  state.corp.hq.push(second);
  state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  expect(validateGameState(state).errors).toEqual([]);
  assert.equal(state.corp.clicks, 3);
  return state;
}

function sample(s: GameState, earlier: boolean) {
  releaseAiMatchRuntime(s.matchId);
  const recorder = createCorpStrategyRecorder(
    prepareCorpDeck(snapshot, "unlimited"),
    undefined,
    undefined,
    "plan_competition",
  );
  const index = s.stateVersion;
  try {
    const ranking: CorpRankingProbe = {};
    const input = buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
      corpRankingProbe: ranking,
      actionNumber: index,
      decisionId: `earlier-agenda:${index}`,
    });
    expect(assertAiInputIsSideSafe(input)).toBe(true);

    const probe: CorpAgendaProbe = {};

    const bound = bindPlanForecast(
      input,
      createForecastQuote(s, input, snapshot, true),
    );
    const request = recorder.beforeChoice(
      input,
      ranking,
      { probe, features: projectCorpPosition(input) },
      preparePlanCompetition(
        bound.forecast,
        bound.review(false, maestroPlanCompetition.developmentDiscount),
        {
          ...maestroPlanCompetition,
          ...(earlier ? { earlierAgenda: true as const } : {}),
        },
      ),
    )!;
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(s, "corp"),
      corpAgendaProbe: probe,
      corpStrategyRequest: request,
    });
    const domain = requireCorpDomain(probe.strategy!);
    const choice = domain.search.strategicChoice!;

    const receipt = validateCompetitionPriceReceipt(choice);
    assert(receipt.rows);
    assert.equal(choice.bindings[choice.selected]!.action, decision.actionId);
    const action = getLegalActions(s, "corp").find(
      (a) => a.actionId === decision.actionId,
    )!;
    const end = play(s, action);
    verifyReplay(s, end);
    return {
      choice,
      reason: receipt.reason,
      rows: receipt.rows,
      action,
      end,
      heads: request.observation!.heads,
    };
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
}

function compare(state: GameState) {
  const agenda = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 401,
  );
  assert(agenda);
  const exposed = read(state, "corp", "install_card", agenda, "r1");
  const trial = sample(state, true);
  const { choice, rows, heads } = trial;
  const added = choice.bindings.filter((b) => b.additionalScore);
  assert.equal(added.length, 1);
  assert.equal(added[0]!.action, exposed.actionId);
  const extra = heads.filter(
    (h) => h.stage === "additional" && h.beforeScoreTrial,
  );
  assert.equal(extra.length, 1);
  expect(extra[0]).toMatchObject({
    action: exposed.actionId,
    executor: "corp.score_agenda",
    beforeScoreTrial: {
      agenda,
      fort: "r1",
      feasible: false,
      disposition: "corp_score_protection_required",
    },
  });
  const price = rows.find(
    (p) => p.index === choice.bindings.indexOf(added[0]!),
  )!;
  assert.equal(price.schedule?.kind, "next");
  assert.equal(price.schedule.access, 1);
  assert.equal(price.protected, false);
  assert.equal(price.contested?.funded, true);
  assert(price.endings?.length);
  assert(
    price.endings.every(
      (e) => e.path.length === 3 && e.path[0] === "install_card",
    ),
  );
  assert.equal(trial.reason, "tie");
  assert.equal(choice.selected, choice.reference);
  for (const other of rows.filter((p) => p !== price))
    assert(other.total > price.total);
  return { ...trial, agenda };
}

test("D1a retains the original paths and prices the earlier install without borrowing the safer fort", () => {
  const state = position(false);
  const base = sample(state, false);
  const trial = compare(state);
  assert.notEqual(trial.action.actionId, base.action.actionId);
  assert.equal(base.reason, "change");
  assert.equal(trial.choice.bindings.length, base.choice.bindings.length + 1);
  const credit = read(state, "corp", "gain_credit");
  assert(base.choice.bindings.some((b) => b.action === credit.actionId));
  assert.equal(base.action.payload?.placement, "ice");
  assert.equal(trial.action.payload?.placement, "ice");
  for (const [index, binding] of base.choice.bindings.entries()) {
    const retained = trial.choice.bindings.findIndex(
      (b) => b.action === binding.action,
    );
    assert.deepEqual(trial.choice.bindings[retained], binding);
    const original = base.rows.find((p) => p.index === index)!;
    const current = trial.rows.find((p) => p.index === retained)!;
    assert(original.endings?.length);
    for (const ending of original.endings) {
      const same = current.endings!.find(
        (e) => e.path.join() === ending.path.join(),
      );
      assert.deepEqual(same, ending);
    }
    if (binding.action === credit.actionId) {
      const newPath = current.endings!.find(
        (e) => e.path.join() === "gain_credit,install_card,install_card",
      );
      assert(newPath);
      assert.equal(newPath.schedule?.access, 0);
      assert.equal(newPath.total, current.total);
      assert(current.total > original.total);
      const previousBest = base.rows.find(
        (p) => p.index === base.choice.selected,
      )!;
      assert.equal(current.total, previousBest.total);
    } else assert.equal(current.total, original.total);
  }
});

test("D1a assigns the protected price only to the physical agenda installed in r2", () => {
  const state = position(true);
  const { agenda, choice, rows, action, end } = compare(state);
  const protectedSite = read(state, "corp", "install_card", agenda, "r2");
  assert.equal(action.actionId, protectedSite.actionId);
  assert.equal(
    rows.find((p) => p.index === choice.selected)!.schedule?.access,
    0,
  );
  const before = getPlayerView(state, "corp").servers;
  const servers = getPlayerView(end, "corp").servers;
  const card = servers
    .find((s) => s.id === "r2")
    ?.root.find((c) => c.instanceId === agenda);
  assert(card);
  assert(soleAgendaAtTarget(before, servers, agenda, "r2"));
  assert(!soleAgendaAtTarget(before, servers, agenda, "r1"));
  assert(!soleAgendaAtTarget(before, servers, agenda, "new_remote"));
  assert(!soleAgendaAtTarget(before, servers, "other", "r2"));
  assert(!soleAgendaAtTarget(before, [], agenda, "r2"));
  const other = { id: "r3", root: [{ ...card, instanceId: "other" }] };
  assert(!soleAgendaAtTarget(before, [...servers, other], agenda, "r2"));
});

test("D1a requires H and cannot share its switch with the earlier draw experiment", () => {
  for (const trial of [
    { mode: "plan_competition", earlierAgenda: true },
    { ...maestroPlanCompetition, earlierAgenda: true, plannedHqDraw: true },
  ] as const)
    assert.throws(
      () =>
        simulateAiGame({
          seed: "earlier-agenda",
          rulesFormatId: "unlimited",
          corpDifficulty: "hard",
          runnerDifficulty: "hard",
          deckSnapshots: { corp: snapshot, runner },
          maxActions: 1,
          corpOrderTrial: trial,
          corpStrategyCapture() {},
        }),
      /corp_order:config/,
    );
});
