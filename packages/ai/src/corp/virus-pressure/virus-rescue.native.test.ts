import { afterEach, expect, it } from "vitest";
import { apply as applyNative } from "../../../../../tests/maintenance-window/final-support/fixture";
import { decideCorp } from "../../simulation/corp-bot-decision.test-support";
import type { ObservedCorpProbe } from "../../plans/corp-decision-observation";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
} from "@netgrid/decks";
import {
  createCorpTurnForecast,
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
import { virusForAction } from "./virus-outlook";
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

function observed(s: GameState, bot: "Oldboy" | "H") {
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const result = decideCorp({ game: { state: s }, deck }, bot, probe);
  const after = applyNative(s, result.action, result.choices);
  expect(validateGameState(after).ok).toBe(true);
  const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(after));
  return { ...result, after, probe, comparison: probe.search?.strategicChoice };
}

it.each(["Oldboy", "H"] as const)(
  "%s distinguishes an elective purge from the same count at the draw deadline",
  (bot) => {
    for (const kind of ["tax", "skivviss"] as const) {
      releaseAiMatchRuntime(matchId);
      const s = board({
        cards: 2,
        counters: 0,
        progress: 0,
        source: false,
        cache: false,
      });
      s.purgeableRunnerVirusCounters = { corp: { [kind]: 2 } };
      const first = observed(s, bot);
      const head = first.probe.search!.heads.find(
        (h) => h.module === "corp.respond_to_virus_pressure",
      )!;
      expect(head.priority).toBe(kind === "tax" ? "P5" : "P2");
      if (kind === "tax") {
        expect(first.action.type).not.toBe("purge_runner_virus_counters");
        expect(nextDraw(first.after).corp.rd).toHaveLength(1);
        continue;
      }
      expect(first.action.actionId).toBe(head.actionId);
      if (bot === "H") {
        expect(first.comparison?.block).toBe("priority");
        expect(first.comparison?.options[0]?.virusPressure).toMatchObject({
          before: { gross: 3, rd: 2, shortfall: 1, lastEntry: true },
          responses: [
            {
              mode: "pools",
              minimum: 1,
              totalClicks: 3,
              carriedClicks: 2,
              worstAfter: { gross: 1, shortfall: 0 },
              rescuesDraw: true,
            },
          ],
        });
      }
      expect(
        nextDraw(apply(first.after, "corp", (a) => a.type === "forgo_action"))
          .corp.rd,
      ).toHaveLength(1);
    }
  },
);

