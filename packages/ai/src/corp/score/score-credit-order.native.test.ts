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
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { CorpStrategyProbe } from "../../plans/corp-strategy-probe";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { RUNTIME_CARDS } from "../../ai-hints";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { createMaestroQuote } from "../../runtime/maestro-forecast";
import { maestroDecisionOptions } from "../../runtime/maestro";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { standardSnapshot } from "../../simulation/rd-express.test-support";

const matchId = "score-credit-order";
const profile = classicFormatProfile("unlimited");
const war = 408,
  takeover = 415,
  helix = 671,
  experts = 502,
  investment = 541;
const deck = createDeckSnapshot(
  {
    ...standardSnapshot("standard_corp_cheap_bag_tricks"),
    deckId: matchId,
    createdAt: "2026-12-27",
    updatedAt: "2026-12-27",
    cards: [
      [war, 3],
      [takeover, 2],
      [helix, 1],
      [experts, 1],
      [investment, 1],
      [473, 34],
      [432, 3],
    ].map(([cardId, quantity]) => ({ cardId: cardId!, quantity: quantity! })),
  },
  { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
  { snapshotId: matchId, rulesBaselineId: profile.rulesBaselineIds[0]! },
);
const runner = standardSnapshot("standard_runner_rd_express");
afterEach(() => releaseAiMatchRuntime(matchId));

// The initial board is controlled. Both bots then own every decision.
function start(cash: number, clicks: number, other: number, debt = 0, win = 7) {
  expect(deck.validation.errors).toEqual([]);
  const s = apply(
    createGameAfterSetup({
      matchId,
      seed: "meister-score-credit",
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(deck),
      runnerDeck: buildEngineDeck(runner),
      agendaPointsToWin: win,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const board = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(cash)
    .withCorpRemoteRoot("r1", war, 3);
  if (other === experts) board.withCorpCardInHq(experts);
  else if (other === helix)
    board.withCorpRemoteRoot("r2", helix, 0, { rezzed: true, faceup: true });
  else if (other === takeover) board.withCorpRemoteRoot("r2", takeover, 3);
  s.corp.clicks = clicks;
  if (debt)
    s.actionEconomy = {
      ...s.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  return s;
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
  const after = apply(s, "corp", (a) => a.actionId === action.actionId);
  expect(validateGameState(after).ok).toBe(true);
  const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(after));
  const probe: CorpStrategyProbe = options.corpAgendaProbe!.strategy!;
  return {
    after,
    action,
    plan,
    probe,
    card: s.cardInstances[action.source]?.definitionId,
  };
}

it("stops a private score comparison at an actual credit replacement", () => {
  const s = start(7, 0, takeover);
  RealEngineFixtureBuilder.forState(s).withCorpRemoteRoot("r3", investment, 0, {
    rezzed: true,
    faceup: true,
  });
  const input = decisionInput(s);
  const offers = input.legalActions.filter((a) => a.type === "score_agenda");
  expect(offers).toHaveLength(2);
  for (const a of offers) {
    const q = readCorpActionRiskProjection(input, a);
    expect(q.complete && q.freeScoreOutcomes !== undefined).toBe(false);
  }
  for (const side of ["corp", "runner"] as const) {
    expect(JSON.stringify(getPlayerView(s, side))).not.toContain(
      "freeScoreOutcomes",
    );
  }
  const paid = offers.find(
    (a) => s.cardInstances[a.source]!.definitionId === takeover,
  )!;
  expect(paid.payload?.corpScoreCreditOutcomeQuoteComplete).toBe(false);
  const after = apply(s, "corp", (a) => a.actionId === paid.actionId);
  expect(after.pendingCorpCreditGainReplacement).toBeDefined();
  const r = replayEvents(s, after.eventLog.slice(s.eventLog.length));
  expect(r.ok && r.actualFinalStateHash).toBe(hashState(after));
});

it("keeps the offer bound to a single remaining agenda and out of player views", () => {
  const s = start(7, 0, takeover);
  const input = decisionInput(s);
  const action = input.legalActions.find(
    (a) =>
      a.type === "score_agenda" &&
      s.cardInstances[a.source]!.definitionId === takeover,
  )!;
  const q = readCorpActionRiskProjection(input, action);
  if (!q.complete) throw Error(q.reason);
  const outcome = q.freeScoreOutcomes![0]!;
  expect(outcome.creditsAfter).toBe(24);
  for (const side of ["corp", "runner"] as const) {
    expect(JSON.stringify(getPlayerView(s, side))).not.toContain(
      "freeScoreOutcomes",
    );
  }
  for (const outcomes of [
    [outcome, outcome],
    [{ ...outcome, agendaCardId: action.source }],
    [{ ...outcome, creditsAfter: -1 }],
  ]) {
    const payload = {
      ...action.payload,
      corpActionRiskProjectionJson: JSON.stringify({
        ...q,
        freeScoreOutcomes: outcomes,
      }),
    };
    expect(() =>
      readCorpActionRiskProjection(input, { ...action, payload }),
    ).toThrow(/engine_quote_contract_failed/);
  }
});

for (const maestro of [false, true]) {
  const bot = maestro ? "Maestro" : "Oldboy";
  it.each([
    [helix, 9, 0, 24],
    [helix, 10, 0, 25],
    [helix, 11, 0, 26],
    [helix, 10, 1, 24],
    [experts, 10, 0, 25],
  ] as const)(
    bot + " funds the free score via source %i from %i with debt %i",
    (source, cash, debt, expected) => {
      const first = step(start(cash, 1, source, debt), maestro);
      expect(first.card).toBe(source);
      expect(first.plan.selectedPlan?.moduleId).toBe("corp.economy");
      expect(first.plan.priority?.effectiveClass).toBe("P3");
      expect(first.after.corp.clicks).toBe(0);
      if (cash === 11 && source === helix) {
        // Both providers reach the same comparison. Only the better line
        // needs to survive the final dominance check in the turn search.
        const orders = first.probe.search!.heads.filter(
          (h) => h.root === "corp.score_agenda" && h.module === "corp.economy",
        );
        expect(new Set(orders.map((h) => h.actionId)).size).toBe(2);
        expect(
          orders
            .flatMap(({ fundingOrder: o }) =>
              o?.kind === "score" ? [o.balance] : [],
            )
            .sort((a, b) => a - b),
        ).toEqual([12, 14]);
        expect(
          orders.find((h) => h.actionId === first.action.actionId)?.searched,
        ).toBe(true);
        expect(new Set(orders.map((h) => h.need)).size).toBe(1);
        expect(orders[0]!.need).toBeTruthy();
      }
      const scored = step(first.after, maestro);
      expect(scored.action.type).toBe("score_agenda");
      expect(scored.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
      expect(scored.plan.rootPlanInstanceId).toBe(
        first.plan.rootPlanInstanceId,
      );
      expect(scored.after.corp.credits).toBe(expected);
    },
  );
  it.each([
    [10, 0],
    [11, 1],
  ] as const)(
    bot + " keeps both ordinary income steps bound at %i credits with debt %i",
    (cash, debt) => {
      const first = step(start(cash, 2, 0, debt), maestro);
      const second = step(first.after, maestro);
      for (const result of [first, second]) {
        expect(result.action.type).toBe("gain_credit");
        expect(result.plan.rootPlanInstanceId).toBe(
          first.plan.rootPlanInstanceId,
        );
      }
      const scored = step(second.after, maestro);
      expect(scored.action.type).toBe("score_agenda");
      expect(scored.plan.rootPlanInstanceId).toBe(
        first.plan.rootPlanInstanceId,
      );
      expect(scored.after.corp.credits).toBe(24);
    },
  );
  it(
    bot + " can repeat a payout when the second activation is still needed",
    () => {
      const first = step(start(8, 2, helix), maestro);
      const second = step(first.after, maestro);
      expect([first.card, second.card]).toEqual([helix, helix]);
      const scored = step(second.after, maestro);
      expect(scored.action.type).toBe("score_agenda");
      expect(scored.plan.rootPlanInstanceId).toBe(
        first.plan.rootPlanInstanceId,
      );
      expect(scored.after.corp.credits).toBe(26);
    },
  );
  it.each([
    [8, 0],
    [9, 1],
  ] as const)(
    bot + " keeps income after an unreachable threshold at %i with debt %i",
    (cash, debt) => {
      const first = step(start(cash, 1, helix, debt), maestro);
      expect(first.action.type).toBe("score_agenda");
      expect(first.after.corp.credits).toBe(0);
      const next = step(first.after, maestro);
      expect(next.card).toBe(helix);
      expect(next.after.corp.credits).toBe(3 - debt);
    },
  );
  it.each([
    [6, 0, war, 5],
    [7, 0, takeover, 24],
    [11, 0, takeover, 28],
    [12, 0, war, 29],
    [7, 1, war, 4],
    [8, 1, takeover, 24],
  ] as const)(
    bot + " compares both free scores at %i credits with debt %i",
    (cash, debt, source, expected) => {
      const first = step(start(cash, 0, takeover, debt), maestro);
      const orders = first.probe.search!.freeScoreOrders!;
      expect(orders).toHaveLength(2);
      expect(orders.find((o) => o.first === first.action.source)?.credits).toBe(
        expected,
      );
      expect(first.card).toBe(source);
      const second = step(first.after, maestro);
      for (const d of [first, second]) {
        expect(d.action.type).toBe("score_agenda");
        expect(d.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
      }
      expect(first.plan.rootPlanInstanceId).not.toBe(
        second.plan.rootPlanInstanceId,
      );
      expect(second.after.corp.scoreArea).toHaveLength(2);
      expect(second.after.corp.credits).toBe(expected);
    },
  );
  it.each([helix, takeover])(
    bot + " closes an immediate win before income from %i",
    (source) => {
      const first = step(
        start(10, source === helix ? 1 : 0, source, 0, 3),
        maestro,
      );
      expect(first.card).toBe(war);
      expect(first.after.winner).toBe("corp");
    },
  );
}
