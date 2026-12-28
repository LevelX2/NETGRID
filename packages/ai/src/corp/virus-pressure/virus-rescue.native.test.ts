import { afterEach, expect, it } from "vitest";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
} from "@netgrid/decks";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  playerRuleQueries,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  installRunnerResourceForTest,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildCorpVirusPressureSignals } from "./virus-pressure-signals";
import { sanitizeCorpVirusRemovals } from "../../input-dto/corp-virus-removals";
import { RUNTIME_CARDS } from "../../ai-hints";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { createMaestroQuote } from "../../runtime/maestro-forecast";
import { maestroDecisionOptions } from "../../runtime/maestro";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { standardSnapshot } from "../../simulation/rd-express.test-support";

const matchId = "virus-pressure-timing";
const profile = classicFormatProfile("unlimited");
const ids = [
  402, 425, 461, 491, 522, 684, 29, 1172, 1031, 493, 514, 519, 513, 496, 404,
];
const deck = createDeckSnapshot(
  {
    ...standardSnapshot("standard_corp_original_speed_v10"),
    deckId: matchId,
    createdAt: "2026-12-19",
    updatedAt: "2026-12-19",
    cards: ids.map((cardId) => ({ cardId, quantity: 3 })),
  },
  { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
  { snapshotId: matchId, rulesBaselineId: profile.rulesBaselineIds[0]! },
);
const runner = buildEngineDeck(standardSnapshot("standard_runner_rd_express"));
const runnerDeck = {
  ...runner,
  cards: [...runner.cards, { id: 367, quantity: 1 }],
};
afterEach(() => releaseAiMatchRuntime(matchId));

function board({
  credits = 3,
  clicks = 1,
  cards = 1,
  counters = 1,
  source = true,
  replacement = false,
  progress = 3,
  pairs = 0,
  win = false,
  cache = true,
} = {}) {
  expect(deck.validation.errors).toEqual([]);
  const state = apply(
    createGameAfterSetup({
      seed: "meister-virus-08",
      matchId,
      rulesFormatId: "unlimited",
      traceRulesProfile: "classic_blind",
      corpDeck: buildEngineDeck(deck),
      runnerDeck,
      agendaPointsToWin: win ? 3 : 7,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRezzedCorpIceOnServer("rd", 461)
    .withCorpRemoteRoot("r1", 402, progress)
    .withRezzedCorpIceOnServer("r1", 491);
  if (source)
    b.withCorpRemoteRoot("rd", 1172, 0, { rezzed: true, faceup: true });
  if (replacement)
    b.withCorpRemoteRoot("r2", 29, 0, { rezzed: true, faceup: true });
  if (cache) installRunnerResourceForTest(state, 367);
  if (counters)
    state.purgeableRunnerVirusCounters = { corp: { skivviss: counters } };
  if (pairs) state.serverAgendaCostCountersByServer = { r1: pairs };
  state.corp.clicks = clicks;
  for (const id of state.corp.rd.splice(cards)) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.cardInstances[id]!.faceup = false;
  }
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function decisionInput(s: GameState) {
  expect(validateGameState(s).ok).toBe(true);
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: deck,
    actionNumber: s.stateVersion,
    decisionId: matchId + ":" + s.stateVersion,
  });
}

function step(s: GameState, maestro: boolean) {
  const input = decisionInput(s);
  const rules = playerRuleQueries(s, "corp");
  const options = maestro
    ? maestroDecisionOptions(
        input,
        createMaestroQuote(s, input, deck),
        (corpAgendaProbe) =>
          chooseAiAction(input, {
            ...rules,
            persistTacticalPlanMemory: false,
            corpAgendaProbe,
          }),
      )
    : { corpAgendaProbe: { strategy: {} } };
  const d = chooseAiAction(input, { ...rules, ...options });
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const plan = d.decisionDebug!.planFirstDecision!;
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  expect(plan.route).toMatchObject({
    actionId: d.actionId,
    planInstanceId: plan.leafExecutorInstanceId,
  });
  expect(plan.selectedStep).toBeDefined();
  const after = apply(s, "corp", (a) => a.actionId === action.actionId);
  expect(validateGameState(after).ok).toBe(true);
  const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(after));
  return { after, action, plan, input };
}

// Only the follow-up turn boundary is controlled. Runner passes without a run.
function nextDraw(state: GameState) {
  const end = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(state));
  expect(end.winner).toBeNull();
  const replay = replayEvents(state, end.eventLog.slice(state.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(end));
  return end;
}
for (const maestro of [false, true]) {
  const bot = maestro ? "Maestro Bot H" : "Oldboy Bot";
  it.each([1, 2])(
    bot + " pays the shared purge debt after the draw with %i clicks",
    (clicks) => {
      const state = board({ clicks, source: false, cache: false });
      const first = step(state, maestro);
      if (clicks === 2) expect(first.action.type).toBe("advance_card");
      const purge = clicks === 2 ? step(first.after, maestro) : first;
      expect(purge.action.type).toBe("purge_runner_virus_counters");
      expect(purge.plan.selectedPlan?.moduleId).toBe(
        "corp.respond_to_virus_pressure",
      );
      expect(purge.after.corpActionDebt?.forgoActionsPending).toBe(3);
      expect(
        getPlayerView(purge.after, "corp").corpMandatoryGrossDrawCount,
      ).toBe(1);
      const paid = apply(purge.after, "corp", (a) => a.type === "forgo_action");
      const result = clicks === 2 ? step(paid, maestro).after : paid;
      expect(result.corp.scoreArea).toHaveLength(clicks - 1);
      expect(nextDraw(result).corp.rd).toHaveLength(0);
    },
  );
  it(
    bot +
      " removes the decisive pair member for a P1 score before saving the draw",
    () => {
      const initial = board({ clicks: 0, progress: 4, pairs: 2, win: true });
      const first = step(initial, maestro);
      expect(
        first.input.legalActions.some(
          (a) => a.payload?.virusCounterType === "skivviss",
        ),
      ).toBe(true);
      expect(first.plan.priority?.effectiveClass).toBe("P1");
      expect(first.plan.selectedPlan?.moduleId).toBe(
        "corp.respond_to_virus_pressure",
      );
      expect(first.after.serverAgendaCostCountersByServer?.r1).toBe(1);
      const last = step(first.after, maestro);
      expect(last.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
      expect(last.after.winner).toBe("corp");
    },
  );
  it.each([
    { win: false, credits: 3, remove: false },
    { win: false, credits: 4, remove: true },
    { win: true, credits: 3, remove: true },
  ])(bot + " checks the payment deadline before deferring completion ($credits, win=$win)",
    ({ win, credits, remove }) => {
      const start = board({
        clicks: 0, progress: 4, pairs: 2, win, credits, counters: 0, cards: 12,
      });
      start.activeObligationDebtCount = 1;
      const first = step(start, maestro);
      expect(first.input.corpVirusRemovalQuotes?.some(
        (quote) => quote.effect.kind === "score" && quote.effect.wins === win,
      )).toBe(true);
      if (!remove) {
        expect(first.plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
        expect(first.action.source).toBe("game_rule");
        expect(first.after.activeSide).toBe("runner");
        expect(first.after.corp.credits).toBe(2);
        return;
      }
      expect(first.plan.selectedPlan?.moduleId).toBe("corp.respond_to_virus_pressure");
      expect(first.after.serverAgendaCostCountersByServer?.r1).toBe(1);
      const scored = step(first.after, maestro);
      expect(scored.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
      if (win) {
        expect(scored.after.winner).toBe("corp");
      } else {
        const end = step(scored.after, maestro);
        expect(end.after.corp.credits).toBe(0);
        expect(end.after.activeSide).toBe("runner");
        expect(end.after.winner).toBeNull();
      }
    },
  );
  it(bot + " keeps the payment when a draw rescue would lose at settlement", () => {
    const start = board({ clicks: 0 });
    start.activeObligationDebtCount = 1;
    const end = step(start, maestro);
    expect(end.input.corpVirusRemovalQuotes?.some((q) => q.effect.kind === "draw")).toBe(true);
    expect(end.plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
    expect(end.after.corp.credits).toBe(2);
    expect(end.after.activeSide).toBe("runner");
  });
  it(bot + " wins before a competing last-click funding need", () => {
    const first = step(board({ win: true, credits: 2 }), maestro);
    expect(first.input.corpVirusRemovalQuotes).toEqual([
      expect.objectContaining({ fundingClicks: 1 }),
    ]);
    expect(first.plan.priority?.effectiveClass).toBe("P1");
    expect(first.action.type).toBe("advance_card");
    expect(step(first.after, maestro).after.winner).toBe("corp");
  });
  it(bot + " rechecks the remaining gap after each basic credit", () => {
    const first = step(board({ credits: 1, clicks: 2 }), maestro);
    expect(first.plan.selectedPlan?.moduleId).toBe("corp.economy");
    expect(first.input.corpVirusRemovalQuotes?.[0]?.fundingClicks).toBe(2);
    const second = step(first.after, maestro);
    expect(second.plan.selectedPlan?.moduleId).toBe("corp.economy");
    expect(second.input.corpVirusRemovalQuotes?.[0]?.fundingClicks).toBe(1);
    const last = step(second.after, maestro);
    expect(last.action.payload?.virusCounterType).toBe("skivviss");
    expect(nextDraw(last.after).corp.rd).toHaveLength(0);
  });
  it(bot + " keeps the replacement draw ahead of a nonterminal score", () => {
    const first = step(board({ replacement: true, cards: 2 }), maestro);
    expect(first.input.playerView.corpMandatoryGrossDrawCount).toBe(3);
    expect(first.plan.priority?.effectiveClass).toBe("P2");
    expect(first.action.payload?.virusCounterType).toBe("skivviss");
    expect(getPlayerView(first.after, "corp").corpMandatoryGrossDrawCount).toBe(
      2,
    );
    expect(nextDraw(first.after).pendingChoice?.source).toContain(
      "strategic_planning_group_draw",
    );
  });
  it.each([1, 2])(
    bot +
      " delegates the credit for %i removal(s) and rebinds each actual step",
    (counters) => {
      const start = board({ credits: 3 * counters - 1, counters });
      const funded = step(start, maestro);
      expect(funded.action.type).toBe("gain_credit");
      expect(funded.plan.selectedPlan).toMatchObject({
        moduleId: "corp.economy",
        parentInstanceId: funded.plan.rootPlanInstanceId,
        parentNeedId: expect.stringMatching(/^virus-funding:/),
      });
      let current = funded.after;
      for (let n = counters; n > 0; n--) {
        const next = step(current, maestro);
        expect(next.plan.selectedPlan?.moduleId).toBe(
          "corp.respond_to_virus_pressure",
        );
        expect(next.plan.priority?.effectiveClass).toBe("P2");
        expect(next.action.payload?.singleVirusCounterTargetCount).toBe(n);
        expect(next.after.corp.credits).toBe(3 * (n - 1));
        current = next.after;
      }
      expect(nextDraw(current).corp.rd).toHaveLength(0);
    },
  );
}

it("does not claim a rescue for an incomplete payment or an extra draw before returning a card", () => {
  for (const s of [
    board({ credits: 5, counters: 2, clicks: 0 }),
    board({ replacement: true }),
  ]) {
    const input = decisionInput(s);
    expect(
      input.legalActions.some(
        (a) => a.payload?.virusCounterType === "skivviss",
      ),
    ).toBe(true);
    expect(
      buildCorpVirusPressureSignals(input).some(
        (x) => x.drawRoute || x.removesMandatoryDrawShortfall,
      ),
    ).toBe(false);
  }
});
it("requires a real score after removal and preserves the source and input boundary", () => {
  const s = board({ progress: 4, pairs: 3, clicks: 0, win: true });
  const input = decisionInput(s);
  expect(buildCorpVirusPressureSignals(input).some((x) => x.opensScore)).toBe(
    false,
  );
  const proof = input.corpVirusRemovalQuotes![0]!;
  expect(() =>
    sanitizeCorpVirusRemovals(input, [
      { ...proof, stateVersion: proof.stateVersion + 1 },
    ]),
  ).toThrow();
  expect(() =>
    sanitizeCorpVirusRemovals(input, [{ ...proof, sourceId: "missing" }]),
  ).toThrow();
  for (const side of ["runner", "corp"] as const)
    expect(JSON.stringify(getPlayerView(s, side))).not.toContain(
      "corpVirusRemovalQuotes",
    );
});