it("prices the paid, shared and delayed responses separately and executes the alternative score", () => {
  const s = board({ cards: 10, counters: 0, cache: false });
  s.purgeableRunnerVirusCounters = { corp: { pipe: 1 } };
  const old = observed(s, "Oldboy");
  expect(old.action.type).toBe("purge_runner_virus_counters");
  const paid = apply(old.after, "corp", (a) => a.type === "forgo_action");
  expect(paid.corpActionDebt?.forgoActionsPending).toBe(2);
  expect(paid.corp.scoreArea).toHaveLength(0);
  expect(nextDraw(paid).corp.rd).toHaveLength(9);
  releaseAiMatchRuntime(matchId);
  const first = observed(s, "H");
  const comparison = first.comparison!;
  const { options, bindings } = comparison;
  const pool = options.findIndex(
    (o) => o.virusPressure?.responses[0]?.mode === "pools",
  );
  const one = options.findIndex(
    (o) => o.virusPressure?.responses[0]?.mode === "one",
  );
  const score = options.findIndex((o) => o.investment === "advance_card");
  expect(options[pool]!.virusPressure).toMatchObject({
    before: { shortfall: 0, rescues: 0 },
    scoreWindows: [{ points: 3, clicks: 1, credits: 1 }],
    responses: [
      {
        carriedClicks: 2,
        counters: { totalCounters: 1, recurringActionLoss: 1 },
      },
    ],
  });
  expect(options[pool]!.outlook!.steps.map((s) => s.type)).toEqual([
    "purge_runner_virus_counters",
    "forgo_action",
  ]);
  expect(options[one]).toMatchObject({
    provider: "action",
    virusPressure: {
      responses: [{ mode: "one", counter: "pipe", credits: 3, clicks: 0 }],
    },
  });
  expect(first.probe.ownerDecisions).toContainEqual(
    expect.objectContaining({
      action: bindings[one]!.action,
      retained: false,
      reason: "no_purge_benefit",
    }),
  );
  expect(options[one]!.outlook!.steps[0]).toMatchObject({
    cashAfter: 0,
    virusPressure: { remaining: { recurringActionLoss: 0 } },
  });
  expect(
    options[score]!.outlook!.steps.at(-1)?.virusPressure?.remaining
      .recurringActionLoss,
  ).toBe(1);
  expect(options[score]!.virusPressure?.responses).toEqual([]);
  expect(options[score]!.outlook!.steps.map((s) => s.type)).toEqual([
    "advance_card",
    "score_agenda",
  ]);
  expect(comparison.competition?.rows?.map((r) => r.index)).toEqual(
    expect.arrayContaining([one, pool, score]),
  );
  expect(comparison.selected).toBe(score);
  expect(first.action.actionId).toBe(bindings[score]!.action);
  const last = observed(first.after, "H");
  expect(last.action.type).toBe("score_agenda");
  expect(last.after.corp.scoreArea).toEqual([first.action.source]);
  expect(last.after.purgeableRunnerVirusCounters?.corp?.pipe).toBe(1);
  expect(nextDraw(last.after).corp.rd).toHaveLength(9);
});

it("rechecks a zero-click rescue after a foreign step, and excludes an unpaid draw even after scoring", () => {
  const s = board();
  const first = observed(s, "H");
  const { options, competition, bindings } = first.comparison!;
  const credit = first.input.legalActions.find(
    (a) => a.type === "gain_credit",
  )!;
  const money = bindings.findIndex((b) => b.action === credit.actionId);
  const advance = options.findIndex((o) => o.investment === "advance_card");
  const pool = options.find(
    (o) => o.virusPressure?.responses[0]?.mode === "pools",
  )!;
  expect(pool.virusPressure?.responses[0]).toMatchObject({
    worstAfter: { gross: 2, shortfall: 1 },
    rescuesDraw: false,
  });
  expect(pool.outlook?.stop).toBe("pending_resolution");
  expect(options[money]!.outlook?.steps).toMatchObject([
    {
      type: "gain_credit",
      virusPressure: {
        general: 4,
        clicks: 0,
        shortfall: 1,
        rescues: 1,
        lastEntry: true,
      },
    },
    {
      type: "activated_card_ability",
      virusPressure: { general: 1, shortfall: 0 },
    },
  ]);
  expect(options[advance]!.outlook?.steps.at(-1)).toMatchObject({
    type: "score_agenda",
    virusPressure: { general: 2, shortfall: 1, rescues: 0 },
  });
  expect(competition?.rows?.map((r) => r.index)).toContain(money);
  expect(competition?.rows?.map((r) => r.index)).not.toContain(advance);
  expect(first.action.payload?.virusCounterType).toBe("skivviss");
  releaseAiMatchRuntime(matchId);
  const alternative = apply(
    s,
    "corp",
    (a) => a.actionId === bindings[money]!.action,
  );
  const rescue = observed(alternative, "H");
  expect(rescue.action.payload?.virusCounterType).toBe("skivviss");
  expect(nextDraw(rescue.after).corp.rd).toHaveLength(0);
});

it("rebinds the funding request at the first affordable prefix", () => {
  const first = observed(board({ credits: 2, clicks: 2, progress: 2 }), "H");
  expect(first.plan.selectedPlan?.moduleId).toBe("corp.economy");
  const o = first.comparison!.options[first.comparison!.selected]!;
  expect(o.virusPressure?.responses).toMatchObject([
    {
      mode: "fund",
      source: { site: "rd", rootAt: 0 },
      totalCredits: 3,
      fundingClicks: 1,
      removals: 1,
      afterSequence: { shortfall: 0 },
    },
  ]);
  expect(o.outlook?.steps[0]?.virusPressure?.choices).toContainEqual(
    expect.objectContaining({ mode: "one", rescuesDraw: true, credits: 3 }),
  );
  const second = observed(first.after, "H");
  expect(second.plan.selectedPlan?.moduleId).toBe(
    "corp.respond_to_virus_pressure",
  );
  expect(nextDraw(second.after).corp.rd).toHaveLength(0);
});

it.each(["Oldboy", "H"] as const)(
  "%s binds its own selective choice ahead of a losing delay, but keeps a winning score",
  (bot) => {
    for (const win of [false, true]) {
      releaseAiMatchRuntime(matchId);
      const s = board({ source: false, counters: 2, win });
      s.purgeableRunnerVirusCounters!.corp!.thought = 1;
      RealEngineFixtureBuilder.forState(s).withCorpCardInHq(1031);
      const first = observed(s, bot);
      if (win) {
        expect(first.action.type).toBe("advance_card");
        expect(observed(first.after, bot).after.winner).toBe("corp");
        continue;
      }
      expect(first.plan.priority?.effectiveClass).toBe("P2");
      expect(first.plan.selectedPlan?.moduleId).toBe(
        "corp.respond_to_virus_pressure",
      );
      expect(first.action.payload).toMatchObject({
        selectiveVirusRemovalMode: "main",
        selectiveVirusDrawRelief: 2,
      });
      expect(first.after.pendingChoice?.side).toBe("corp");
      const resolution = observed(first.after, bot);
      expect(resolution.action.type).toBe("resolve_choice");
      expect(resolution.after.purgeableRunnerVirusCounters?.corp).toEqual({
        thought: 1,
      });
      expect(nextDraw(resolution.after).corp.rd).toHaveLength(0);
    }
  },
);

it("keeps the normal, shared and local scopes separate up to the hidden draw", () => {
  const s = board({
    cards: 4,
    counters: 3,
    clicks: 3,
    progress: 1,
    source: false,
    cache: false,
    pairs: 2,
  });
  RealEngineFixtureBuilder.forState(s).withCorpCardInHq(684);
  const first = observed(s, "H");
  const { options, bindings } = first.comparison!;
  const before = options[0]!.virusPressure!.before;
  expect(before.remaining.totalCounters).toBe(5);
  expect(before.choices).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        mode: "full",
        counters: expect.objectContaining({ totalCounters: 5 }),
      }),
      expect.objectContaining({
        mode: "pools",
        counters: expect.objectContaining({ totalCounters: 3 }),
      }),
      expect.objectContaining({
        mode: "location",
        location: "corp",
        after: { rd: 3, gross: 1, shortfall: 0 },
      }),
      expect.objectContaining({
        mode: "location",
        location: "server",
        blocked: "draw_horizon",
        after: { rd: 3, gross: 4, shortfall: 1 },
      }),
    ]),
  );
  const local = options.findIndex((o) =>
    o.virusPressure?.responses.some(
      (r) => r.mode === "location" && r.location === "corp",
    ),
  );
  expect(options[local]!.outlook?.stop).toBe("information_boundary");
  const otherMode = first.input.legalActions.find(
    (a) => a.payload?.virusHandMode === "draw_bottom",
  )!;
  expect(
    options[bindings.findIndex((b) => b.action === otherMode.actionId)]!
      .virusPressure?.responses,
  ).toEqual([]);
  const actual = apply(
    s,
    "corp",
    (a) => a.actionId === bindings[local]!.action,
  );
  expect(actual.corp.rd).toHaveLength(3);
  expect(actual.serverAgendaCostCountersByServer?.r1).toBe(2);
  expect(getPlayerView(actual, "corp").corpMandatoryGrossDrawCount).toBe(1);
  expect(first.action.type).toBe("purge_virus_counters");
  expect(first.after.serverAgendaCostCountersByServer?.r1).toBeUndefined();
  expect(nextDraw(first.after).corp.rd).toHaveLength(3);
});

it.each(["Oldboy", "H"] as const)(
  "%s does not certify a partial selection or turn an ordinary removal into an emergency",
  (bot) => {
    for (const [cards, counters] of [
      [1, 3],
      [6, 2],
    ] as const) {
      releaseAiMatchRuntime(matchId);
      const s = board({ source: false, cards, counters, progress: 0 });
      RealEngineFixtureBuilder.forState(s).withCorpCardInHq(1031);
      const first = observed(s, bot);
      expect(
        first.input.legalActions.find(
          (a) => a.payload?.selectiveVirusRemovalMode === "main",
        )?.payload?.selectiveVirusDrawRelief,
      ).toBe(2);
      expect(
        buildCorpVirusPressureSignals(first.input).some(
          (x) => x.selectiveDrawRescue,
        ),
      ).toBe(false);
      if (bot === "H")
        expect(
          first.comparison!.options[0]!.virusPressure?.before.choices,
        ).toContainEqual(
          expect.objectContaining({
            mode: "select",
            rescuesDraw: false,
            relief: 2,
          }),
        );
      if (first.action.payload?.selectiveVirusRemovalMode === "main")
        expect(first.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    }
  },
);

it("binds identical prices and counts to the right marker, source and current prefix", () => {
  const s = board({
    cards: 10,
    credits: 2,
    clicks: 1,
    progress: 4,
    pairs: 2,
    counters: 0,
    cache: false,
  });
  s.poxCountersByServer = { r1: 2 };
  const input = decisionInput(s);
  const gain = input.legalActions.find((a) => a.type === "gain_credit")!;
  const forecast = createCorpTurnForecast(s, true).start(gain.actionId);
  if (!forecast.known) throw Error(forecast.reason);
  const after = applyNative(s, gain);
  const current = decisionInput(after);
  const targets = current.legalActions.filter(
    (a) => a.payload?.singleVirusCounterTargetServerId === "r1",
  );
  expect(targets).toHaveLength(2);
  const edges = forecast.continuations.filter(
    (a) => a.type === "activated_card_ability",
  );
  expect(edges).toHaveLength(2);
  for (const target of targets) {
    const matches = edges.filter((e) => e.matches(target));
    expect(matches).toHaveLength(1);
    const edge = matches[0]!;
    expect(
      edge.matches({ ...target, expiresAtStateVersion: s.stateVersion }),
    ).toBe(false);
    expect(edge.matches({ ...target, source: gain.source })).toBe(false);
    expect(
      edge.matches({
        ...target,
        payload: { ...target.payload, singleVirusCounterTargetServerId: "hq" },
      }),
    ).toBe(false);
    const next = edge.project();
    if (!next.known) throw Error(next.reason);
    const actual = applyNative(after, target);
    const opens = actual.serverAgendaCostCountersByServer?.r1 === 1;
    expect(next.continuations.some((o) => o.type === "score_agenda")).toBe(
      opens,
    );
    expect(
      current.corpVirusRemovalQuotes?.some(
        (q) => q.actionId === target.actionId && q.effect.kind === "score",
      ),
    ).toBe(opens);
  }
  expect(observed(after, "H").after.serverAgendaCostCountersByServer?.r1).toBe(
    1,
  );
});

it("keeps a visible reduction separate from a proven rescue", () => {
  const full = decisionInput(board());
  const action = full.legalActions.find(
    (a) => a.payload?.virusCounterType === "skivviss",
  )!;
  for (const proof of [true, false]) {
    const input = proof ? full : { ...full, corpVirusRemovalQuotes: [] };
    const offer = virusForAction(
      input,
      buildCorpVirusPressureSignals(input),
      [],
      action.actionId,
    )!;
    expect(offer.responses).toMatchObject([
      { mode: "one", after: { gross: 1 }, rescuesDraw: proof },
    ]);
    expect(offer.before.rescues).toBe(proof ? 1 : 0);
  }
});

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
