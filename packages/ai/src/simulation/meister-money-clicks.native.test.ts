import {
  ensureSpecialZones,
  removeFromAllZones,
} from "../../../engine/src/game/state/zone-mutation";
import {
  enterEncounterFromMovementWindow,
  passCorpApproachRezWindowIfOpen,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import {winningPacketChance} from "./corp-hand-outlook";
import { selectedInstallDevelopment } from "../corp/score/corp-score-defense-continuity";
import { corpScoredAgendaFreeRezDefenseTarget } from "../corp/defense/scored-agenda-free-rez-defense-target";
import {
  compareCorpAgendaInstallWindow,
  developmentAfterInstall,
  secondTurnInstallReserve,
  lastAdvanceFitsSecondTurn,
} from "../corp/score/score-agenda-window-comparison";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
} from "../corp/defense/corp-agenda-window-risk";
import { assessCorpTerminalAgendaDefense } from "../corp/defense/corp-terminal-agenda-defense";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
} from "../runtime/corp-funded-score-protection";
import {
  assessCorpScoreProtection,
  type CorpAccessPathLedger,
} from "../runtime/corp-score-protection-assessment";
import {
  boundAgendaAccess,
  type AccessAttack,
} from "../corp/defense/agenda-access-budget";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import type { EconomyState } from "../corp/economy/economy-types";
import { appendFileSync } from "node:fs";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { campaignIceProtection } from "../corp/defense/corp-server-protection-reserve";
import { lateCorpCampaignRezActions } from "../runtime/plan-first/corp";
import { readCampaignIncome } from "../corp/economy/campaign-income-facts";
import { corpUnsuccessfulRunIncomeProfile } from "../corp/economy/unsuccessful-run-income";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { maestroDecisionOptions } from "../runtime/maestro";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import {
  beginCorpObservation,
  type ObservedCorpProbe,
} from "../plans/corp-decision-observation";
import {
  simulationEngineRuntimeOptions,
  applySimulationEngineSelection,
} from "./engine-selection";
import { assertAiInputIsSideSafe } from "./side-safe-input";
import { rankCorpPlans, reviewOffense, type Price } from "./corp-plan-ranking";
import {
  completedSiblings,
  positionFirstAssessment,
} from "../plans/corp-position-search";
import { provesRdPriorityChange } from "./corp-rd-priority-receipt";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { compareLinearEndings } from "./corp-linear-comparison";
import { planPriceSlots } from "./corp-plan-competition";
import { forecastScoreWindows } from "./corp-score-windows";
import { play, read, verifyReplay } from "./corp-fort.test-support";
function standardSnapshot(
  id: string,
  campaign = 523,
  agendaSwap?: { from: number; to: number },
) {
  const deck = standardDeckCatalog.decks.find((d) => d.standardDeckId === id)!;
  const profile = classicFormatProfile("unlimited");
  const editable: EditableDeck = {
    deckId: deck.standardDeckId,
    deckVersion: deck.version,
    name: deck.name,
    side: deck.side as "corp" | "runner",
    identityCardId: deck.identityCardId,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    ...(deck.cardPoolVersion === undefined
      ? {}
      : { cardPoolVersion: deck.cardPoolVersion }),
    formatProfileId: profile.profileId,
    ...(profile.version === undefined
      ? {}
      : { formatProfileVersion: profile.version }),
    cards: agendaSwap
      ? [
          ...deck.cards
            .map((c) =>
              c.cardId === agendaSwap.from
                ? { ...c, quantity: c.quantity - 1 }
                : c,
            )
            .filter((c) => c.quantity > 0),
          { cardId: agendaSwap.to, quantity: 1 },
        ]
      : campaign === 523
        ? deck.cards
        : [
            ...deck.cards.map((c) =>
              c.cardId === 523 ? { ...c, quantity: c.quantity - 1 } : c,
            ),
            { cardId: campaign, quantity: 1 },
          ],
    createdAt: "2026-12-28T00:00:00Z",
    updatedAt: "2026-12-28T00:00:00Z",
  };
  expect(deck.version).toBe("1.1.0");
  return createDeckSnapshot(
    editable,
    { cardsById: createRuntimeCardsById(), profile },
    {
      snapshotId: `meister_${id}_${deck.version}${campaign === 523 ? "" : "_" + campaign}${agendaSwap ? "_agenda_" + agendaSwap.to : ""}`,
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}

const corp = standardSnapshot("standard_corp_ivory_bastion");
const runner = standardSnapshot("standard_runner_rd_express");
const positions = [
  { id: "A", credits: 9, clicks: 2, advanced: false },
  { id: "B", credits: 10, clicks: 1, advanced: false },
  { id: "C", credits: 11, clicks: 3, advanced: true },
  { id: "D", credits: 12, clicks: 2, advanced: true },
  { id: "E", credits: 13, clicks: 1, advanced: true },
] as const;

type Position = (typeof positions)[number];
function fixture(position: Position, campaign = 523, snapshot = corp) {
  let state = createGameAfterSetup({
    matchId: `meister-synthetic-${position.id}`,
    seed: `meister-synthetic-${position.advanced ? "second" : "first"}`,
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  state.traceRulesProfile = "modern_open";
  const step = (side: "corp" | "runner", type: string) => {
    const action = getLegalActions(state, side).find((a) => a.type === type);
    if (!action)
      throw Error(`meister-fixture:${side}:${type}:${state.timingPoint}`);
    state = play(state, action);
  };
  step("corp", "mandatory_draw");
  if (position.advanced) {
    step("corp", "end_turn");
    while (state.pendingChoice?.source === "discard_phase") {
      const a = getLegalActions(state, "corp").find(
        (x) => x.type === "resolve_choice",
      )!;
      const r = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice.choiceId,
          selectedOptionIds: state.pendingChoice.options
            .slice(0, state.pendingChoice.minSelections)
            .map((o) => o.id),
        },
      });
      if (!r.ok) throw Error(JSON.stringify(r.error));
      state = r.state;
    }
    step("runner", "end_turn");
    step("corp", "mandatory_draw");
  }
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(position.credits)
    .withCorpIceOnServer("rd", 457)
    .withCorpRemoteRoot("rd", 578)
    .withCorpIceOnServer("hq", 442)
    .withCorpCardInHq(campaign)
    .withCorpCardInHq(541)
    .withCorpCardInHq(536)
    .withRunnerCredits(position.advanced ? 4 : 6)
    .withRunnerResourceInstalled(378);
  if (position.advanced) {
    board.withCorpCardInHq(477).withRunnerProgramInstalled(226);
    installRunnerHardwareForTest(state, 336);
    state.runner.memoryUsed = 1;
  }
  state.corp.clicks = position.clicks;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(state.timingPoint).toBe("corp_action.main");
  return state;
}

function supportPosition() {
  const state = campaignOpening();
  state.matchId = "meister-wall-support";
  state.turnSerial = state.corpDevelopment.turnSerial = 4;
  state.corp.clicks = 1;
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(8)
    .withRunnerCredits(3)
    .withCorpIceOnServer("hq", 449)
    .withCorpIceOnServer("rd", 477)
    .withCorpRemoteRoot("rd", 578)
    .withCorpIceOnServer("r1", 491)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(283);
  state.runner.memoryUsed = 2;
  const pool = state.runner.rig.programs.find(
    (i) => state.cardInstances[i]!.definitionId === 283,
  )!;
  state.cardInstances[pool]!.counters = { bit: 2 };
  for (const id of [424, 521, 529, 405, 509, 475]) board.withCorpCardInHq(id);
  const spent = state.corp.rd.find(
    (i) => state.cardInstances[i]!.definitionId === 502,
  )!;
  removeFromAllZones(state, spent);
  state.corp.archives.push(spent);
  Object.assign(state.cardInstances[spent]!, {
    zone: { side: "corp", zone: "archives" },
    faceup: true,
  });
  expect(state.corp.rd).toHaveLength(41);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}
it.each([false, true])(
  "ranks exposed wall support and a paid-trash income source from the same board (reverse %s)",
  (reverse) => {
    const start = supportPosition();
    const first = diagnose(start, "Maestro", corp, true, false, reverse);
    const c = first.summary.probe.search!.strategicChoice!;
    const { rows } = validateCompetitionPriceReceipt(c);
    expect(c.competition).toMatchObject({
      reason: "change",
      tieBreak: { method: "trash_effort" },
    });
    const old = rows!.find((row) => row.index === c.reference)!;
    const picked = rows!.find((row) => row.index === c.selected)!;
    const visits = rows!.reduce(
      (count, row) => count + (row.placement?.activationVisits ?? 0),
      0,
    );
    expect(visits).toBe(4);
    expect(old.total).toBe(-288);
    expect(picked.total).toBe(old.total);
    expect(old.placement).toMatchObject({
      activation: 1,
      reserved: false,
      supportRisk: { maximum: 9, exposure: 4, terminal: true },
      effort: { trashCredits: 1, totalClicks: 1 },
    });
    expect(picked.placement).toMatchObject({
      activation: 0,
      reserved: false,
      effort: { trashCredits: 4, totalClicks: 2 },
      income: { payoutCreditsPerExecution: 2, payoutActionCost: 1 },
    });
    expect(
      rows!
        .filter((r) => r.placement?.server === "r1")
        .map((r) => r.placement!.reserved),
    ).toEqual([true, true]);
    expect(
      first.summary.legal.find((a) => a.id === first.summary.choice),
    ).toMatchObject({ definition: 521, target: "new_remote" });
    expect(first.state.cardInstances[picked.placement!.source]).toMatchObject({
      rezzed: false,
      zone: { serverId: "r2" },
    });
    expect(first.state.corp.credits).toBe(8);
    if (!reverse) {
      const close = diagnose(first.state, "Maestro");
      const chosen = close.summary.legal.find(
        (a) => a.id === close.summary.choice,
      )!;
      expect(chosen.type).toBe("end_turn");
      let reply = close.state;
      const nextAction = () =>
        getLegalActions(reply, "runner").find((a) => a.type === "continue_run");
      reply = play(reply, read(reply, "runner", "gain_credit"));
      reply = play(reply, read(reply, "runner", "start_run", undefined, "r2"));
      releaseAiMatchRuntime(start.matchId);
      try {
        for (
          let i = 0;
          i < 5 &&
          !getLegalActions(reply, "runner").some(
            (a) => a.type === "access_card",
          );
          i++
        ) {
          const next = nextAction() ?? chooseRunDefense(reply);
          reply = play(reply, next);
        }
        reply = play(reply, read(reply, "runner", "access_card"));
        const trash = read(reply, "runner", "trash_accessed_card");
        expect(trash.costs).toEqual([{ credits: 4 }]);
        reply = play(reply, trash);
        expect(reply.runner.credits).toBe(0);
        expect(reply.runner.clicks).toBe(2);
        verifyReplay(start, reply);
      } finally {
        releaseAiMatchRuntime(start.matchId);
      }
    }
    const invalid = structuredClone(c);
    const damaged = invalid.competition!.rows!.find(
      (row) => row.index === c.selected,
    )!.placement!;
    damaged.reserved = true;
    expect(() => validateCompetitionPriceReceipt(invalid)).toThrow(
      "corp_explanation:trash_effort",
    );
    damaged.reserved = false;
    const support = invalid.competition!.rows!.find(
      (row) => row.index === c.reference,
    )!.placement!;
    support.supportRisk!.terminal = false;
    expect(() => validateCompetitionPriceReceipt(invalid)).toThrow(
      "corp_explanation:trash_effort",
    );
  },
);

function laidSupport() {
  const start = supportPosition();
  const support = start.corp.hq.find(
    (i) => start.cardInstances[i]!.definitionId === 529,
  )!;
  const laid = play(
    start,
    read(start, "corp", "install_card", support, "new_remote"),
  );
  return { support, laid, start };
}

it("checks closing wall support with a real turn exit and a later R&D approach", () => {
  const { support, laid, start } = laidSupport();
  const close = diagnose(laid, "Maestro");
  const c = close.summary.probe.search!.strategicChoice!;
  expect(close.summary.owner).toBe("corp.complete_turn");
  expect(c.closingRez!.exit).toBe(close.summary.choice);
  expect(c.closingRez!.wait).toMatchObject({
    cash: 8,
    reserve: 6,
    maximum: 9,
    exposure: 4,
  });
  const id = read(laid, "corp", "rez_card", support).actionId;
  const review = c.closingRez!.reviews.find((r) => r.action === id)!;
  expect(
    c.actionReviews!.find((r) => r.action === c.closingRez!.exit)?.reason,
  ).toBe("compared_wait");
  expect(c.actionReviews!.find((r) => r.action === id)?.reason).toBe(
    "wait_for_approach",
  );
  expect(review).toMatchObject({
    price: { cash: 7, reserve: 4, maximum: 9, exposure: 4 },
    reason: "wait_for_approach",
    cost: 1,
  });
  if (review.reason === "open") throw Error("missing price");
  expect(review.impact).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        site: "rd",
        before: expect.objectContaining({
          rez: 6,
          strength: 5,
          payment: { blocked: false, cash: 3 },
        }),
        after: expect.objectContaining({
          rez: 4,
          strength: 6,
          payment: { blocked: true },
        }),
      }),
      expect.objectContaining({
        site: "r1",
        after: expect.objectContaining({
          payment: { blocked: false, cash: 1 },
        }),
      }),
    ]),
  );
  expect(close.state.cardInstances[support]!.rezzed).toBe(false);
  const run = play(
    close.state,
    read(close.state, "runner", "start_run", undefined, "rd"),
  );
  releaseAiMatchRuntime(start.matchId);
  try {
    const prepare = chooseRunDefense(run);
    expect(prepare).toMatchObject({ source: support, type: "rez_card" });
    const active = play(run, prepare);
    const reply = chooseRunDefense(active);
    expect(reply).toMatchObject({ type: "rez_ice", costs: [{ credits: 4 }] });
    const stop = play(active, reply);
    expect(stop.corp.credits).toBe(3);
    verifyReplay(start, stop);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("checks closing wall support against a run on the support itself", () => {
  const { support, laid, start } = laidSupport();
  const wait = diagnose(laid, "Maestro").state;
  let state = play(wait, read(wait, "runner", "start_run", undefined, "r2"));
  releaseAiMatchRuntime(start.matchId);
  try {
    for (
      let i = 0;
      i < 5 &&
      !getLegalActions(state, "runner").some((a) => a.type === "access_card");
      i++
    ) {
      const next =
        getLegalActions(state, "runner").find(
          (a) => a.type === "continue_run",
        ) ?? chooseRunDefense(state);
      expect(next.type).not.toBe("rez_card");
      state = play(state, next);
    }
    state = play(state, read(state, "runner", "access_card"));
    state = play(state, read(state, "runner", "trash_accessed_card"));
    expect(state.corp.archives).toContain(support);
    expect(state.runner.credits).toBe(2);
    expect(state.corp.credits).toBe(8);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("checks closing wall support with no cash to pay for a trash on the first run", () => {
  const start = supportPosition();
  start.runner.credits = 0;
  const support = start.corp.hq.find(
    (i) => start.cardInstances[i]!.definitionId === 529,
  )!;
  const laid = play(
    start,
    read(start, "corp", "install_card", support, "new_remote"),
  );
  const close = diagnose(laid, "Maestro");
  const id = read(laid, "corp", "rez_card", support).actionId;
  expect(
    close.summary.probe.search!.strategicChoice!.closingRez!.reviews.find(
      (r) => r.action === id,
    ),
  ).toMatchObject({ reason: "compare_now" });
  expect(close.summary.choice).toBe(id);
  verifyReplay(start, close.state);
});

it("checks closing wall support when both trashes are affordable", () => {
  const start = supportPosition();
  start.runner.credits = 4;
  const first = diagnose(start, "Maestro");
  const c = first.summary.probe.search!.strategicChoice!;
  validateCompetitionPriceReceipt(c);
  expect(
    first.summary.legal.find((a) => a.id === first.summary.choice),
  ).toMatchObject({ definition: 529, target: "new_remote" });
  const next = diagnose(first.state, "Maestro");
  expect(
    next.summary.legal.find((a) => a.id === next.summary.choice)?.type,
  ).toBe("end_turn");
  verifyReplay(start, next.state);
});

function handOpening(top = 502, draw = 494) {
  const state = campaignOpening();
  state.matchId = "meister-hq-capacity";
  const board = RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  for (const id of [582, 509, 457, 529, 442, draw]) board.withCorpCardInHq(id);
  const i = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]!.definitionId === top,
  );
  expect(i).toBeGreaterThanOrEqual(0);
  state.corp.rd.unshift(...state.corp.rd.splice(i, 1));
  expect(state.corp.rd).toHaveLength(46);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}
function openingCard(state: GameState, definition: number) {
  return state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === definition,
  )!;
}
it.each([
  { top: 502, reverse: false },
  { top: 432, reverse: true },
])(
  "checks hand capacity across the three free opening clicks without knowing $top",
  ({ top, reverse }) => {
    const start = handOpening(top);
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (let click = 0; click < 3; click++) {
        const step = diagnose(state, "Maestro", corp, true, true, reverse);
        const comparison = step.summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(comparison);
        const chosen = step.summary.legal.find(
          (a) => a.id === step.summary.choice,
        )!;
        expect(chosen).toMatchObject(
          [
            { definition: 457, target: "rd" },
            { definition: 442, target: "hq" },
            { type: "gain_credit" },
          ][click]!,
        );
        const r = comparison.competition!;
        if (!("drawReview" in r) || !r.drawReview)
          throw Error("missing hand comparison");
        const selected = r.rows!.find(
          (row) => row.index === comparison.selected,
        )!;
        if (click === 0) {
          expect(r.projectionLimit).toBe(80);
          expect(
            r.searchCoverage!.reduce((sum, q) => sum + q.visits, 0),
          ).toBeLessThanOrEqual(80);
          expect(selected.endings!.map((e) => e.path.join("/"))).toEqual(
            expect.arrayContaining([
              "install_card/install_card/gain_credit",
              "install_card/gain_credit/gain_credit",
              "install_card/gain_credit/install_card",
            ]),
          );
          expect(selected.attack).toMatchObject({ rez: 5 });
          expect(selected.handTempo).toMatchObject({
            cash: 6,
            ice: openingCard(start, 442),
            rez: 7,
            stock: 46,
            payable: 6,
            draws: 4,
            afterPlays: 5,
            ifDeferred: 6,
            gap: 1,
            gapAfterDefense: 6,
          });
          expect(selected.components.handTempo).toBeCloseTo(1.31988234);
          const one = r.drawReview.draws.find((d) => d.count === 1)!;
          expect(one).toMatchObject({ stock: 46, agendas: 7, ice: 16 });
          expect(one.best!.estimate).toMatchObject({ hand: 5, discards: 0 });
          expect(
            one.trials.find((t) => t.terms.credits === 2)!.estimate.benefit,
          ).toBeGreaterThan(0);
          const three = r.drawReview.draws.find((d) => d.count === 3)!;
          expect(three.best!.estimate).toMatchObject({ hand: 6, discards: 1 });
          expect(three.best!.terms.winningPacket).toBeGreaterThan(0);
          expect(three.best!.terms.winningPacket).toBeLessThan(
            three.agendaChance,
          );
          for (const d of [one, three]) {
            expect(
              comparison.actionReviews!.find((a) => a.action === d.action),
            ).toMatchObject({
              reason: "conditional_value",
              conditionalValue: d.best!.estimate.value,
            });
            expect(d.best!.estimate.value).toBeLessThan(selected.total);
          }
          const altered = structuredClone(r.drawReview);
          altered.draws[0]!.trials[0]!.estimate.value += 10;
          expect(() =>
            validateCompetitionPriceReceipt({
              ...comparison,
              competition: { ...r, drawReview: altered },
            }),
          ).toThrow("draw_review");
        } else if (click === 1) {
          expect(r.tieBreak?.method).toBe("same_hq_preparation");
          expect(selected.components.handTempo).toBeCloseTo(1.31988234);
        }
        state = step.state;
      }
      expect(state.corp.hq).toHaveLength(4);
      expect(state.corp.credits).toBe(6);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([true, false])(
  "checks hand capacity in the actual next turn after early HQ installation %s",
  (early) => {
    const start = handOpening();
    let state = play(
      start,
      read(start, "corp", "install_card", openingCard(start, 457), "rd"),
    );
    state = play(state, read(state, "corp", "gain_credit"));
    const last = diagnose(state, "Maestro");
    expect(
      last.summary.legal.find((a) => a.id === last.summary.choice),
    ).toMatchObject({ definition: 442, target: "hq" });
    state = early
      ? last.state
      : play(state, read(state, "corp", "gain_credit"));
    state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
    for (const id of [494, 502])
      state = play(
        state,
        read(state, "corp", "play_operation", openingCard(state, id)),
      );
    state = play(
      state,
      read(
        state,
        "corp",
        "install_card",
        openingCard(state, 529),
        "new_remote",
      ),
    );
    expect(state.corp.hq).toHaveLength(early ? 5 : 6);
    expect(validateGameState(state).errors).toEqual([]);
    verifyReplay(start, state);
  },
);
it("denies hand tempo for an unfunded installation without a retained draw operation", () => {
  const start = handOpening(502, 578);
  const state = play(
    start,
    read(start, "corp", "install_card", openingCard(start, 457), "rd"),
  );
  const { summary } = diagnose(state, "Maestro");
  const competition = summary.probe.search!.strategicChoice!.competition!;
  expect(competition.rows!.some((row) => row.handTempo)).toBe(false);
  expect(
    competition.rows!.some((row) => row.endings?.some((end) => end.handTempo)),
  ).toBe(false);
});
it("distinguishes an agenda hit from a winning packet", () => {
  expect(winningPacketChance(5, [4, 3, 2], 2, 7)).toBeCloseTo(1 / 10);
  expect(winningPacketChance(5, [4, 3, 2], 3, 7)).toBeCloseTo(3 / 10);
});

it.each([true, false])(
  "prices the same usable stock with active HQ cover %s",
  (protectedHq) => {
    const state = campaignOpening();
    state.corp.credits = 4;
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(457)
      .withCorpCardInHq(529);
    if (protectedHq)
      RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
        "hq",
        442,
      );
    const keep = state.corp.rd.filter(
      (id) => state.cardInstances[id]!.definitionId === 502,
    );
    keep.push(
      state.corp.rd.find(
        (id) => state.cardInstances[id]!.definitionId === 432,
      )!,
    );
    retainHandStock(state, keep);
    expect(validateGameState(state).ok).toBe(true);
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    validateCompetitionPriceReceipt(c);
    const receipt = c.competition!;
    if (!("drawReview" in receipt) || !receipt.drawReview)
      throw Error("missing hand comparison");
    const estimate = receipt.drawReview.draws[0]!.best!.estimate;
    expect(estimate.incomeChance).toBeCloseTo(0.75);
    expect(estimate.exposed).toBe(protectedHq ? 0 : 1);
    expect(receipt.reason).toBe(protectedHq ? "conditional_draw" : "tie");
    expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
      protectedHq ? "draw_card" : "gain_credit",
    );
  },
);

function drawOrderOpening(top: number) {
  const state = campaignOpening();
  state.matchId = "meister-draw-order";
  const board = RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  for (const id of [502, 424, 449, 521, 529, 405]) board.withCorpCardInHq(id);
  const next = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === top,
  )!;
  expect(next).toBeDefined();
  state.corp.rd.splice(state.corp.rd.indexOf(next), 1);
  state.corp.rd.unshift(next);
  expect(state.corp.rd).toHaveLength(46);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}
it.each([
  { top: 578, site: "rd", reverse: false },
  { top: 578, site: "rd", reverse: true },
  { top: 451, site: "hq", reverse: false },
  { top: 477, site: "rd", reverse: false },
  { top: 432, site: "hq", reverse: false },
])(
  "compares the opening draw order without seeing $top (reverse $reverse)",
  ({ top, site, reverse }) => {
    const start = drawOrderOpening(top);
    releaseAiMatchRuntime(start.matchId);
    try {
      const click = (state: GameState) => {
        const { summary, state: after } = diagnose(
          state,
          "Maestro",
          corp,
          true,
          true,
          reverse,
        );
        const comparison = summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(comparison);
        const action = summary.legal.find((a) => a.id === summary.choice)!;
        return { after, action, comparison, resolution: summary.resolution };
      };
      const first = click(start);
      expect(first.action.type).toBe("draw_card");
      const receipt = first.comparison.competition!;
      if (!("drawOrder" in receipt) || !receipt.drawOrder)
        throw Error("missing draw order");
      const order = receipt.drawOrder;
      expect(receipt.reason).toBe("conditional_draw");
      expect(order.terms).toMatchObject({
        stock: 46,
        paired: 9,
        agendas: 5,
        pointsInStock: 17,
        heldPoints: 5,
        handAfter: 5,
      });
      expect(order.estimate.early).toBeCloseTo(-61.969082, 5);
      expect(order.estimate.delayed).toBeCloseTo(-79.713043, 5);
      expect(receipt.rows!.find((r) => r.index === order.rd)!.total).toBe(-63);
      expect(
        first.comparison.actionReviews!.find(
          (r) => r.action === first.action.id,
        ),
      ).toMatchObject({
        reason: "conditional_value",
        conditionalValue: order.estimate.early,
      });
      expect(
        first.comparison.options[first.comparison.selected]!.outlook!.stop,
      ).toBe("information_boundary");
      const corrupt = structuredClone(first.comparison);
      const copy = corrupt.competition!;
      if ("drawOrder" in copy) copy.drawOrder!.terms.paired++;
      expect(() => validateCompetitionPriceReceipt(corrupt)).toThrow(
        "corp_explanation:draw_order",
      );
      const second = click(first.after);
      expect(second.resolution).toMatchObject({
        continuation: false,
        replan: "scheduled_information_boundary",
      });
      expect(second.action).toMatchObject({ definition: 449, target: site });
      const outlook =
        second.comparison.options[second.comparison.selected]!.outlook!;
      expect(outlook.steps.map((step) => step.type)).toEqual([
        "install_card",
        top === 451 ? "install_card" : "play_operation",
      ]);
      const third = click(second.after);
      if (top === 451) {
        expect(third.action).toMatchObject({ definition: 451, target: "rd" });
        expect(
          third.comparison.options[third.comparison.selected]!.outlook!.after
            .attack,
        ).toMatchObject({ hq: 0, rd: 0, rez: 5 });
      } else {
        expect(third.action).toMatchObject({
          definition: 502,
          type: "play_operation",
        });
        expect(third.resolution).toMatchObject({ kind: "plan", continuation: true });
        if (top === 477)
          expect(third.comparison.competition).toMatchObject({
            tieBreak: { method: "retained_plan" },
          });
      }
      expect(third.after.corp.clicks).toBe(0);
      expect(third.after.corp.credits).toBe(top === 451 ? 5 : 8);
      verifyReplay(start, third.after);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("does not price an opening draw order without money to activate a second ICE", () => {
  const start = drawOrderOpening(451);
  start.corp.credits = 1;
  const { summary } = diagnose(start, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  expect(c.competition).toBeDefined();
  expect(c.competition).not.toHaveProperty("drawOrder");
  expect(summary.legal.find((a) => a.id === summary.choice)!.type).not.toBe(
    "draw_card",
  );
});

function campaignOpening(opposing = runner) {
  let state = createGameAfterSetup({
    matchId: "meister-campaign-opening",
    seed: "two-campaigns",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(corp),
    runnerDeck: buildEngineDeck(opposing),
  });
  state.traceRulesProfile = "modern_open";
  state = play(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const board = RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  for (const id of [502, 572, 521, 529, 477, 523]) board.withCorpCardInHq(id);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}

it("compares the two campaigns across an opening P3 recommendation", () => {
  const state = campaignOpening();
  const { summary } = diagnose(state, "Maestro");
  const trace = summary.probe.search!.strategicChoice!;
  const prices = trace.competition!;
  const old = diagnose(state, "Oldboy");
  const reference = summary.legal.find((a) => a.definition === 502)!;
  expect(old.summary.choice).toBe(reference.id);
  expect(old.summary.probe.independentActions).toBeUndefined();
  expect(trace.bindings[trace.reference]!.action).toBe(reference.id);
  expect(trace.bindings[trace.selected]!.action).toBe(summary.choice);
  expect(prices.reason).toBe("tie");
  expect(trace.actionReviews).toHaveLength(14);
  expect(prices.rows).toHaveLength(12);
  for (const definition of [521, 523]) {
    const install = summary.legal.find((a) => a.definition === definition)!;
    const review = trace.actionReviews!.find((r) => r.action === install.id)!;
    expect(review).toMatchObject({
      reason: "priced",
      effect: { credits: 5, clicks: 2, handCount: 5 },
    });
    expect(review.slots).toHaveLength(1);
    expect(review).toMatchObject({
      value: prices.rows!.find((r) => r.index === review.slots[0])!.total,
    });
  }
  for (const action of summary.legal) {
    const row = trace.actionReviews!.find((r) => r.action === action.id);
    expect(row?.reason).toBe(
      action.type === "end_turn"
        ? "unused_capacity"
        : action.type === "draw_card"
          ? "information_boundary"
          : "priced",
    );
    if (action.type === "end_turn") {
      expect(row).toMatchObject({ wait: { overload: 1 } });
      expect(
        summary.probe.independentActions!.legal.find(
          (a) => a.actionId === action.id,
        )?.completion,
      ).toEqual({ unusedClicks: 3, excessCards: 1 });
    }
  }
  const price = (definition: number, target?: string) => {
    const move = summary.legal.find(
      (a) => a.definition === definition && a.target === target,
    )!;
    const index = trace.bindings.findIndex((b) => b.action === move.id);
    return prices.rows!.find((r) => r.index === index)!;
  };
  // Both orders fund the same ICE. A different target with the same
  // search rank must not displace R&D after the financing action.
  const rd = price(477, "rd");
  expect(rd.total).toBeGreaterThan(price(477, "hq").total);
  expect(price(502).total).toBe(rd.total);
  expect(price(523, "new_remote").total).toBe(rd.total);
  expect(price(523, "new_remote").economicOpportunity).toMatchObject({
    status: "unpriced",
    netCreditAdvantage: 1,
    inactiveCampaign: {
      fundingGapAfterDefense: 4,
      fundedClickAdvantage: false,
    },
    runnerEffort: { totalClicks: 3, paymentIfRetained: 0 },
  });
  const bbs = price(521, "new_remote");
  expect(bbs.total).toBeLessThan(rd.total);
  expect(bbs.endings).toContainEqual(
    expect.objectContaining({
      path: [
        "install_card",
        "rez_card",
        "activated_card_ability",
        "install_card",
      ],
      total: bbs.total,
    }),
  );
  expect(bbs.endings!.some((end) => end.total < bbs.total)).toBe(true);
  expect(prices.leaders).toContain(rd.index);
  expect(prices.leaders).toContain(price(523, "new_remote").index);
  expect(prices.leaders).toContain(trace.reference);
  expect(summary.choice).toBe(reference.id);
  const reversed = diagnose(state, "Maestro", corp, true, false, true);
  expect(reversed.summary.after).toEqual(summary.after);
  expect(reversed.summary.choice).toBe(summary.choice);
  validateCompetitionPriceReceipt(trace);
  expect(summary.legal).toHaveLength(14);
  expect(trace.block).toBeNull();
  expect(trace.bindings.map((b) => b.action).sort()).toEqual(
    summary.legal
      .filter((a) => a.type !== "end_turn")
      .map((a) => a.id)
      .sort(),
  );
});

it("prices the same inactive root on the last click independently of the provider", () => {
  const opening = campaignOpening();
  releaseAiMatchRuntime(opening.matchId);
  try {
    const first = diagnose(opening, "Maestro", corp, true, true);
    const second = diagnose(first.state, "Maestro", corp, true, true);
    expect(
      second.summary.legal.find((a) => a.id === second.summary.choice),
    ).toMatchObject({
      definition: 477,
      target: "rd",
    });
    const last = diagnose(second.state, "Maestro", corp, true, true);
    const { summary } = last;
    const c = summary.probe.search!.strategicChoice!;
    const reference = c.bindings[c.reference]!.action;
    expect(summary.legal.find((a) => a.id === reference)?.definition).toBe(529);
    const review = c.actionReviews!.find((r) => r.action === reference)!;
    expect(review).toMatchObject({
      reason: "priced",
      effect: { credits: 8, clicks: 0, handCount: 3 },
      slots: [c.reference],
    });
    const result = validateCompetitionPriceReceipt(c);
    const row = result.rows!.find((price) => price.index === c.reference)!;
    expect(review).toMatchObject({ value: row.total });
    expect(row.total).toBe(-3);
    expect(summary.choice).toBe(reference);
    const defense = c.options[c.reference]!;
    expect(defense).toMatchObject({
      provider: "defense",
      rootActivation: "unpriced",
      outlook: { steps: [{ type: "install_card", inactiveRoot: true }] },
    });
    const install = getLegalActions(second.state, "corp").find(
      (a) => a.actionId === reference,
    )!;
    expect(c.bindings.filter((b) => b.action === reference)).toHaveLength(1);
    // The scheduler covers an already represented action only once. Use
    // the real general offer for this same card and site, but give both
    // providers only the current native endpoint for this price check.
    const earlier = first.summary.probe.search!.strategicChoice!;
    const start = first.summary.legal.find(
      (a) =>
        a.source === install.source && a.target === install.payload?.serverId,
    )!;
    const general =
      earlier.options[
        earlier.bindings.findIndex((b) => b.action === start.id)
      ]!;
    expect(general.provider).toBe("action");
    expect(general.immediate).toEqual(defense.immediate);
    const direct = { ...general, outlook: defense.outlook! };
    const pair = [defense, direct];
    expect(planPriceSlots(pair, 0, true).slots).toEqual([0, 1]);
    expect(planPriceSlots([defense], 0, false).hidden).toEqual([0]);
    const measured = compareLinearEndings(7, pair, 0);
    expect(measured.rows?.map((price) => price.total)).toEqual([
      row.total,
      row.total,
    ]);
    const built = play(second.state, install);
    expect(built.cardInstances[install.source]!.rezzed).toBe(false);
    expect(review).toMatchObject({
      effect: { credits: built.corp.credits, handCount: built.corp.hq.length },
    });
    const rez = getLegalActions(built, "corp").find(
      (a) => a.type === "rez_card" && a.source === install.source,
    )!;
    const active = play(built, rez);
    expect(active.cardInstances[install.source]!.rezzed).toBe(true);
    expect(active.corp.credits).toBe(built.corp.credits - 1);
    verifyReplay(second.state, active);
    // The alternative campaign can be built, but cannot spend the same
    // credits as Rock. Force the actual defense against a run on R&D.
    const campaign = getLegalActions(second.state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "new_remote" &&
        second.state.cardInstances[a.source]?.definitionId === 523,
    )!;
    const staged = play(second.state, campaign);
    const window = play(
      staged,
      getLegalActions(staged, "corp").find((a) => a.type === "end_turn")!,
    );
    const attack = play(
      window,
      getLegalActions(window, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      )!,
    );
    const defended = play(
      attack,
      getLegalActions(attack, "corp").find(
        (a) =>
          a.type === "rez_ice" &&
          attack.cardInstances[a.source]?.definitionId === 477,
      )!,
    );
    expect(defended.corp.credits).toBe(2);
    expect(defended.cardInstances[campaign.source]?.rezzed).toBe(false);
    expect(
      getLegalActions(defended, "corp").some(
        (a) => a.type === "rez_card" && a.source === campaign.source,
      ),
    ).toBe(false);
    verifyReplay(opening, defended);
    for (const move of summary.legal.filter(
      (a) => a.type === "gain_credit" || [521, 523].includes(a.definition!),
    )) {
      expect(c.actionReviews!.find((r) => r.action === move.id)?.reason).toBe(
        "priced",
      );
    }
    verifyReplay(opening, last.state);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

// Force only the ranking in this test. All generation, binding, cutover,
// execution and the subsequent observation still use the real runtime.
it("executes a non-recommended exact Engine command and expires it after one step", () => {
  const state = campaignOpening();
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":" + state.stateVersion + ":corp",
  });
  const action = input.legalActions.find(
    (a) =>
      state.cardInstances[a.source]?.definitionId === 572 &&
      a.payload?.serverId === "hq",
  )!;
  const options = simulationEngineRuntimeOptions(state, "corp");
  const mode = maestroDecisionOptions(
    input,
    createMaestroQuote(state, input, corp),
    () => {
      throw Error("unexpected preview");
    },
  );
  const request = mode.corpStrategyRequest!;
  const compare = request.compete!;
  request.compete = (...args) => {
    const comparison = compare(...args);
    const slot = args[1].findIndex((x) => x.binding.action === action.actionId);
    expect(args[1][slot]!.option.provider).toBe("action");
    expect(comparison.receipt.rows?.some((r) => r.index === slot)).toBe(true);
    comparison.receipt.leaders = [slot];
    comparison.receipt.reason = "change";
    return comparison;
  };
  releaseAiMatchRuntime(state.matchId);
  try {
    const decision = chooseAiAction(input, { ...options, ...mode });
    expect(decision.actionId).toBe(action.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.maestro_action");
    const after = play(state, action);
    expect(after.corp.credits).toBe(3);
    expect(after.corp.servers.find((s) => s.id === "hq")?.root).toContain(
      action.source,
    );
    verifyReplay(state, after);
    const next = diagnose(after, "Maestro", corp, true, true);
    expect(
      next.summary.probe.search?.strategicChoice?.actionReviews?.map(
        (x) => x.action,
      ),
    ).toEqual(next.summary.legal.map((a) => a.id));
    expect(next.summary.choice).not.toBe(action.actionId);
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});

function diagnose(
  state: GameState,
  bot: "Oldboy" | "Maestro",
  snapshot = corp,
  expanded = true,
  carryMemory = false,
  reverseOffers = false,
  scheduledLateWindow = false,
  compareSecondPayout?: (price: Price) => void,
) {
  if (!carryMemory) releaseAiMatchRuntime(state.matchId);
  let input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId:
      bot === "Oldboy" ? "corp-ai-v0.9-hard" : "corp-maestro-v0.1-hard",
    ownDeckSnapshot: snapshot,
    actionNumber: state.stateVersion,
    decisionId: `${state.matchId}:${state.stateVersion}:corp`,
  });
  if (scheduledLateWindow)
    input = { ...input, corpLateCampaignWindowAvailable: true };
  if (reverseOffers)
    input = {
      ...input,
      legalActions: [...input.legalActions].reverse(),
      playerView: {
        ...input.playerView,
        legalActions: [...input.playerView.legalActions].reverse(),
      },
    };
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  const previous = carryMemory
    ? residentPlanPortfolioSnapshot(input)
    : undefined;
  const options = simulationEngineRuntimeOptions(state, "corp");
  const quote = createMaestroQuote(state, input, snapshot);
  const context = quote({ kind: "context" });
  expect(context.kind).toBe("context");
  if (context.kind !== "context") throw Error("No native quote context");
  expect(context.value.version).toBe(input.playerView.stateVersion);
  expect(context.value.decisionId).toBe(input.decisionId);
  const mode =
    bot === "Maestro"
      ? maestroDecisionOptions(input, quote, (corpAgendaProbe) =>
          chooseAiAction(input, {
            ...options,
            persistTacticalPlanMemory: false,
            corpAgendaProbe,
          }),
        )
      : undefined;
  // Diagnostic comparison only: leave both changed Fachmodule active and
  // remove the new H-only independent-selection flag from the live quote request.
  if (!expanded && mode?.corpStrategyRequest)
    delete mode.corpStrategyRequest.independentActions;
  if (compareSecondPayout && mode?.corpStrategyRequest) {
    // Isolate a measured continuation for the older two-payout ranking
    // probe. The actual choice still uses all endings of each action.
    const request = mode.corpStrategyRequest;
    const compete = request.compete!;
    request.compete = (...args) => {
      const [source, entries, facts, reference, outlooks, sourceFor, flags] =
        args;
      const result = compete(...args);
      const slot = entries.findIndex((e) =>
        input.legalActions.some(
          (a) =>
            a.actionId === e.binding.action &&
            state.cardInstances[a.source]?.definitionId === 502,
        ),
      );
      const root =
        positionFirstAssessment(outlooks![slot]!) ?? outlooks![slot]!;
      const end = completedSiblings([root], "competition")
        .map((e) => e.outlook)
        .find(
          (o) =>
            o.steps.filter((s) => s.type === "play_operation").length === 2,
        )!;
      expect(end.after.cash).toBe(21);

      const restricted = compete(
        source,
        entries,
        {
          ...facts,
          alternatives: facts.alternatives.map((o, i) =>
            i === slot ? { ...o, outlook: end } : o,
          ),
        },
        reference,
        outlooks!.map((o, i) => (i === slot ? end : o)),
        sourceFor,
        flags,
      );
      compareSecondPayout(
        restricted.receipt.rows!.find((r) => r.index === slot)!,
      );
      return result;
    };
  }
  const observation = /^meister-[DE]-/.test(state.matchId)
    ? beginCorpObservation(input)
    : undefined;
  if (observation && mode?.corpStrategyRequest)
    mode.corpStrategyRequest.observation = observation;
  const strategy: ObservedCorpProbe = {
    ...mode?.corpAgendaProbe?.strategy,
    ownerDecisions: [],
    compareReserves: true,
    draws: [],
  };
  const probe: CorpAgendaProbe = { ...mode?.corpAgendaProbe, strategy };
  const before = hashState(state);
  const started = performance.now();
  try {
    const decision = chooseAiAction(input, {
      ...options,
      ...mode,
      corpAgendaProbe: probe,
    });
    expect(hashState(state)).toBe(before);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const engineSelection = applySimulationEngineSelection(
      state,
      "corp",
      decision,
      `meister-${state.matchId}-${bot}`,
    );
    const direct = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    if (!engineSelection) {
      expect(direct).toBeDefined();
      expect(plan.route).toMatchObject({
        actionId: direct!.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: plan.leafExecutorInstanceId,
        stepId: plan.selectedStep!.stepId,
      });
    }
    const r =
      engineSelection ??
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: direct!.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
    if (!r.ok) throw Error(JSON.stringify(r.error));
    const chosen =
      engineSelection?.ok && "receipt" in engineSelection
        ? engineSelection.receipt.selectedLegalAction
        : direct!;
    expect(input.legalActions.some((a) => a.actionId === chosen.actionId)).toBe(
      true,
    );
    expect(chosen.expiresAtStateVersion).toBe(state.stateVersion);
    expect(validateGameState(r.state).ok).toBe(true);
    verifyReplay(state, r.state);
    const elapsed = performance.now() - started;
    const audit = plan.turnPlanning;
    const modeTrace = {
      trial:
        bot !== "Maestro" || state.corp.clicks !== 2
          ? "not_entered"
          : mode?.corpProtectionOrder
            ? "early_order"
            : "trial_no_order",
      strategyRequest: !!mode?.corpStrategyRequest,
      quoteVersion: context.value.version,
      quoteDecisionMatches: context.value.decisionId === input.decisionId,
      deckMatches:
        input.ownDeckSnapshot?.deckHash === snapshot.deckHash &&
        input.ownDeckSnapshot?.deckSnapshotId === snapshot.deckSnapshotId,
    };
    const handFacts = input.playerView.own.gripOrHq.map((c) => {
      const hint = c.definitionId
        ? AI_HINTS_BY_CARD.get(c.definitionId)
        : undefined;
      const income =
        hint && c.definitionId
          ? readCampaignIncome(
              input,
              c,
              hint,
              corpUnsuccessfulRunIncomeProfile(c.definitionId),
              false,
            )
          : undefined;
      return {
        id: c.instanceId,
        definition: c.definitionId,
        roles: hint?.planRoles,
        quality: hint?.quality,
        effects: hint?.effects,
        income,
      };
    });
    const summary = {
      bot,
      ...(observation ? { observation } : {}),
      comparisonMode: expanded ? "expanded" : "modules_only",
      modeTrace,
      previousCommitment: previous?.turnPlanCommitment,
      currentCommitment:
        residentPlanPortfolioSnapshot(input)?.turnPlanCommitment,
      handFacts,
      position: state.matchId,
      stateVersion: state.stateVersion,
      turnSerial: state.turnSerial,
      credits: state.corp.credits,
      clicks: state.corp.clicks,
      runnerCredits: state.runner.credits,
      legal: input.legalActions.map((a) => ({
        id: a.actionId,
        type: a.type,
        source: a.source,
        definition: a.source
          ? state.cardInstances[a.source]?.definitionId
          : undefined,
        target: a.payload?.serverId,
        mode: a.payload?.placement,
        costs: a.costs,
        label: a.label,
      })),
      choice: chosen.actionId,
      owner: plan.selectedPlan?.moduleId,
      plan: plan.selectedPlan?.instanceId,
      step: plan.selectedStep?.stepId,
      route: plan.route,
      dispositions: plan.dispositions,
      heads: audit?.heads,
      lines: audit?.consideredLines,
      probe: strategy,
      resolution: probe.resolution,
      elapsedMs: Math.round(elapsed),
      after: {
        hash: hashState(r.state),
        credits: r.state.corp.credits,
        clicks: r.state.corp.clicks,
        randomCounter: r.state.randomCounter,
        version: r.state.stateVersion,
      },
      before: { hash: before, randomCounter: state.randomCounter },
    };
    const comparison = strategy.search?.strategicChoice;
    if (expanded && bot === "Maestro" && comparison && !comparison.block) {
      expect(comparison.actionReviews?.map((row) => row.action)).toEqual(
        summary.legal.map((a) => a.id),
      );
      for (const row of comparison.actionReviews!) {
        if (summary.legal.find((a) => a.id === row.action)?.type === "end_turn")
          continue;
        expect(
          row.slots.length,
          JSON.stringify([
            row.action,
            row.reason,
            summary.observation?.missedDefense?.filter(
              (m) => m.action === row.action,
            ),
          ]),
        ).toBeGreaterThan(0);
        expect(
          row.slots.every((i) => comparison.bindings[i]?.action === row.action),
        ).toBe(true);
      }
    }

    if (process.env.MEISTER_AUDIT)
      appendFileSync(process.env.MEISTER_AUDIT, JSON.stringify(summary) + "\n");
    return { decision, summary, state: r.state };
  } finally {
    if (!carryMemory) releaseAiMatchRuntime(state.matchId);
  }
}

it.each(positions)(
  "compares the two bots on synthetic position $id",
  (position) => {
    const state = fixture(position);
    diagnose(state, "Oldboy");
    diagnose(state, "Maestro");
  },
);

it.each(positions)(
  "compares only the changed Fachmodule on synthetic position $id",
  (position) => {
    const state = fixture(position);
    const oldboy = diagnose(state, "Oldboy", corp, false);
    const maestro = diagnose(state, "Maestro", corp, false);
    for (const result of [oldboy, maestro]) {
      if (!position.advanced) expect(result.summary.choice).toBe("cb");
      else {
        const campaign = result.summary.probe.resources?.campaigns?.find(
          (c) => c.definition === 523 && c.phase === "install",
        );
        expect(campaign?.deferredStart?.trashEffort).toMatchObject({
          route: "full_turn_paid_trash",
          fundingClicks: 3,
          totalClicks: 4,
        });
        // B's changed Fachmodule is intentionally not an A exact-choice oracle.
        expect(result.summary.choice).toBe(campaign?.action);
        expect(result.state.cardInstances[campaign!.source]).toMatchObject({
          rezzed: false,
        });
        expect(result.state.corp.clicks).toBe(state.corp.clicks - 1);
        expect(result.state.corp.credits).toBe(state.corp.credits);
      }
    }
  },
);

it.each([
  { cash: 2, effort: null, route: "not_visible_payable" },
  { cash: 4, effort: 4, route: "full_turn_paid_trash" },
  { cash: 5, effort: 3, route: "readily_paid_trash" },
  { cash: 12, effort: 1, route: "readily_paid_trash" },
])(
  "compares inactive campaign removal with a free credit at $cash Runner credits",
  ({ cash, effort, route }) => {
    const state = campaignOpening();
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(523);
    state.corp.clicks = 1;
    state.corp.credits = 12;
    state.runner.credits = cash;
    const { summary, state: next } = diagnose(state, "Maestro");
    const trace = summary.probe.search!.strategicChoice!;
    const install = summary.legal.find((a) => a.definition === 523)!;
    const credit = summary.legal.find((a) => a.type === "gain_credit")!;
    const index = trace.bindings.findIndex((b) => b.action === install.id);
    const row = trace.competition!.rows!.find((r) => r.index === index)!;
    expect(row.economicOpportunity).toMatchObject({
      kind: "deferred_campaign",
      status: cash === 12 ? "unpriced" : "conditional",
      netCreditAdvantage: 1,
      lossIfTrashed: -7,
      inactiveCampaign: {
        lossBeforeRez: -1,
        payouts: 4,
        netBeforePayback: -1,
        fundingGapAfterDefense: 0,
        fundedClickAdvantage: cash === 4 || cash === 5,
      },
      runnerEffort: {
        route,
        totalClicks: effort,
        paymentIfTrashed: 7,
        paymentIfRetained: 0,
      },
    });
    validateCompetitionPriceReceipt(trace);
    expect(summary.choice).toBe(cash === 12 ? credit.id : install.id);
    if (cash === 5) {
      expect(trace.bindings[trace.reference]!.action).toBe(credit.id);
      expect(trace.competition).toMatchObject({
        reason: "change",
        economicTie: {
          selected: index,
          reason: "conditional_net_credit_advantage_on_equal_board",
        },
      });
    }
    expect(next.corp.credits).toBe(cash === 12 ? 13 : 12);
    verifyReplay(state, next);
    if (cash === 5) {
      expect(diagnose(state, "Oldboy").summary.choice).toBe(credit.id);
      expect(
        diagnose(state, "Maestro", corp, true, false, true).summary.choice,
      ).toBe(install.id);
    }
  },
);

it("checks actual campaign payouts after a separately forced rez against keeping the credit", () => {
  const opening = campaignOpening();
  RealEngineFixtureBuilder.forState(opening)
    .withCorpHqSize(0)
    .withCorpCardInHq(523);
  opening.corp.clicks = 1;
  opening.corp.credits = 12;
  opening.runner.credits = 5;
  const { state: built, summary } = diagnose(opening, "Maestro");
  const source = summary.legal.find((a) => a.id === summary.choice)!.source;
  expect(built.cardInstances[source]!).toMatchObject({
    definitionId: 523,
    rezzed: false,
  });
  const credit = play(
    opening,
    getLegalActions(opening, "corp").find((a) => a.type === "gain_credit")!,
  );
  const active = play(
    built,
    getLegalActions(built, "corp").find(
      (a) => a.type === "rez_card" && a.source === source,
    )!,
  );
  expect(active.corp.credits - credit.corp.credits).toBe(-7);
  let current = active;
  for (let turn = 1; turn <= 4; turn++) {
    current = passRunnerAndDraw(
      play(
        current,
        getLegalActions(current, "corp").find((a) => a.type === "end_turn")!,
      ),
    );
    expect(current.corp.credits - credit.corp.credits).toBe(2 * turn - 7);
    expect(current.cardInstances[source]!.counters?.bit).toBe(12 - 2 * turn);
    expect(current.runner.credits).toBe(opening.runner.credits);
  }
  verifyReplay(opening, current);
});

it("places the deferred campaign face down when visible deterrence supports the conditional investment", () => {
  const state = fixture(positions[0]);
  state.runner.credits = 0;
  const chosen = diagnose(state, "Oldboy");
  const campaign = chosen.summary.probe.resources?.campaigns?.find(
    (c) => c.definition === 523 && c.phase === "install",
  );
  expect(campaign?.deferredStart).toMatchObject({
    futureRezCredits: 6,
    requiredPayouts: 4,
    conditionalCredits: 8,
    conditionalNetCredits: 1,
    ifTrashedBeforePayoutCredits: 0,
  });
  expect(chosen.summary.choice).toBe(campaign?.action);
  expect(chosen.state.corp.credits).toBe(state.corp.credits);
  expect(chosen.state.corp.clicks).toBe(state.corp.clicks - 1);
  expect(chosen.state.cardInstances[campaign!.source]).toMatchObject({
    rezzed: false,
    faceup: false,
  });
});

it("declines an affordable-to-trash campaign and preserves the actual credit decision", () => {
  const state = fixture(positions[0]);
  const chosen = diagnose(state, "Oldboy");
  const campaign = chosen.summary.probe.resources?.campaigns?.find(
    (c) => c.definition === 523 && c.phase === "install",
  );
  expect(campaign?.deferredStart).toBeUndefined();
  expect(chosen.summary.choice).toBe("cb");
  expect(chosen.state.corp.credits).toBe(state.corp.credits + 1);
});

it.each([
  { card: 538, payouts: 6, net: 1, admit: true },
  { card: 1227, payouts: 0, net: 0, admit: false },
])(
  "uses native finite terms and actual trash price for campaign $card",
  ({ card, payouts, net, admit }) => {
    const snapshot = standardSnapshot("standard_corp_ivory_bastion", card);
    const state = fixture(positions[0], card, snapshot);
    state.runner.credits = admit ? 0 : 3;
    const chosen = diagnose(state, "Oldboy", snapshot);
    const campaign = chosen.summary.probe.resources?.campaigns?.find(
      (c) => c.definition === card && c.phase === "install",
    );
    if (admit) {
      expect(campaign?.deferredStart).toMatchObject({
        requiredPayouts: payouts,
        conditionalNetCredits: net,
      });
      expect(chosen.summary.choice).toBe(campaign?.action);
      expect(chosen.state.cardInstances[campaign!.source]).toMatchObject({
        rezzed: false,
      });
    } else {
      expect(campaign?.deferredStart).toBeUndefined();
      expect(chosen.summary.choice).toBe("cb");
    }
  },
);

it("rechecks the actual rez offer, not the previous hidden-install forecast", () => {
  const state = fixture(positions[0]);
  state.runner.credits = 0;
  const install = diagnose(state, "Oldboy");
  const source = state.corp.hq.find(
    (id) => state.cardInstances[id]?.definitionId === 523,
  )!;
  expect(install.state.cardInstances[source]!.rezzed).toBe(false);
  const saving = diagnose(install.state, "Oldboy");
  expect(saving.summary.choice).toBe("cb");
  expect(saving.state.corp.credits).toBe(10);
  expect(saving.state.cardInstances[source]!.rezzed).toBe(false);
  const funded = fixture(positions[0]);
  funded.runner.credits = 0;
  funded.corp.credits = 13;
  const placed = diagnose(funded, "Oldboy");
  const installed = funded.corp.hq.find(
    (id) => funded.cardInstances[id]?.definitionId === 523,
  )!;
  expect(placed.state.cardInstances[installed]!.rezzed).toBe(false);
  const rezzed = diagnose(placed.state, "Oldboy");
  expect(rezzed.state.cardInstances[installed]).toMatchObject({
    rezzed: true,
    counters: { bit: 12 },
  });
  expect(rezzed.state.corp.credits).toBe(7);
  expect(rezzed.state.corp.clicks).toBe(placed.state.corp.clicks);
  let after = play(
    rezzed.state,
    getLegalActions(rezzed.state, "corp").find((a) => a.type === "end_turn")!,
  );
  after = play(
    after,
    getLegalActions(after, "runner").find((a) => a.type === "end_turn")!,
  );
  expect(after.corp.credits).toBe(9);
  expect(after.cardInstances[installed]!.counters?.bit).toBe(10);
  verifyReplay(funded, after);
});

it("retains the immediate scoring choice over a conditional campaign", () => {
  const state = fixture(positions[0]);
  state.runner.credits = 0;
  const definition = state.corp.rd
    .map((id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId),
    )
    .find(
      (d) => d?.type === "agenda" && d.advancementRequirement !== undefined,
    )!;
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r1",
    definition.id,
    definition.advancementRequirement!,
  );
  expect(validateGameState(state).ok).toBe(true);
  const chosen = diagnose(state, "Oldboy");
  const legal = chosen.summary.legal.find(
    (a) => a.id === chosen.summary.choice,
  )!;
  expect(legal.type).toBe("score_agenda");
  expect(legal.definition).toBe(definition.id);
});

it.each([
  { trash: false, runnerCash: 7, rezFirst: true },
  { trash: true, runnerCash: 7, rezFirst: true },
  { trash: true, runnerCash: 4, rezFirst: true },
  { trash: true, runnerCash: 4, rezFirst: false },
  { trash: true, runnerCash: 5, rezFirst: false },
  { trash: false, runnerCash: 4, rezFirst: false },
])(
  "proves access with retained or paid-trash campaign (trash=$trash, Runner $runnerCash, early rez=$rezFirst)",
  ({ trash, runnerCash, rezFirst }) => {
    const initial = fixture(positions[0]);
    initial.corp.credits = 13;
    initial.runner.credits = runnerCash;
    const source = initial.corp.hq.find(
      (id) => initial.cardInstances[id]?.definitionId === 523,
    )!;
    const find = (
      s: GameState,
      side: "corp" | "runner",
      type: string,
      predicate = (a: ReturnType<typeof getLegalActions>[number]) => true,
    ) => {
      const action = getLegalActions(s, side).find(
        (a) => a.type === type && predicate(a),
      );
      if (!action)
        throw new Error(
          `${s.timingPoint}:${type}:${JSON.stringify(getLegalActions(s, side).map((a) => a.type))}`,
        );
      return action;
    };
    let state = play(
      initial,
      find(
        initial,
        "corp",
        "install_card",
        (a) => a.source === source && a.payload?.serverId === "new_remote",
      ),
    );
    if (rezFirst) {
      state = play(
        state,
        find(state, "corp", "rez_card", (a) => a.source === source),
      );
    }
    state = play(state, find(state, "corp", "end_turn"));
    const runnerClicksBefore = state.runner.clicks;
    for (let earned = runnerCash; earned < 7; earned++) {
      state = play(state, find(state, "runner", "gain_credit"));
    }
    expect(state.runner.credits).toBe(7);
    expect(state.runner.clicks).toBe(runnerClicksBefore - (7 - runnerCash));
    state = play(
      state,
      find(state, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
    );
    for (
      let i = 0;
      i < 4 &&
      !getLegalActions(state, "runner").some((a) => a.type === "access_card");
      i++
    ) {
      const next =
        getLegalActions(state, "runner").find(
          (a) => a.type === "continue_run",
        ) ??
        getLegalActions(state, "corp").find((a) => a.type === "decline_rez");
      if (!next)
        throw new Error(`unexpected access window ${state.timingPoint}`);
      state = play(state, next);
    }
    state = play(state, find(state, "runner", "access_card"));
    if (runnerCash === 4) expect(state.runner.clicks).toBe(0);
    const before = state.runner.credits;
    const resolution = find(
      state,
      "runner",
      trash ? "trash_accessed_card" : "decline_trash",
    );
    expect(
      resolution.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    ).toBe(trash ? 7 : 0);
    state = play(state, resolution);
    // Karl earns one at successful run end, after the actual trash payment.
    expect(state.runner.credits).toBe(before - (trash ? 7 : 0) + 1);
    expect(state.corp.credits).toBe(rezFirst ? 7 : 13);
    state = play(state, find(state, "runner", "end_turn"));
    expect(state.corp.credits).toBe(rezFirst ? (trash ? 7 : 9) : 13);
    if (trash) expect(state.corp.archives).toContain(source);
    else if (rezFirst)
      expect(state.cardInstances[source]!.counters?.bit).toBe(10);
    else {
      expect(state.cardInstances[source]!.rezzed).toBe(false);
      expect(
        getLegalActions(state, "corp").some(
          (a) => a.type === "rez_card" && a.source === source,
        ),
      ).toBe(false);
    }
    verifyReplay(initial, state);
  },
);

function investmentFixture(
  active: boolean,
  credits: number,
  snapshot = corp,
  extra = 523,
) {
  const state = fixture(positions[0], extra, snapshot);
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerCredits(0)
    .withCorpCredits(credits)
    .withRezzedCorpIceOnServer("r1", 449);
  if (active)
    builder.withCorpRemoteRoot("r1", 541, 0, { rezzed: true, faceup: true });
  else
    builder
      .withCorpCardInHq(541)
      .withCorpCardInHq(536)
      .withCorpCardInHq(562)
      .withCorpCardInHq(567)
      .withCorpCardInHq(572);
  state.corp.clicks = 3;
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function chooseInvestmentStep(state: GameState, snapshot = corp) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v0.9-hard",
    ownDeckSnapshot: snapshot,
    eventTail: state.eventLog,
    actionNumber: state.stateVersion,
    decisionId: `${state.matchId}:${state.stateVersion}:corp`,
  });
  const before = hashState(state);
  const observer: ObservedCorpProbe = {
    ownerDecisions: [],
    compareReserves: true,
    draws: [],
  };
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: { strategy: observer },
  });
  expect(hashState(state)).toBe(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  if (process.env.MEISTER_AUDIT)
    appendFileSync(
      process.env.MEISTER_AUDIT,
      JSON.stringify({
        stateVersion: state.stateVersion,
        credits: state.corp.credits,
        clicks: state.corp.clicks,
        selected: action,
        executor,
        root: portfolio.rootForegroundInstanceId,
        lease: portfolio.turnPlanExecutionLease,
        heads: decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
        observer,
        decision: decision.selectedChoices,
      }) + "\n",
    );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  verifyReplay(state, result.state);
  return {
    decision,
    portfolio,
    exec: executor.moduleState as EconomyState,
    action,
    state: result.state,
  };
}

it("admits a protected Investment Firm setup and binds actual separate allocation with zero immediate pool gain", () => {
  const initial = investmentFixture(false, 25);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const source = initial.corp.hq[0]!;
    const comparison = chooseInvestmentStep(initial);
    expect(comparison.action.type).toBe("draw_card"); // genuine stronger P5 agenda search
    const installOffer = getLegalActions(initial, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "r1",
    )!;
    const headCandidate =
      comparison.decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads.find(
        (h) =>
          h.actionId === installOffer.actionId && h.moduleId === "corp.economy",
      );
    expect(headCandidate).toMatchObject({
      witnessValid: true,
      assessment: { effectivePriorityClass: "P6", withinClassValue: 20 },
    });
    const proposed = comparison.portfolio.instances.find(
      (p) => p.dedupeKey === `economy-credit-diversion:${source}:install:r1`,
    )!;
    expect((proposed.moduleState as EconomyState).signal).toMatchObject({
      deferredInvestment: {
        minimumDeposits: 3,
        requiredPayoutTurns: 6,
        conditionalNetCredits: 1,
        futureRezCredits: 1,
        futureRezPriceStatus: "printed_conditional",
      },
      payback: { projectedCredits: 0 },
    });
    // Controlled independent native application of the admitted exact offer,
    // not a claim that the BOT selected it over its genuine agenda search.
    releaseAiMatchRuntime(initial.matchId);
    const installed = play(initial, installOffer);
    expect(installed.cardInstances[source]!.rezzed).toBe(false);
    const rez = chooseInvestmentStep(installed);
    expect(rez.action).toMatchObject({ type: "rez_card", source });
    expect(rez.state.corp.credits).toBe(24);
    const head = chooseInvestmentStep(rez.state);
    expect(head.action.type).toBe("gain_credit");
    expect(head.exec.investmentGainContinuation).toMatchObject({
      sourceInstanceId: source,
      divertedCredits: 1,
      hostedCredits: 2,
      creditsBefore: 24,
    });
    expect(head.exec.liquidGainContinuation).toBeUndefined();
    expect(head.state.corp.credits).toBe(24);
    expect(head.state.pendingChoice?.resolutionKind).toBe(
      "corp_credit_gain_allocation",
    );
    const fake = applyAction(head.state, {
      matchId: head.state.matchId,
      side: "corp",
      actionId: getLegalActions(head.state, "corp").find(
        (a) => a.type === "resolve_choice",
      )!.actionId,
      clientKnownStateVersion: head.state.stateVersion,
      selectedChoices: {
        choiceId: head.state.pendingChoice!.choiceId,
        selectedOptionIds: ["not-an-offered-bank"],
      },
    });
    expect(fake.ok).toBe(false);
    const allocation = chooseInvestmentStep(head.state);
    expect(allocation.decision.selectedChoices?.selectedOptionIds).toEqual([
      "redirect_1",
    ]);
    expect(allocation.portfolio.executorInstanceId).toBe(
      head.portfolio.executorInstanceId,
    );
    expect(allocation.exec.investmentGainContinuation?.stepId).toBe(
      head.exec.investmentGainContinuation?.stepId,
    );
    expect(allocation.state.corp.credits).toBe(24);
    expect(
      allocation.state.cardInstances[source]!.counters?.recurring_credit,
    ).toBe(2);
    let next = play(
      allocation.state,
      getLegalActions(allocation.state, "corp").find(
        (a) => a.type === "end_turn",
      )!,
    );
    next = play(
      next,
      getLegalActions(next, "runner").find((a) => a.type === "end_turn")!,
    );
    expect(next.corp.credits).toBe(25);
    expect(next.cardInstances[source]!.counters?.recurring_credit).toBe(1);
    expect(next.pendingChoice?.resolutionKind).not.toBe(
      "corp_credit_gain_allocation",
    );
    verifyReplay(initial, next);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("keeps the selected immediate-liquidity promise and never redirects it to Investment Firm", () => {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion", 728);
  const initial = investmentFixture(true, 1, snapshot, 728);
  RealEngineFixtureBuilder.forState(initial).withCorpCardInHq(728);
  initial.corp.clicks = 1;
  releaseAiMatchRuntime(initial.matchId);
  try {
    const source = initial.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    const head = chooseInvestmentStep(initial, snapshot);
    expect(head.action.type).toBe("play_operation");
    expect(head.exec.liquidGainContinuation).toBeDefined();
    expect(head.exec.investmentGainContinuation).toBeUndefined();
    const choice = chooseInvestmentStep(head.state, snapshot);
    expect(choice.decision.selectedChoices?.selectedOptionIds).toEqual([
      "redirect_0",
    ]);
    expect(choice.portfolio.executorInstanceId).toBe(
      head.portfolio.executorInstanceId,
    );
    expect(choice.state.corp.credits).toBe(3);
    expect(
      choice.state.cardInstances[source]!.counters?.recurring_credit ?? 0,
    ).toBe(0);
    verifyReplay(initial, choice.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

function retainHandStock(state: GameState, keep: string[]) {
  for (const id of [...state.corp.rd]) {
    if (keep.includes(id)) continue;
    removeFromAllZones(state, id);
    ensureSpecialZones(state).removedFromGame.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      },
      faceup: true,
      rezzed: false,
    });
  }
}
function drawOpportunityFixture() {
  const state = fixture(positions[0]);
  state.corp.credits = 13;
  const keep = state.corp.rd.filter((id) =>
    [493, 502].includes(state.cardInstances[id]!.definitionId),
  );
  expect(keep).toHaveLength(6);
  retainHandStock(state, keep);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function currentStock(state: GameState) {
  return knownCorpRdDefinitionCounts(
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    }),
  );
}

it("Maestro selects an independently justified own-stock draw, hidden twins agree and the revealed card is replanned natively", () => {
  const first = drawOpportunityFixture();
  const second = structuredClone(first);
  const firstTop = first.corp.rd.find(
    (id) => first.cardInstances[id]!.definitionId === 502,
  )!;
  const secondTop = second.corp.rd.find(
    (id) => second.cardInstances[id]!.definitionId === 493,
  )!;
  first.corp.rd = [firstTop, ...first.corp.rd.filter((id) => id !== firstTop)];
  second.corp.rd = [
    secondTop,
    ...second.corp.rd.filter((id) => id !== secondTop),
  ];
  expect([...currentStock(first)!.entries()].filter(([, n]) => n > 0)).toEqual([
    [493, 3],
    [502, 3],
  ]);
  const twinInput = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(twinInput(first).playerView).toEqual(twinInput(second).playerView);
  expect(twinInput(first).legalActions).toEqual(twinInput(second).legalActions);
  expect([...currentStock(second)!.entries()]).toEqual([
    ...currentStock(first)!.entries(),
  ]);
  const oldboy = diagnose(first, "Oldboy");
  expect(oldboy.summary.choice).toBe("cb");
  for (const [initial, actualTop] of [
    [first, firstTop],
    [second, secondTop],
  ] as const) {
    const maestro = diagnose(initial, "Maestro");
    expect(maestro.summary.choice).toBe("c8");
    expect(maestro.summary.owner).toBe("corp.hand_and_agenda_management");
    expect(maestro.state.corp.hq).toContain(actualTop);
    expect(maestro.state.corp.credits).toBe(initial.corp.credits);
    expect(maestro.state.corp.clicks).toBe(1);
    const after = diagnose(maestro.state, "Maestro");
    const action = after.summary.legal.find(
      (a) => a.id === after.summary.choice,
    )!;
    expect(action).toMatchObject({ type: "play_operation", source: actualTop });
    expect(after.state.corp.credits - initial.corp.credits).toBe(
      initial.cardInstances[actualTop]!.definitionId === 502 ? 3 : 4,
    );
    verifyReplay(initial, after.state);
  }
});

it.each(["last_click", "full_hand", "reserve", "deck_end"] as const)(
  "keeps current money versus independent draw with %s",
  (mode) => {
    const state = drawOpportunityFixture();
    // Keep an inactive campaign immediately trashable without funding clicks.
    state.runner.credits = 12;
    if (mode === "last_click") state.corp.clicks = 1;
    if (mode === "full_hand")
      RealEngineFixtureBuilder.forState(state)
        .withCorpCardInHq(562)
        .withCorpCardInHq(567);
    if (mode === "reserve") state.corp.credits = 5;
    if (mode === "deck_end")
      for (const id of [...state.corp.rd].slice(1)) {
        removeFromAllZones(state, id);
        ensureSpecialZones(state).removedFromGame.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: {
            side: "special",
            zone: "removed_from_game",
            visibility: "public",
          },
          faceup: true,
          rezzed: false,
        });
      }
    expect(validateGameState(state).ok).toBe(true);
    const chosen = diagnose(state, "Maestro");
    expect(chosen.summary.choice).toBe("cb");
  },
);

it("preserves a real immediate winning score over the independent own-stock draw", () => {
  const state = drawOpportunityFixture();
  const agendas = state.specialZones!.removedFromGame.filter(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  );
  const target = agendas[0]!;
  const targetDef = planningCardFactsByDefinitionId(
    state.cardInstances[target]!.definitionId,
  )!;
  let score = 0;
  for (const id of agendas.slice(1)) {
    if (score + targetDef.agendaPoints! >= state.agendaPointsToWin) break;
    const points = planningCardFactsByDefinitionId(
      state.cardInstances[id]!.definitionId,
    )!.agendaPoints!;
    if (score + points >= state.agendaPointsToWin) continue;
    removeFromAllZones(state, id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
      advancementCounters: 0,
    });
    score += points;
  }
  expect(score + targetDef.agendaPoints!).toBeGreaterThanOrEqual(
    state.agendaPointsToWin,
  );
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r1",
    targetDef.id,
    targetDef.advancementRequirement!,
  );
  expect(validateGameState(state).ok).toBe(true);
  const chosen = diagnose(state, "Maestro");
  expect(
    chosen.summary.legal.find((a) => a.id === chosen.summary.choice)?.type,
  ).toBe("score_agenda");
  expect(chosen.state.winner).toBe("corp");
});

// B: true consecutive native decisions, preserving the previous decision memory.
it.each([4, 7])(
  "reconsiders free Maestro residual credit clicks with carried plan memory (Runner $0)",
  (runnerCash) => {
    const initial = fixture(positions[2]);
    initial.runner.credits = runnerCash; // exact A comparison and separate cheap trash control
    releaseAiMatchRuntime(initial.matchId);
    try {
      let state = initial;
      let previousChoice: string | undefined;
      for (
        let click = 0;
        click < 5 &&
        state.corp.clicks > 0 &&
        state.timingPoint === "corp_action.main" &&
        !state.pendingChoice;
        click++
      ) {
        const result = diagnose(state, "Maestro", corp, true, true);
        if (runnerCash === 7 && click === 0) {
          const receipt = result.summary.probe.search!.strategicChoice!;
          expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
            partial: true,
            reason: "tie",
          });
          const missing = structuredClone(receipt);
          Reflect.deleteProperty(missing.competition!, "searchCoverage");
          expect(() => validateCompetitionPriceReceipt(missing)).toThrow(
            "corp_explanation:comparison_coverage",
          );
        }
        if (click > 0 && previousChoice === "cb") {
          const prior = result.summary.previousCommitment!;
          expect(prior).toBeDefined();
          const recipient = prior.phases[prior.cursor.phaseIndex]?.root;
          if (recipient?.moduleId === "corp.defend_servers") {
            expect(recipient.milestoneId).toBe("ice_installed_rez_ready");
            // An uncommitted defense is a recommendation on the next click.
            const comparison = result.summary.probe.search!.strategicChoice!;
            expect(comparison.block).toBeNull();
            expect(comparison.bindings[comparison.selected]!.action).toBe(
              result.summary.choice,
            );
            expect(comparison.options.some((o) => o.installation)).toBe(true);
            validateCompetitionPriceReceipt(comparison);
          } else {
            expect(recipient?.moduleId).toBe("corp.economy");
            expect(
              result.summary.probe.search?.strategicChoice?.block,
            ).not.toBe("retained");
          }
        }
        state = result.state;
        previousChoice = result.summary.choice;
      }
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  },
);

// One additional non-income own card is legal stock, not an observed top.
it("prices mixed own stock and replans after a physically different hidden draw", () => {
  const first = drawOpportunityFixture();
  const other = first.specialZones!.removedFromGame.find(
    (id) =>
      planningCardFactsByDefinitionId(first.cardInstances[id]!.definitionId)
        ?.type === "ice",
  )!;
  removeFromAllZones(first, other);
  first.corp.rd.push(other);
  Object.assign(first.cardInstances[other]!, {
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  });
  const twin = structuredClone(first);
  const good = first.corp.rd.find(
    (id) => first.cardInstances[id]!.definitionId === 493,
  )!;
  first.corp.rd = [good, ...first.corp.rd.filter((id) => id !== good)];
  twin.corp.rd = [other, ...twin.corp.rd.filter((id) => id !== other)];
  const input = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(validateGameState(first).ok).toBe(true);
  expect(input(first).playerView).toEqual(input(twin).playerView);
  expect(input(first).legalActions).toEqual(input(twin).legalActions);
  expect(diagnose(first, "Oldboy").summary.choice).toBe("cb");
  for (const [state, top] of [
    [first, good],
    [twin, other],
  ] as const) {
    const result = diagnose(state, "Maestro");
    expect(result.summary.choice).toBe("c8");
    const competition =
      result.summary.probe.search?.strategicChoice?.competition;
    expect(
      validateCompetitionPriceReceipt(
        result.summary.probe.search!.strategicChoice!,
      ),
    ).toMatchObject({ reason: "conditional_reference", partial: false });
    const noCoverage = structuredClone(
      result.summary.probe.search!.strategicChoice!,
    );
    Reflect.deleteProperty(noCoverage.competition!, "searchCoverage");
    expect(() => validateCompetitionPriceReceipt(noCoverage)).toThrow(
      "corp_explanation:comparison_coverage",
    );
    expect(competition).toMatchObject({
      reason: "conditional_reference",
      estimates: expect.arrayContaining([
        expect.objectContaining({
          index: expect.any(Number),
          draw: expect.objectContaining({
            status: "conditional_estimate",
            affordableCopies: 6,
            expectedTwoActionNet: { numerator: 22, denominator: 7 },
          }),
        }),
      ]),
    });
    expect(result.state.corp.hq).toContain(top);
    expect(result.state.corp.credits).toBe(state.corp.credits);
    const follow = diagnose(result.state, "Maestro");
    if (top === good) {
      expect(
        follow.summary.legal.find((a) => a.id === follow.summary.choice)
          ?.source,
      ).toBe(good);
      expect(follow.state.corp.credits).toBe(state.corp.credits + 4);
    } else {
      expect(follow.summary.choice).toBe("cb");
      expect(follow.state.corp.credits).toBe(state.corp.credits + 1);
    }
    verifyReplay(state, follow.state);
  }
});

it("compares the same first measured paths in reversed legal-offer order within the shared budget", () => {
  const state = fixture(positions[2]);
  const a = diagnose(state, "Maestro"),
    b = diagnose(state, "Maestro", corp, true, false, true);
  expect(b.summary.choice).toBe(a.summary.choice);
  expect(b.summary.after).toEqual(a.summary.after);
  const compare = (r: typeof a) =>
    r.summary.probe.search?.strategicChoice?.competition;
  const first = compare(a),
    second = compare(b);
  if (
    !first ||
    !second ||
    !("searchCoverage" in first) ||
    !("searchCoverage" in second)
  )
    throw Error("Missing fair comparison evidence");
  expect(
    first.searchCoverage?.reduce((n, x) => n + x.visits, 0),
  ).toBeLessThanOrEqual(Math.max(24, first.searchCoverage!.length * 4));
  expect(first.searchCoverage?.filter((x) => x.firstMeasured)).toHaveLength(
    a.summary.legal.filter(
      (a) => a.type !== "end_turn" && a.type !== "draw_card",
    ).length,
  );
  expect(first.comparisonScope).toBe("first_measured_paths");
  const receipt = a.summary.probe.search!.strategicChoice!;
  expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
    partial: true,
    economicTie: { reason: "conditional_net_credit_advantage_on_equal_board" },
  });
  const wrong = structuredClone(receipt);
  if (
    wrong.competition &&
    "economicTie" in wrong.competition &&
    wrong.competition.economicTie
  )
    wrong.competition.economicTie.selected = -1;
  expect(() => validateCompetitionPriceReceipt(wrong)).toThrow(
    "corp_explanation:economic_tie",
  );
  const missing = structuredClone(receipt);
  Reflect.deleteProperty(missing.competition!, "searchCoverage");
  expect(() => validateCompetitionPriceReceipt(missing)).toThrow(
    "corp_explanation:comparison_coverage",
  );
  const tampered = structuredClone(receipt);
  if (tampered.competition && "estimates" in tampered.competition) {
    const row = tampered.competition.estimates?.find((e) => e.draw);
    if (!row?.draw) throw Error("Missing draw estimate");
    // Replace the receipt's copy without mutating its shared original offer
    // fact (structuredClone preserves aliases before serialization).
    row.draw = {
      ...row.draw,
      expectedTwoActionNet: { numerator: 999, denominator: 1 },
    };
  }
  expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
    "corp_explanation:comparison_coverage",
  );

  expect(second.searchCoverage).toEqual(first.searchCoverage);
  expect(second?.rows).toEqual(first?.rows);
  expect(second.estimates).toEqual(first.estimates);
});

it("prefers the known credit when mixed lawful stock has insufficient income density", () => {
  const state = drawOpportunityFixture();
  const others = state
    .specialZones!.removedFromGame.filter(
      (id) =>
        planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
          ?.type === "ice",
    )
    .slice(0, 12);
  expect(others).toHaveLength(12);
  for (const id of others) {
    removeFromAllZones(state, id);
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  expect(validateGameState(state).ok).toBe(true);
  // The same stock still favors the campaign if trashing it costs a funding click.
  const campaign = diagnose(state, "Maestro");
  expect(campaign.summary.legal.find(a => a.id === campaign.summary.choice)).toMatchObject({
    type: "install_card",
    definition: 523,
  });
  expect(campaign.summary.probe.search?.strategicChoice?.competition).toMatchObject({
    economicTie: { reason: "conditional_net_credit_advantage_on_equal_board" },
  });
  state.runner.credits = 12;
  const chosen = diagnose(state, "Maestro");
  expect(chosen.summary.choice).toBe("cb");
  expect(
    chosen.summary.probe.search?.strategicChoice?.competition,
  ).toMatchObject({
    estimates: expect.arrayContaining([
      expect.objectContaining({
        index: expect.any(Number),
        draw: expect.objectContaining({
          status: "conditional_estimate",
          affordableCopies: 6,
          expectedTwoActionNet: { numerator: 33, denominator: 18 },
        }),
      }),
    ]),
  });
  expect(chosen.state.corp.credits).toBe(state.corp.credits + 1);
});

it("uses the current HQ access quote and stock-point bounds without seeing an agenda on top", () => {
  const first = fixture(positions[0]);
  const twin = structuredClone(first);
  const agenda = first.corp.rd.find(
    (id) =>
      planningCardFactsByDefinitionId(first.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  )!;
  const other = first.corp.rd.find(
    (id) =>
      planningCardFactsByDefinitionId(first.cardInstances[id]!.definitionId)
        ?.type !== "agenda",
  )!;
  first.corp.rd = [agenda, ...first.corp.rd.filter((id) => id !== agenda)];
  twin.corp.rd = [other, ...twin.corp.rd.filter((id) => id !== other)];
  const input = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(input(first).playerView).toEqual(input(twin).playerView);
  expect(input(first).legalActions).toEqual(input(twin).legalActions);
  const a = diagnose(first, "Maestro"),
    b = diagnose(twin, "Maestro");
  expect(a.summary.choice).toBe("cb");
  expect(b.summary.choice).toBe(a.summary.choice);
  const estimate = (r: typeof a) => {
    const c = r.summary.probe.search?.strategicChoice?.competition;
    if (!c || !("estimates" in c)) throw Error("Missing draw estimate");
    return c.estimates?.find((e) => e.draw)?.draw;
  };
  expect(estimate(a)).toEqual(estimate(b));
  expect(estimate(a)).toMatchObject({
    status: "unpriced",
    reason: "hq_agenda_exposure_unpriced",
    hqRisk: {
      currentHqAccessCount: 1,
      currentConditionalExposure: { expectedPoints: 0, maximumPoints: 0 },
      futureAccessRequiresRequote: true,
      stock: {
        agendaDrawFrequency: { numerator: 7, denominator: 46 },
        addedPointsIfStolenUpper: { numerator: 22, denominator: 46 },
        maximumAddedPoints: 4,
      },
      fixedCountScenario: {
        before: { numerator: 0, denominator: 3 },
        after: { numerator: 22, denominator: 184 },
      },
    },
  });
});

// C: same lawful mixed stock, actual active HQ protection differs. No top
// identity is supplied to the decision; the native draw reveals it afterwards.
it("draws mixed stock containing an agenda only behind a proved visible HQ stop", () => {
  const first = drawOpportunityFixture();
  const agenda = first.specialZones!.removedFromGame.find((id) => {
    const f = planningCardFactsByDefinitionId(
      first.cardInstances[id]!.definitionId,
    );
    return (
      f?.type === "agenda" && (f.agendaPoints ?? 99) < first.agendaPointsToWin
    );
  })!;
  expect(agenda).toBeDefined();
  removeFromAllZones(first, agenda);
  first.corp.rd.push(agenda);
  Object.assign(first.cardInstances[agenda]!, {
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  });
  const hqIce = first.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  Object.assign(first.cardInstances[hqIce]!, { faceup: true, rezzed: true });
  const twin = structuredClone(first),
    exposed = structuredClone(first);
  const good = first.corp.rd.find(
    (id) => first.cardInstances[id]!.definitionId === 493,
  )!;
  first.corp.rd = [good, ...first.corp.rd.filter((id) => id !== good)];
  twin.corp.rd = [agenda, ...twin.corp.rd.filter((id) => id !== agenda)];
  Object.assign(exposed.cardInstances[hqIce]!, {
    faceup: false,
    rezzed: false,
  });
  const input = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(input(first).playerView).toEqual(input(twin).playerView);
  expect(input(first).legalActions).toEqual(input(twin).legalActions);
  for (const [state, top] of [
    [first, good],
    [twin, agenda],
  ] as const) {
    expect(validateGameState(state).ok).toBe(true);
    const result = diagnose(state, "Maestro");
    expect(
      result.summary.probe.search?.strategicChoice?.competition,
    ).toMatchObject({
      estimates: expect.arrayContaining([
        expect.objectContaining({
          draw: expect.objectContaining({
            status: "conditional_estimate",
            affordableCopies: 6,
            hqRisk: expect.objectContaining({
              safeAgendaDraw: true,
              visibleAccess: { numerator: 0, denominator: 1 },
            }),
          }),
        }),
      ]),
    });
    expect(result.summary.choice).toBe("c8");
    expect(result.state.corp.hq).toContain(top);
    const continued = diagnose(result.state, "Maestro");
    expect(continued.summary.before.hash).toBe(result.summary.after.hash);
    verifyReplay(state, continued.state);
  }
  const no = diagnose(exposed, "Maestro");
  expect(no.summary.choice).not.toBe("c8");
  expect(no.summary.probe.search?.strategicChoice?.competition).toMatchObject({
    estimates: expect.arrayContaining([
      expect.objectContaining({
        draw: expect.objectContaining({
          status: "unpriced",
          reason: "hq_agenda_exposure_unpriced",
        }),
      }),
    ]),
  });
});

it("C compares the carried campaign with all measured leaders in both offer orders", () => {
  const initial = fixture(positions[2]);
  const run = (reverse: boolean) => {
    releaseAiMatchRuntime(initial.matchId);
    const installed = diagnose(initial, "Maestro", corp, true, true, reverse);
    const next = diagnose(
      installed.state,
      "Maestro",
      corp,
      true,
      true,
      reverse,
    );
    const receipt = next.summary.probe.search!.strategicChoice!;
    const c = receipt.competition!;
    expect(c).toMatchObject({
      reason: "reference",
      economicTie: {
        reason: "conditional_net_credit_advantage_on_equal_board",
      },
    });
    expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
      partial: false,
      reason: "reference",
    });
    const reference = c.rows!.find((r) => r.index === receipt.reference)!;
    const top = c.rows!.filter(
      (r) => r.total === Math.max(...c.rows!.map((x) => x.total)),
    );
    expect(top.filter((r) => r.economicOpportunity)).toHaveLength(3);
    expect(top).toContain(reference);
    expect(reference.economicOpportunity?.kind).toBe("deferred_campaign");
    // Check the older strict-leader rule separately. The larger search now
    // reaches the campaign's payoff, so that rule must not decide this turn.
    const weaker = c.rows!.find((r) => r.total < reference.total)!;
    const former = c.rows!.filter(
      (r) =>
        r === weaker ||
        r.economicOpportunity?.kind === "residual_credit" ||
        r.economicOpportunity?.kind === "credit_diversion_setup",
    );
    expect(former).toHaveLength(3);
    const isolated = rankCorpPlans(
      former,
      weaker.index,
      undefined,
      undefined,
      undefined,
      true,
    );
    expect(isolated.economicTie?.reason).toBe(
      "strict_leader_known_credit_over_unpriced_setup",
    );
    expect(next.summary.choice).toBe(receipt.bindings[reference.index]!.action);
    expect(next.state.corp.credits).toBe(installed.state.corp.credits - 6);
    const continued = diagnose(
      next.state,
      "Maestro",
      corp,
      true,
      true,
      reverse,
    );
    verifyReplay(initial, continued.state);
    return {
      selected: next.summary.choice,
      rows: c.rows,
      after: next.summary.after,
      continued: continued.summary.after,
    };
  };
  try {
    expect(run(false)).toEqual(run(true));
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("C records a one-click completed comparison after the actual campaign install", () => {
  const initial = fixture(positions[3]);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const installed = diagnose(initial, "Maestro", corp, true, true);
    const next = diagnose(installed.state, "Maestro", corp, true, true);
    expect(
      validateCompetitionPriceReceipt(
        next.summary.probe.search!.strategicChoice!,
      ),
    ).toMatchObject({ partial: false });
    verifyReplay(initial, next.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("C retains the reference among fully measured tied leaders after installation with fewer alternatives", () => {
  const initial = fixture(positions[2]);
  const unused = initial.corp.hq.find(
    (id) => initial.cardInstances[id]!.definitionId === 477,
  )!;
  expect(unused).toBeDefined();
  removeFromAllZones(initial, unused);
  ensureSpecialZones(initial).removedFromGame.push(unused);
  Object.assign(initial.cardInstances[unused]!, {
    zone: { side: "special", zone: "removed_from_game", visibility: "public" },
    faceup: true,
    rezzed: false,
  });
  expect(validateGameState(initial).ok).toBe(true);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const installed = diagnose(initial, "Maestro", corp, true, true);
    const next = diagnose(installed.state, "Maestro", corp, true, true);
    const r = next.summary.probe.search!.strategicChoice!;
    const c = r.competition!;
    expect(c).toMatchObject({
      comparisonScope: "completed_search",
      reason: "reference",
      economicTie: {
        reason: "conditional_net_credit_advantage_on_equal_board",
      },
    });
    const ref = c.rows!.find((row) => row.index === r.reference)!;
    const top = c.rows!.filter(
      (row) => row.total === Math.max(...c.rows!.map((x) => x.total)),
    );
    expect(top.filter((r) => r.economicOpportunity)).toHaveLength(3);
    expect(top.filter((r) => r.optionalPlacement)).toHaveLength(1);
    expect(top.filter((r) => r.economicOpportunity === undefined)).toHaveLength(
      2,
    );
    expect(top).toContain(ref);
    expect(validateCompetitionPriceReceipt(r)).toMatchObject({
      partial: false,
      reason: "reference",
    });
    expect(
      next.summary.legal.find((a) => a.id === next.summary.choice)?.type,
    ).toBe("rez_card");
    verifyReplay(initial, next.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it.each([
  { credits: 12, runnerGain: false, gap: 5, admit: true },
  { credits: 12, runnerGain: true, gap: 5, admit: false },
  { credits: 16, runnerGain: true, gap: 1, admit: false },
  { credits: 17, runnerGain: true, gap: 0, admit: true },
  { credits: 17, runnerGain: true, breaker: true, admit: false },
])(
  "prices a deferred ICE stop and central reserve before a late campaign ($credits/$runnerGain/$breaker)",
  ({ credits, runnerGain, gap, admit, breaker }) => {
    const initial = fixture(positions[3]);
    releaseAiMatchRuntime(initial.matchId);
    initial.corp.credits = credits;
    if (breaker) {
      RealEngineFixtureBuilder.forState(initial).withRunnerProgramInstalled(
        141,
      );
      initial.runner.memoryUsed += 1;
      expect(validateGameState(initial)).toEqual({ ok: true, errors: [] });
    }
    const fromHq = (definitionId: number) =>
      initial.corp.hq.find(
        (id) => initial.cardInstances[id]!.definitionId === definitionId,
      )!;
    const source = fromHq(523);
    const ice = fromHq(477);
    let state = initial;
    for (const [card, serverId] of [
      [source, "new_remote"],
      [ice, "r1"],
    ] as const) {
      state = play(
        state,
        getLegalActions(state, "corp").find(
          (a) =>
            a.type === "install_card" &&
            a.source === card &&
            a.payload?.serverId === serverId,
        )!,
      );
    }
    state = play(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
    );
    for (let i = 0; i < 4; i++) {
      state = play(
        state,
        getLegalActions(state, "runner").find(
          (a) => a.type === (runnerGain ? "gain_credit" : "draw_card"),
        )!,
      );
    }
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
      profileId: "corp-maestro-v0.1-hard",
    });
    const fort = input.playerView.servers.find((s) => s.id === "r1")!;
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_card" && a.source === source,
    )!;
    const quote = campaignIceProtection(input, fort, 6);
    expect(quote).toMatchObject({
      status: breaker ? "contestable" : gap ? "shortfall" : "funded",
      ...(gap ? { gap } : {}),
      ...(!breaker ? { iceCredits: 6, reserved: 5 } : {}),
      campaignCost: 6,
      available: credits - 6,
      stateVersion: state.stateVersion,
    });
    const eligible = lateCorpCampaignRezActions(input);
    expect(eligible.includes(rez.actionId)).toBe(admit);
    if (admit) {
      state = play(state, rez);
      expect(state.corp.credits).toBe(credits - 6);
    }
    expect(state.cardInstances[ice]!.rezzed).toBe(false);
    verifyReplay(initial, state);
    releaseAiMatchRuntime(initial.matchId);
  },
);

it("C waits on exposed paid campaign only with the actual scheduled-controller capability", () => {
  const initial = fixture(positions[4]);
  releaseAiMatchRuntime(initial.matchId);
  const placed = diagnose(initial, "Maestro", corp, true, true);
  try {
    const source = placed.summary.legal.find(
      (a) => a.id === placed.summary.choice,
    )!.source!;
    expect(placed.state.cardInstances[source]!.rezzed).toBe(false);
    expect(placed.state.corp.clicks).toBe(0);
    const immediate = diagnose(placed.state, "Maestro");
    expect(immediate.state.cardInstances[source]!.rezzed).toBe(true);
    const wait = diagnose(
      placed.state,
      "Maestro",
      corp,
      true,
      false,
      false,
      true,
    );
    expect(
      wait.summary.legal.find((a) => a.id === wait.summary.choice)?.type,
    ).toBe("end_turn");
    expect(wait.state.cardInstances[source]!.rezzed).toBe(false);
    expect(wait.state.corp.credits).toBe(placed.state.corp.credits);
    verifyReplay(placed.state, wait.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("C keeps the same controller scheduling capability across a certified native preview", () => {
  const initial = fixture(positions[2]);
  const input = buildAiDecisionInput(initial, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
  });
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "new_remote" &&
      initial.cardInstances[a.source!]?.definitionId === 523,
  )!;
  expect(install).toBeDefined();
  const projected = (enabled: boolean) => {
    const controller = enabled
      ? { ...input, corpLateCampaignWindowAvailable: true as const }
      : input;
    const quote = createMaestroQuote(initial, controller, corp);
    const step = quote({ kind: "start", head: install.actionId });
    expect(step).toMatchObject({
      kind: "step",
      value: { known: true, terminal: false },
    });
    const result = quote({
      kind: "position",
      head: install.actionId,
      path: [],
    });
    if (result.kind !== "position") throw Error("Missing certified projection");
    return result.value;
  };
  const enabled = projected(true),
    disabled = projected(false);
  expect(enabled.corpLateCampaignWindowAvailable).toBe(true);
  expect(disabled.corpLateCampaignWindowAvailable).toBeUndefined();
  expect(enabled.playerView).toEqual(disabled.playerView);
  expect(enabled.legalActions).toEqual(disabled.legalActions);
  const native = play(
    initial,
    getLegalActions(initial, "corp").find(
      (a) => a.actionId === install.actionId,
    )!,
  );
  expect(native.stateVersion).toBe(enabled.playerView.stateVersion);
  expect(native.corp.credits).toBe(enabled.playerView.own.credits);
  const direct = diagnose(native, "Maestro", corp, true, false, false, true);
  expect(
    direct.summary.probe.resources?.campaigns?.find(
      (c) => c.definition === 523 && c.phase === "rez",
    )?.result,
  ).toBe("campaign_wait_for_paid_runner_window");
});

/** D: controlled synthetic starts; all selected and continuation actions are
 * native. The actual opening stock is kept, and no hidden identity is used. */
// Midgame, after the opening window. A wall breaker can reach R&D.
// The same code gate could either secure R&D or shelter an agenda.
type MidgameSetup = {
  corrosion?: boolean;
  hqMulti?: boolean;
  multiAccess?: boolean;
  runnerCredits?: number;
  cash?: number;
  breaker?: boolean;
  ice?: number;
  multiple?: boolean;
  remote?: boolean;
  clicks?: number;
  installedRd?: number;
  cards?: number[];
};

function meisterEMidgame({
  corrosion = true,
  hqMulti = false,
  multiAccess = true,
  runnerCredits = 7,
  cash = 13,
  breaker = false,
  ice = 442,
  multiple = false,
  remote = true,
  clicks = 3,
  installedRd = 477,
  cards = [424, 582, 493, 567, ice],
}: MidgameSetup = {}) {
  let state = createGameAfterSetup({
    matchId: "meister-E-midgame",
    seed: "meister-E",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(corp),
    runnerDeck: buildEngineDeck(runner),
  });
  state.traceRulesProfile = "modern_open";
  state = play(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state.turnSerial = 8;
  state.corpDevelopment.turnSerial = 8;
  state.corp.clicks = clicks;
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(cash)
    .withRunnerCredits(runnerCredits)
    .withCorpIceOnServer("hq", 457)
    .withRezzedCorpIceOnServer("rd", installedRd);
  if (remote) board.withCorpIceOnServer("r1", 449);
  if (multiAccess) installRunnerHardwareForTest(state, 351);
  if (hqMulti) installRunnerHardwareForTest(state, 341);
  if (corrosion) board.withRunnerProgramInstalled(141);
  if (breaker) board.withRunnerProgramInstalled(226);
  state.runner.memoryUsed = Number(corrosion) + Number(breaker);
  for (const id of cards) board.withCorpCardInHq(id);
  if (multiple) board.withCorpCardInHq(432);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

// By default, the same observable budget, agenda, installed cards and
// remaining stock as decision 24. Independent seed and plan history.
function offensiveMidgame(
  multiAccess: boolean,
  options: Pick<MidgameSetup, "cash" | "breaker" | "cards" | "runnerCredits"> = {},
) {
  const state = meisterEMidgame({ multiAccess, ...options });
  RealEngineFixtureBuilder.forState(state).withRunnerResourceInstalled(390, {
    bit: 6,
  });
  for (const definition of [493, 502]) {
    const id = state.corp.rd.find(
      (i) => state.cardInstances[i]!.definitionId === definition,
    )!;
    removeFromAllZones(state, id);
    state.corp.archives.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
    });
  }
  expect(state.corp.rd).toHaveLength(42);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function rdRaceStart(runnerCredits: number, stolen = 405) {
  const state = meisterEMidgame({
    runnerCredits,
    cards: [432, 582, 493, 567, 442],
  });
  for (const [side, definition] of [
    ["corp", 432],
    ["runner", stolen],
  ] as const) {
    const scored = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    )!;
    removeFromAllZones(state, scored);
    state[side].scoreArea.push(scored);
    Object.assign(state.cardInstances[scored]!, {
      zone: { side, zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
  }
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it.each([7, 8])(
  "compares the immediate score race against R&D at %i credits",
  (credits) => {
    const start = rdRaceStart(credits);
    releaseAiMatchRuntime(start.matchId);
    try {
      const a = diagnose(start, "Maestro", corp, true, true);
      expect(a.summary.owner).toBe("corp.defend_servers");
      const c = a.summary.probe.search!.strategicChoice!;
      expect(c.bindings[c.selected]?.site).toBe(
        credits === 7 ? "new_remote" : "rd",
      );
      expect(c.block).toBe("priority");
      expect(c.values).toBeNull();
      expect(c.protectedFortPrices?.currentRdBreach).toMatchObject({
        sufficient: "6",
        combinations: "861",
      });
      if (credits === 8) {
        expect(c.protectedFortPrices?.scoreRace).toBeUndefined();
        expect(c.offense?.[0]?.reason).toBe("runner_can_win");
        verifyReplay(start, a.state);
        return;
      }
      const result = validateCompetitionPriceReceipt(c);
      expect(result.reason).toBe("change");
      expect(c.offense?.find((row) => row.index === c.selected)).toMatchObject({
        reason: "score_race",
        response: "win_next",
      });
      const winner = result.rows!.find((row) => row.index === c.selected)!;
      expect(winner.rdRace?.price).toBeCloseTo((238 * 6) / 861);
      expect(winner.schedule?.opportunity?.remainingPoints).toBe(0);
      const tampered = structuredClone(c);
      tampered.competition!.rows!.find(
        (row) => row.index === c.selected,
      )!.rdRace!.price = 0;
      expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
        "corp_explanation:rd_priority",
      );
      const install = diagnose(a.state, "Maestro", corp, true, true);
      const next = install.summary.probe.search!.strategicChoice!;
      expect(next.protectedFortPrices?.followUp).toMatchObject({
        index: next.selected,
        timing: 13,
        price: winner.rdRace!.price,
      });
      expect(next.competition).toBeUndefined();
      expect(provesRdPriorityChange(next)).toBe(true);
      const invalid = structuredClone(next);
      invalid.protectedFortPrices!.followUp!.schedule.funding = 1;
      expect(provesRdPriorityChange(invalid)).toBe(false);
      let state = diagnose(install.state, "Maestro", corp, true, true).state;
      const agenda = state.corp.servers.find((s) => s.id === "r2")!.root[0]!;
      expect(state.cardInstances[agenda]?.advancementCounters).toBe(1);
      state = play(state, read(state, "corp", "end_turn"));
      const scanner = state.corp.servers.find((s) => s.id === "r2")!.ice[0]!;
      state = play(state, read(state, "runner", "start_run", undefined, "r2"));
      state = defendRun(state, scanner);
      expect(state.corp.credits).toBe(5);
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; ++i)
        state = diagnose(state, "Maestro", corp, true, true).state;
      expect(state.winner).toBe("corp");
      expect(state.corp.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("does not bypass P2 for a fort without the preceding score commitment", () => {
  const start = rdRaceStart(7);
  const scanner = start.corp.hq.find(
    (id) => start.cardInstances[id]!.definitionId === 442,
  )!;
  const placed = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const { summary, state } = diagnose(placed, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  expect(c.options[c.reference]!.defense?.phase).toBe("draw_for_ice");
  expect(c.selected).toBe(c.reference);
  expect(c.protectedFortPrices?.followUp).toBeUndefined();
  verifyReplay(start, state);
});

function raceAgendas(state: GameState) {
  return state.corp.rd.filter(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  );
}

it("keeps central priority for lethal HQ or when the R&D double hit costs more than the tempo", () => {
  const single = rdRaceStart(7, 424);
  const dense = rdRaceStart(7);
  const agendas = raceAgendas(dense);
  for (const id of dense.corp.rd
    .filter((id) => !agendas.includes(id))
    .slice(0, 30)) {
    removeFromAllZones(dense, id);
    dense.corp.archives.push(id);
    Object.assign(dense.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
    });
  }
  for (const start of [single, dense]) {
    expect(validateGameState(start).errors).toEqual([]);
    const a = diagnose(start, "Maestro");
    const c = a.summary.probe.search!.strategicChoice!;
    expect(c.selected).toBe(c.reference);
    expect(c.bindings[c.selected]?.site).toBe(start === single ? "hq" : "rd");
    expect(c.bindings[c.selected]?.priority).toBe("P2");
    expect(c.protectedFortPrices?.scoreRace).toBeUndefined();
    if (start === dense) {
      expect(c.offense?.[0]?.conditionalThreat).toBeCloseTo((238 * 6) / 66);
      expect(c.offense?.[0]?.reason).toBe("race_veto");
    }
    verifyReplay(start, a.state);
  }
});

it("takes the same immediate score race even when the concealed top pair actually wins for the Runner", () => {
  const start = rdRaceStart(7);
  const old = diagnose(start, "Oldboy");
  const original = diagnose(start, "Maestro");
  const c = original.summary.probe.search!.strategicChoice!;
  expect(old.summary.choice).toBe(c.bindings[c.reference]?.action);
  expect(old.summary.probe.independentActions).toBeUndefined();
  const agendas = raceAgendas(start);
  start.corp.rd.sort(
    (a, b) => Number(agendas.includes(b)) - Number(agendas.includes(a)),
  );
  expect(validateGameState(start).errors).toEqual([]);
  releaseAiMatchRuntime(start.matchId);
  try {
    const first = diagnose(start, "Maestro", corp, true, true);
    expect(first.summary.choice).toBe(original.summary.choice);
    expect(
      first.summary.probe.search?.strategicChoice?.competition?.rows,
    ).toEqual(
      original.summary.probe.search?.strategicChoice?.competition?.rows,
    );
    let state = first.state;
    for (let i = 0; i < 2; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    state = play(state, read(state, "corp", "end_turn"));
    state = breakRdWall(state);
    for (const action of [
      "access_card",
      "steal_agenda",
      "access_card",
      "steal_agenda",
    ] as const)
      state = play(state, read(state, "runner", action));
    expect(state.runner.credits).toBe(2);
    expect(state.winner).toBe("runner");
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([true, false])(
  "prices two immediate runs in the original offensive midgame (multi-access %s)",
  (multiAccess) => {
    const initial = offensiveMidgame(multiAccess);
    const { summary } = diagnose(initial, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const rows = multiAccess
      ? c.protectedFortPrices!.rows
      : c.competition!.rows;
    const offer = summary.legal.find(
      (a) => a.definition === 442 && a.target === "new_remote",
    )!;
    const slot = c.bindings.findIndex((b) => b.action === offer.id);
    const row = rows!.find((r) => r.index === slot)!;
    const depth = multiAccess ? 2 : 1;
    expect(row.attack).toMatchObject({
      terminal: true,
      maximum: multiAccess ? 14 : 8,
      rd: 1,
    });
    expect(row.attack.exposure).toBeCloseTo((2 * depth * 19) / 42);
    expect(row.schedule?.opportunity?.attacks?.maximum?.steps).toMatchObject([
      { entry: "rd", target: "rd", depth, maximumGain: multiAccess ? 8 : 4 },
      { entry: "rd", target: "rd", depth, maximumGain: multiAccess ? 6 : 4 },
    ]);
    expect(c.offense?.find((x) => x.index === slot)?.reason).toBe(
      "runner_can_win",
    );
  },
);

it.each([true, false])(
  "diagnoses the offensive midgame before the priority gate (multi-access %s)",
  (multiAccess) => {
    const initial = offensiveMidgame(multiAccess, { runnerCredits: 5 });
    const { summary } = diagnose(initial, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const rd = c.bindings.findIndex(
      (b) => b.site === "rd" && b.priority === "P2",
    );
    if (multiAccess) {
      expect(c.block).toBe("priority");
      expect(c.selected).toBe(rd);
      expect(c.competition).toBeUndefined();
      expect(c.values).toBeNull();
      expect(c.protectedFortPrices?.comparisonScope).toBe("measured_paths");
      expect(
        c.protectedFortPrices?.endings?.find((e) => e.index === rd),
      ).toMatchObject({
        path: ["install_card", "gain_credit", "gain_credit"],
        cash: 14,
      });
      expect(c.protectedFortPrices?.currentRdBreach).toEqual({
        population: 42,
        accesses: 2,
        needed: 7,
        sufficient: "7",
        combinations: "861",
      });
      expect(
        c.protectedFortPrices?.rows?.find((r) => r.index === rd)?.attack
          .terminal,
      ).toBe(false);
    } else {
      expect(c.block).toBeNull();
      expect(c.protectedFortPrices).toBeUndefined();
      expect(validateCompetitionPriceReceipt(c).reason).toBe("change");
      expect(c.bindings[c.selected]?.site).toBe("new_remote");
    }
    const rows = multiAccess
      ? c.protectedFortPrices!.rows
      : c.competition!.rows;
    for (const site of ["r1", "new_remote"]) {
      const offer = summary.legal.find(
        (a) => a.definition === 442 && a.target === site,
      )!;
      const slot = c.bindings.findIndex((b) => b.action === offer.id);
      const row = rows!.find((r) => r.index === slot)!;
      expect(row.attack).toMatchObject({
        terminal: multiAccess,
        maximum: multiAccess ? 8 : 4,
        hq: 0,
        rd: 1,
      });
      expect(row.attack.exposure).toBeCloseTo(
        ((multiAccess ? 2 : 1) * 19) / 42,
      );
      expect(row.schedule?.opportunity?.attacks?.maximum?.steps).toMatchObject([
        {
          entry: "rd",
          target: "rd",
          depth: multiAccess ? 2 : 1,
          maximumGain: row.attack.maximum,
        },
      ]);
      if (multiAccess)
        expect(
          c.protectedFortPrices?.endings?.find((e) => e.index === slot)?.cash,
        ).toBe(site === "r1" ? 16 : 17);
      expect(row.schedule).toMatchObject({
        kind: "second",
        points: 3,
        access: 0,
        opportunity: {
          runnerTurns: 2,
          spareClicks: 1,
          spareCredits: site === "r1" ? 4 : 5,
          rdAfterSaving: {access:1, maximum: multiAccess ? 14 : 8,terminal:true},
          hqCards: 2,
          hqAgendas: 0,
          reward: { status: "multiple_sites" },
        },
      });
      const review = c.offense!.find((x) => x.index === slot)!;
      expect(review.response).toBe("unproved");
      if (multiAccess) {
        expect(review.reason).toBe("no_next_turn_win");
        expect(review.conditionalThreat).toBeCloseTo(238*7/861);
        expect(review.conditionalMargin).toBeGreaterThan(0);
        expect(c.protectedFortPrices?.scoreRace).toBeUndefined();
        expect(review.threat).toBeLessThan(0);
        expect(review.withoutThreat).toBeGreaterThan(0);
        expect(row.total).toBeLessThan(
          rows!.find((r) => r.index === rd)!.total,
        );
      } else {
        expect(review.reason).toBe("no_time_saved");
        expect(row.hqTransfer).toBe("secured");
        expect(review.threat).toBe(0);
      }
    }
  },
);

it.each([
  [true, 7],
  [false, 5],
  [false, 7],
] as const)(
  "tracks free offensive midgame follow-ups after the opening choice (%s, %i)",
  (multiAccess, runnerCredits) => {
    const opening = offensiveMidgame(multiAccess, { runnerCredits });
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = opening;
      const steps = [];
      for (let click = 0; click < 3; click++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const pick = result.summary.legal.find(
          (a) => a.id === result.summary.choice,
        )!;
        steps.push([pick.type, pick.definition, pick.target]);
        if (multiAccess && click > 0) {
          const c = result.summary.probe.search!.strategicChoice!;
          expect(c.block).toBeNull();
          const { rows } = validateCompetitionPriceReceipt(c);
          const operation = rows!.find((row) => row.index === c.reference)!;
          const cash = rows!.find((row) => row.index === c.selected)!;
          expect(
            result.summary.legal.find(
              (a) => a.id === c.bindings[c.reference]!.action,
            )?.definition,
          ).toBe(493);
          expect(operation.hold?.cards).toBe(3);
          expect(cash.hold?.cards).toBe(4);
          expect(cash.attack.exposure).toBeLessThan(operation.attack.exposure);
          expect(cash.total).toBeGreaterThan(operation.total);
        }
        state = result.state;
      }
      expect(steps).toEqual(
        multiAccess
          ? [
              ["install_card", 442, "rd"],
              ["gain_credit", undefined, undefined],
              ["gain_credit", undefined, undefined],
            ]
          : [
              ["install_card", 442, "new_remote"],
              runnerCredits === 5
                ? ["play_operation", 493, undefined]
                : ["install_card", 567, "rd"],
              ["install_card", 424, "r2"],
            ],
      );
      expect(state.corp.credits).toBe(
        multiAccess ? 14 : runnerCredits === 5 ? 17 : 8,
      );
      const protectedAgenda = state.corp.servers.find((s) => s.id === "r2")
        ?.root[0];
      const location = multiAccess ? state.corp.hq : [protectedAgenda!];
      expect(
        location.some((id) => state.cardInstances[id]?.definitionId === 424),
      ).toBe(true);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("checks actual costs of attacking the emptied HQ, the scoring fort or neither", () => {
  const start = offensiveMidgame(false);
  const own = (definition: number) =>
    start.corp.hq.find(
      (i) => start.cardInstances[i]!.definitionId === definition,
    )!;
  let board = play(
    start,
    read(start, "corp", "install_card", own(442), "new_remote"),
  );
  board = play(board, read(board, "corp", "install_card", own(424), "r2"));
  board = play(board, read(board, "corp", "play_operation", own(493)));
  board = play(board, read(board, "corp", "end_turn"));
  expect(board.corp.credits).toBe(17);
  expect(board.corp.hq).toHaveLength(2);
  expect(
    board.corp.hq.some((id) => board.cardInstances[id]!.definitionId === 424),
  ).toBe(false);
  const raid = (site: string) =>
    play(board, read(board, "runner", "start_run", undefined, site));
  let hq = raid("hq");
  hq = play(hq, read(hq, "corp", "decline_rez"));
  for (
    let i = 0;
    i < 3 &&
    getLegalActions(hq, "runner").some((a) => a.type === "continue_run");
    i++
  )
    hq = play(hq, read(hq, "runner", "continue_run"));
  hq = play(hq, read(hq, "runner", "access_card"));
  expect(
    getLegalActions(hq, "runner").some((a) => a.type === "steal_agenda"),
  ).toBe(false);
  expect(hq.corp.credits).toBe(17);
  expect(hq.runner.clicks).toBe(board.runner.clicks - 1);
  let fort = raid("r2");
  fort = play(fort, read(fort, "corp", "rez_ice", own(442)));
  fort = play(fort, read(fort, "runner", "continue_run"));
  expect(fort.run).toBeUndefined();
  expect(fort.corp.credits).toBe(10);
  expect(fort.runner.clicks).toBe(board.runner.clicks - 1);
  const saved = play(board, read(board, "runner", "gain_credit"));
  expect(saved.runner.credits).toBe(board.runner.credits + 1);
  expect(saved.corp.credits).toBe(17);
  for (const state of [hq, fort, saved]) {
    expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
      own(424),
    );
    verifyReplay(start, state);
  }
});

function rewardWindow(cash: number, marks = 2, agenda = 424, blocker = false) {
  const state = meisterEMidgame({
    cash,
    clicks: 1,
    cards: [442],
    remote: false,
    multiAccess: false,
    corrosion: true,
    runnerCredits: 7,
    breaker: blocker,
  });
  const board = RealEngineFixtureBuilder.forState(state);
  board
    .withRezzedCorpIceOnServer("hq", 457)
    .withRezzedCorpIceOnServer("r1", 451)
    .withCorpRemoteRoot("r1", agenda, marks);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

// Mirror decision 24 with the Corridor in place of Crystal Palace Station
// Grid. The forced draw supplies no ICE and is hidden until the draw step.
function pairedIce(
  cash = 13,
  breaker = false,
  multiAccess = false,
  runnerCredits = 7,
) {
  const start = offensiveMidgame(multiAccess, {
    cash,
    runnerCredits,
    breaker,
    cards: [424, 582, 493, 451, 442],
  });
  const top = start.corp.rd.find(
    (id) => start.cardInstances[id]!.definitionId === 521,
  )!;
  expect(top).toBeDefined();
  start.corp.rd.splice(start.corp.rd.indexOf(top), 1);
  start.corp.rd.unshift(top);
  expect(start.corp.hq).toHaveLength(5);
  expect(validateGameState(start).errors).toEqual([]);
  const own = (definition: number) =>
    start.corp.hq.find(
      (id) => start.cardInstances[id]!.definitionId === definition,
    )!;
  return {
    start,
    scanner: own(442),
    corridor: own(451),
    agenda: own(424),
    income: own(493),
    top,
  };
}

// Below six available credits the two paid preparation clicks and two
// five-credit runs cannot fit in one Runner turn. Keep the original seven
// alongside the boundary, with the same six counters on the contract.
function singleRunPair(cash = 13) {
  return pairedIce(cash, false, false, 5);
}

function collectContract(state: GameState) {
  const action = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      state.cardInstances[a.source]?.definitionId === 390,
  )!;
  return play(state, action);
}

function saveToEleven(state: GameState) {
  expect(state.runner.credits).toBe(5);
  state = collectContract(collectContract(state));
  for (let i = 0; i < 2; i++)
    state = play(state, read(state, "runner", "gain_credit"));
  expect(state.runner.credits).toBe(11);
  return state;
}

it.each([6, 7])(
  "compares both known ICE with two immediate single runs at %i credits",
  (credits) => {
    const { start, corridor } = pairedIce(13, false, false, credits);
    const { summary, state } = diagnose(start, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    expect(c.block).toBeNull();
    const { rows } = validateCompetitionPriceReceipt(c);
    expect(c.competition).toMatchObject({
      tieBreak: { method: "reference_ice" },
    });
    expect(c.bindings[c.reference]?.site).toBe("hq");
    expect(rows!.find((r) => r.index === c.reference)?.attack).toMatchObject({
      terminal: true,
      maximum: 8,
    });
    expect(rows!.find((r) => r.index === c.selected)?.attack).toMatchObject({
      terminal: false,
      maximum: 0,
      rd: 0,
    });
    expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
      source: corridor,
      target: "rd",
    });
    verifyReplay(start, state);
  },
);

it.each([
  { runner: 7, decoder: false, required: false },
  { runner: 3, decoder: true, required: true },
  { runner: 4, decoder: true, required: false },
])(
  "rechecks the second R&D priority after the Corridor %j",
  ({ runner, decoder, required }) => {
    const { start, corridor, scanner, income } = pairedIce(
      13,
      decoder,
      true,
      runner,
    );
    releaseAiMatchRuntime(start.matchId);
    try {
      const one = decoder
        ? play(start, read(start, "corp", "install_card", corridor, "rd"))
        : diagnose(start, "Maestro", corp, true, true).state;
      expect(one.corp.servers.find((s) => s.id === "rd")!.ice.at(-1)).toBe(
        corridor,
      );
      const { summary, state } = diagnose(one, "Maestro", corp, true, true);
      const c = summary.probe.search!.strategicChoice!;
      const scannerAtRd = summary.legal.find(
        (a) => a.source === scanner && a.target === "rd",
      )!;
      expect(scannerAtRd).toBeDefined();
      expect(c.block).toBe(required ? "priority" : null);
      if (required) {
        expect(summary.choice).toBe(scannerAtRd.id);
        expect(c.bindings[c.selected]?.priority).toBe("P2");
      } else {
        expect(c.bindings.some((b) => b.action === scannerAtRd.id)).toBe(true);
        expect(
          c.bindings.some(
            (b) => b.action === scannerAtRd.id && b.priority === "P2",
          ),
        ).toBe(false);
        if (!decoder)
          expect(
            summary.legal.find((a) => a.id === summary.choice)?.source,
          ).toBe(income);
      }
      const last = diagnose(state, "Maestro", corp, true, true);
      if (!decoder)
        expect(
          last.state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1),
        ).toBe(scanner);
      verifyReplay(start, last.state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([3, 4])(
  "reassesses the second R&D priority from a free start with Codecracker at %i",
  (runner) => {
    const { start, scanner, corridor, income } = pairedIce(
      13,
      true,
      true,
      runner,
    );
    // Only the fixture knows the order of the two agendas.
    const pair = lethalRdPair(start);
    releaseAiMatchRuntime(start.matchId);
    try {
      let board = start;
      for (const source of [income, scanner]) {
        const { summary, state } = diagnose(board, "Maestro", corp, true, true);
        expect(summary.legal.find((a) => a.id === summary.choice)?.source).toBe(
          source,
        );
        board = state;
      }
      const last = diagnose(board, "Maestro", corp, true, true);
      const c = last.summary.probe.search!.strategicChoice!;
      expect(c.block).toBe(runner === 3 ? "priority" : null);
      const layers = last.state.corp.servers
        .find((s) => s.id === "rd")!
        .ice.slice(1);
      expect(layers).toEqual(runner === 3 ? [scanner, corridor] : [scanner]);
      expect(
        projectedRdRisk(last.state, true).rd.accessProbability.numerator > 0,
      ).toBe(runner === 4);
      let state = play(last.state, read(last.state, "corp", "end_turn"));
      for (let i = 0; i < 3; i++) state = collectContract(state);
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      if (runner === 3) {
        expect(
          getPlayerView(state, "runner").servers.find((s) => s.id === "rd")
            ?.corpApproachRezPair,
        ).toBeUndefined();
        const input = buildAiDecisionInput(state, "corp", {
          difficulty: "hard",
          ownDeckSnapshot: corp,
          profileId: "corp-maestro-v0.1-hard",
        });
        const pair = input.playerView.servers.find(
          (s) => s.id === "rd",
        )!.corpApproachRezPair!;
        expect(pair).toMatchObject({
          stateVersion: state.stateVersion,
          serverId: "rd",
          runId: state.run!.runId,
          outer: corridor,
          inner: scanner,
          outerCredits: 4,
          innerCredits: 7,
        });
        const stops = (decision: typeof input) =>
          assessCorpTerminalAgendaDefense(decision, "rd", "native-pair")?.best
            .fundedProtection;
        expect(stops(input)).toBe(true);
        for (const change of [
          { runId: pair.runId + 1 },
          { stateVersion: pair.stateVersion - 1 },
          { inner: pair.outer, outer: pair.inner },
          { outerCredits: pair.outerCredits - 1 },
        ]) {
          const copy = structuredClone(input);
          Object.assign(
            copy.playerView.servers.find((s) => s.id === "rd")!
              .corpApproachRezPair!,
            change,
          );
          expect(stops(copy)).not.toBe(true);
        }
        const short = structuredClone(input);
        short.playerView.own.credits = 10;
        expect(stops(short)).toBe(false);
      }
      for (const ice of layers.reverse()) {
        // The defender also chooses freely in the real encounter.
        const action = chooseRunDefense(state);
        if (runner === 3) expect(action.type).toBe("rez_ice");
        state = play(state, action);
        if (action.type === "rez_ice") {
          expect(action.source).toBe(ice);
          state = breakRdLayer(state, 226, ice === scanner ? 3 : 2);
        } else {
          expect(action.type).toBe("decline_rez");
          state = play(state, read(state, "runner", "continue_run"));
        }
      }
      state = breakRdLayer(state, 141, 5);
      expect(
        getLegalActions(state, "runner").some((a) => a.type === "access_card"),
      ).toBe(runner === 4);
      if (runner === 3) {
        expect(state.run).toBeUndefined();
        expect(state.corp.credits).toBe(3);
        expect(state.corp.rd.slice(0, 2)).toEqual(pair);
      } else {
        for (const agenda of pair) {
          expect(state.corp.rd[0]).toBe(agenda);
          state = play(state, read(state, "runner", "access_card"));
          state = play(state, read(state, "runner", "steal_agenda"));
        }
        expect(state.winner).toBe("runner");
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

function lethalRdPair(start: GameState) {
  const pair = [432, 424].map(
    (n) =>
      start.corp.rd.find((id) => start.cardInstances[id]!.definitionId === n)!,
  );
  expect(pair.every(Boolean)).toBe(true);
  start.corp.rd = [
    ...pair,
    ...start.corp.rd.filter((id) => !pair.includes(id)),
  ];
  expect(validateGameState(start).errors).toEqual([]);
  return pair;
}

it("checks two lethal single runs immediately after two contract payouts", () => {
  const { start } = pairedIce(13, false, false, 6);
  const pair = lethalRdPair(start);
  let state = play(start, read(start, "corp", "end_turn"));
  state = collectContract(collectContract(state));
  expect(state.runner.credits).toBe(10);
  expect(state.runner.clicks).toBe(2);
  for (const agenda of pair) {
    expect(state.corp.rd[0]).toBe(agenda);
    state = breakRdWall(state);
    state = play(state, read(state, "runner", "access_card"));
    state = play(state, read(state, "runner", "steal_agenda"));
  }
  expect(state.winner).toBe("runner");
  verifyReplay(start, state);
});

it("keeps the outer R&D stop when the cheaper inner ICE is breakable", () => {
  const { start, corridor, scanner } = pairedIce(13, true, true);
  let state = play(start, read(start, "corp", "install_card", corridor, "rd"));
  state = play(state, read(state, "corp", "install_card", scanner, "rd"));
  state = play(state, read(state, "corp", "gain_credit"));
  state = play(state, read(state, "corp", "end_turn"));
  const run = play(state, read(state, "runner", "start_run", undefined, "rd"));
  releaseAiMatchRuntime(start.matchId);
  try {
    const choice = chooseRunDefense(run);
    expect(choice.actionId).toBe(
      read(run, "corp", "rez_ice", scanner).actionId,
    );
    verifyReplay(start, play(run, choice));
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

function projectedWindowRisk(
  board: GameState,
  onlyRd = false,
  vacantSite?: string,
) {
  const input = buildAiDecisionInput(board, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
  });
  const window = createCorpTurnForecast(board, true).wait();
  if (!window.complete) throw Error(window.reason);
  const ledger: AgendaRezLedger = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(
    {
      ...input,
      playerView: {
        ...window.projectedView,
        legalActions: [],
        publicEvents: [],
      },
      legalActions: [],
      eventTail: [],
    },
    0,
    onlyRd
      ? new Set(board.corp.servers.find((s) => s.id === "rd")!.ice)
      : undefined,
    undefined,
    ledger,
    vacantSite,
  );
  return { risk, ledger };
}

function projectedRdRisk(board: GameState, onlyRd = false) {
  const { risk, ledger } = projectedWindowRisk(board, onlyRd);
  if (risk.knowledge !== "known") throw Error(risk.reason);
  const rd = risk.servers.find((s) => s.serverId === "rd")!;
  return { rd, risk, ledger };
}

it("prices the same inner R&D stop with or without the outer scanner", () => {
  const { start, corridor, scanner } = pairedIce(13, false, true);
  const one = play(start, read(start, "corp", "install_card", corridor, "rd"));
  const extra = play(one, read(one, "corp", "install_card", scanner, "rd"));
  const both = play(extra, read(extra, "corp", "gain_credit"));
  for (const board of [one, both]) {
    const { rd, risk, ledger } = projectedRdRisk(board);
    expect(rd.accessProbability.numerator).toBe(0);
    expect(risk.jointRezCredits).toBe(9); // Includes five for HQ.
    expect(ledger.get(risk)!.get(corridor)).toBe(4);
    expect(ledger.get(risk)!.has(scanner)).toBe(false);
  }

  // Verify both legal stops and the actual choice from the same board.
  const end = play(both, read(both, "corp", "end_turn"));
  const run = play(end, read(end, "runner", "start_run", undefined, "rd"));
  releaseAiMatchRuntime(start.matchId);
  let inner: GameState;
  try {
    const skip = defendRun(run, scanner, false);
    inner = play(skip, read(skip, "runner", "continue_run"));
    const stopped = defendRun(inner, corridor);
    expect(stopped.corp.credits).toBe(7);
    verifyReplay(start, stopped);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
  for (const [at, id, left] of [
    [run, scanner, 4],
    [inner, corridor, 7],
  ] as const) {
    const rez = play(at, read(at, "corp", "rez_ice", id));
    const stopped = play(rez, read(rez, "runner", "continue_run"));
    expect(stopped.run).toBeUndefined();
    expect(stopped.corp.credits).toBe(left);
    verifyReplay(start, stopped);
  }
});

// Controlled lines, independent of the current ranking and preparation quote.
// The Runner spends three clicks on the visible contract, then runs once.
it.each([
  { cash: 13, runner: 3, scanner: false, cost: 7, win: true },
  { cash: 13, runner: 3, scanner: true, cost: 9, win: false },
  { cash: 13, runner: 4, scanner: true, cost: 10, win: true },
  { cash: 12, runner: 3, scanner: true, cost: 8, win: true },
])("checks the R&D stop after three contract payouts %j", (line) => {
  const { start, corridor, scanner } = pairedIce(
    line.cash,
    true,
    true,
    line.runner,
  );
  const pair = lethalRdPair(start);

  let state = play(start, read(start, "corp", "install_card", corridor, "rd"));
  if (line.scanner)
    state = play(state, read(state, "corp", "install_card", scanner, "rd"));
  for (let i = 0; i < (line.scanner ? 1 : 2); i++)
    state = play(state, read(state, "corp", "gain_credit"));
  if (line.cash < 13) {
    // The full activation bill is one credit short. Never certify a stop
    // using the jointly unaffordable quote. Play out the actual shortfall.
    expect(projectedWindowRisk(state, true).risk).toMatchObject({
      knowledge: "unknown",
      reason: "joint_defense_and_score_budget_unfunded",
    });
  } else {
    const { rd } = projectedRdRisk(state, true);
    expect(rd.accessProbability.numerator > 0).toBe(line.win);
  }
  state = play(state, read(state, "corp", "end_turn"));
  for (let i = 0; i < 3; i++) state = collectContract(state);
  expect(state.runner.credits).toBe(line.runner + 6);
  expect(state.runner.clicks).toBe(1);
  state = play(state, read(state, "runner", "start_run", undefined, "rd"));

  // Activate outside in. At ten credits the scanner leaves too little for the corridor.
  if (line.scanner) {
    state = play(state, read(state, "corp", "rez_ice", scanner));
    state = breakRdLayer(state, 226, 3);
  }
  if (state.corp.credits >= 4) {
    state = play(state, read(state, "corp", "rez_ice", corridor));
    state = breakRdLayer(state, 226, 2);
  } else {
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "rez_ice"),
    ).toBe(false);
    state = play(state, read(state, "corp", "decline_rez"));
    state = play(state, read(state, "runner", "continue_run"));
  }
  state = breakRdLayer(state, 141, 5);
  expect(state.runner.credits).toBe(line.runner + 6 - line.cost);
  if (line.win) {
    for (const action of [
      "access_card",
      "steal_agenda",
      "access_card",
      "steal_agenda",
    ] as const)
      state = play(state, read(state, "runner", action));
    expect(state.winner).toBe("runner");
  } else {
    expect(state.run).toBeUndefined();
    expect(state.winner).toBeNull();
    expect(state.corp.rd.slice(0, 2)).toEqual(pair);
  }
  verifyReplay(start, state);
});

function breakRdLayer(state: GameState, breaker: number, pumps: number) {
  for (let i = 0; i < pumps && state.runner.credits > 0; i++) {
    const pump = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "pump_breaker" &&
        state.cardInstances[a.source]?.definitionId === breaker,
    )!;
    state = play(state, pump);
  }
  for (let i = 0; i < 3; i++) {
    const sub = getLegalActions(state, "runner").find(
      (a) => a.type === "break_subroutine",
    );
    if (!sub) break;
    state = play(state, sub);
  }
  state = play(state, read(state, "runner", "continue_run"));
  return state.run ? play(state, read(state, "runner", "continue_run")) : state;
}

// Hold the R&D installation and income fixed. The following Runner actions
// are controlled replies, not guesses about which fort the Runner prefers.
function scannerDecision({
  cash = 13,
  reverse = false,
  covered = false,
  runnerCredits = 7,
} = {}) {
  const { start, scanner, corridor, agenda, income } = pairedIce(
    cash,
    false,
    true,
    runnerCredits,
  );
  if (covered) {
    // Put the second Corridor in front of HQ instead of the breakable
    // wall. Keep the same hand and the first two mandatory draws.
    const hq = start.corp.servers.find((s) => s.id === "hq")!;
    const at = start.corp.rd.findIndex(
      (id) => start.cardInstances[id]!.definitionId === 451,
    );
    expect(at).toBeGreaterThan(1);
    const wall = hq.ice[0]!,
      gate = start.corp.rd[at]!;
    const a = start.cardInstances[wall]!,
      b = start.cardInstances[gate]!;
    [a.zone, b.zone] = [b.zone, a.zone];
    [hq.ice[0], start.corp.rd[at]] = [gate, wall];
  }
  if (reverse) start.corp.hq.reverse();
  expect(validateGameState(start).errors).toEqual([]);
  const first = play(
    start,
    read(start, "corp", "install_card", corridor, "rd"),
  );
  const fork = play(first, read(first, "corp", "play_operation", income));
  const place = (site: "new_remote" | "hq" | "r1") =>
    play(fork, read(fork, "corp", "install_card", scanner, site));
  return { start, fork, place, scanner, corridor, agenda };
}

// The exposed HQ needs immediate protection. Behind a second Corridor,
// preparation can break a real tie without changing the linear price.
it.each([
  { cash: 13, covered: false },
  { cash: 13, covered: true },
  { cash: 16, covered: true },
  { cash: 17, covered: true },
])("compares the free scanner sites before the Runner reply %j", (options) => {
  const { start, fork, scanner } = scannerDecision(options);
  const { summary, state } = diagnose(fork, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  expect(c.block).toBeNull();
  const { rows } = validateCompetitionPriceReceipt(c);
  const price = (target: string) => {
    const action = summary.legal.find(
      (a) => a.source === scanner && a.target === target,
    )!;
    const row = rows!.find((r) => c.bindings[r.index]?.action === action.id)!;
    expect(row.attack.exposure).toBe(
      options.covered || target === "hq" ? 0 : 3,
    );
    return row;
  };
  const hq = price("hq"),
    fort = price("new_remote"),
    existing = price("r1");
  expect(fort.preparation).toMatchObject({
    status: "known",
    hqSafe: options.covered,
    siteRez: 7,
    unopposed: 2,
    siteOnly: 2,
    deferred: null,
    defended: options.cash === 17 ? 2 : null,
  });
  if (!options.covered) {
    expect(c.selected).toBe(hq.index);
    expect(hq.total - fort.total).toBe(39);
  } else {
    expect(existing.preparation).toMatchObject({
      status: "known",
      defended: null,
    });
    expect(existing.total).toBe(fort.total);
    if (options.cash === 16) {
      // Neither location covers all three attacks. Don't invent a winner
      // between equal deadlines just because one spare credit remains.
      expect(fort.preparation).toMatchObject({ margin: -1 });
      expect(c.competition).not.toHaveProperty(
        "tieBreak.method",
        "prepared_fort_deadline",
      );
    } else {
      expect(c.selected).toBe(fort.index);
      expect(c.competition).toMatchObject({
        tieBreak: { method: "prepared_fort_deadline", selected: fort.index },
      });
      expect(summary.owner).toBe("corp.defend_servers");
      expect(summary.route).toMatchObject({
        actionId: summary.choice,
        planInstanceId: summary.plan,
        stepId: summary.step,
        stateVersion: fork.stateVersion,
      });
      const tampered = structuredClone(c);
      const note = tampered.competition!.rows!.find(
        (r) => r.index === fort.index,
      )!.preparation!;
      if (note.status !== "known") throw Error("missing prepared site");
      note.margin++;
      expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
        "prepared_fort_tie",
      );
    }
  }
  verifyReplay(start, state);
});

it.each([
  { trashFirst: false, credits: 7 },
  { trashFirst: true, credits: 7 },
  { trashFirst: true, credits: 6 },
])(
  "checks the price of clearing HQ before the prepared installation %j",
  ({ trashFirst, credits }) => {
    const { start, place, agenda } = scannerDecision({
      reverse: trashFirst,
      runnerCredits: credits,
    });
    const placed = place("new_remote");
    expect(placed.corp.hq).toHaveLength(2);
    expect(
      placed.corp.hq.map((id) => placed.cardInstances[id]!.definitionId).sort(),
    ).toEqual([424, 582]);
    const end = play(placed, read(placed, "corp", "end_turn"));
    let state = collectContract(collectContract(end));
    const wall = start.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    releaseAiMatchRuntime(start.matchId);
    try {
      state = play(state, read(state, "runner", "start_run", undefined, "hq"));
      const rez = chooseRunDefense(state);
      expect(rez.actionId).toBe(read(state, "corp", "rez_ice", wall).actionId);
      state = breakRdLayer(play(state, rez), 141, 4);
      state = play(state, read(state, "runner", "access_card"));
      if (trashFirst) {
        state = play(state, read(state, "runner", "trash_accessed_card"));
        expect(state.corp.hq).toEqual([agenda]);
        expect(state.runner.credits).toBe(credits - 3);
        expect(state.runner.clicks).toBe(1);
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "hq"),
        );
        state = breakRdLayer(state, 141, 4);
        if (credits === 6) {
          expect(state.run).toBeUndefined();
          expect(state.corp.hq).toEqual([agenda]);
          verifyReplay(start, state);
          return;
        }
        state = play(state, read(state, "runner", "access_card"));
      }
      state = play(state, read(state, "runner", "steal_agenda"));
      expect(state.runner.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("denies the same HQ run with the scanner in front of HQ", () => {
  const { start, place, agenda, scanner } = scannerDecision();
  const hq = place("hq");
  expect(hq.corp.credits).toBe(15);
  const end = play(hq, read(hq, "corp", "end_turn"));
  const ready = collectContract(collectContract(end));
  releaseAiMatchRuntime(start.matchId);
  try {
    const stop = defendRun(
      play(ready, read(ready, "runner", "start_run", undefined, "hq")),
      scanner,
    );
    expect(stop.corp.hq).toContain(agenda);
    expect(stop.corp.credits).toBe(8);
    verifyReplay(start, stop);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("keeps a stop against a public successful-run reward at the empty site", () => {
  const { start, scanner, corridor, income } = pairedIce(13, false, true);
  RealEngineFixtureBuilder.forState(start).withRunnerResourceInstalled(378);
  expect(validateGameState(start).errors).toEqual([]);
  let state = play(start, read(start, "corp", "install_card", corridor, "rd"));
  state = play(state, read(state, "corp", "play_operation", income));
  state = play(
    state,
    read(state, "corp", "install_card", scanner, "new_remote"),
  );
  state = play(state, read(state, "corp", "end_turn"));
  const run = play(state, read(state, "runner", "start_run", undefined, "r2"));
  releaseAiMatchRuntime(start.matchId);
  try {
    const stop = defendRun(run, scanner);
    expect(stop.runner.credits).toBe(7);
    verifyReplay(start, stop);
    const skip = play(run, read(run, "corp", "decline_rez"));
    const success = play(skip, read(skip, "runner", "continue_run"));
    expect(success.run).toBeUndefined();
    expect(success.runner.credits).toBe(8);
    verifyReplay(start, success);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

// H decides at the empty server and again after the transfer.
it.each(["pass", "free", "wait_then_defend"] as const)(
  "separates the empty run from the later score (%s)",
  (mode) => {
    const { start, place, scanner, corridor, agenda } = scannerDecision();
    const placed = place("new_remote");
    expect(projectedWindowRisk(placed, false, "r2").risk).toMatchObject({
      knowledge: "known",
      conditionalPointExposure: 3,
      jointRezCredits: 16,
    });
    let state = play(placed, read(placed, "corp", "end_turn"));
    releaseAiMatchRuntime(start.matchId);
    try {
      if (mode !== "pass") {
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "r2"),
        );
        const action = chooseRunDefense(state);
        expect(action.actionId).toBe(
          read(state, "corp", "decline_rez").actionId,
        );
        state = play(state, action);
        state = play(state, read(state, "runner", "continue_run"));
        expect(state.run).toBeUndefined();
        expect(state.runner.clicks).toBe(3);
        expect(state.corp.credits).toBe(16);
        expect(state.corp.hq).toContain(agenda);
      }
      const available = state.corp.credits;
      state = playNextCorpTurn(state);
      expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
        agenda,
      );
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      if (mode === "wait_then_defend") {
        state = defendRun(
          play(state, read(state, "runner", "start_run", undefined, "rd")),
          corridor,
        );
        state = defendRun(
          play(state, read(state, "runner", "start_run", undefined, "r2")),
          scanner,
        );
      }
      state = finishPreparedScore(state, agenda);
      expect(state.corp.credits).toBe(
        mode === "wait_then_defend" ? 0 : available - 5,
      );
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

function playNextCorpTurn(state: GameState) {
  state = passRunnerAndDraw(state);
  for (let i = 0; i < 3; i++)
    state = diagnose(state, "Maestro", corp, true, true).state;
  return play(state, read(state, "corp", "end_turn"));
}

function finishPreparedScore(state: GameState, agenda: string) {
  state = passRunnerAndDraw(state);
  for (let i = 0; i < 4; i++)
    state = diagnose(state, "Maestro", corp, true, true).state;
  expect(state.corp.scoreArea).toContain(agenda);
  return state;
}

// With a Corridor at HQ as well, the two central rezzes cost 4 each.
// The Scanner costs 7, leaving exactly 5 only for the free installation.
it.each([
  { cash: 13, target: "new_remote", left: 5 },
  { cash: 17, target: "new_remote", left: 5 },
  { cash: 16, target: "new_remote", left: 4 },
  { cash: 17, target: "r1", left: 4 },
] as const)(
  "prices the protected HQ and the prepared fort together %j",
  ({ cash, target, left }) => {
    const { start, fork, place, agenda, scanner, corridor } = scannerDecision({
      cash,
      covered: true,
    });
    const site = target === "new_remote" ? "r2" : "r1";
    const gate = start.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    releaseAiMatchRuntime(start.matchId);
    try {
      // H owns the entire successful line, including the decisive placement.
      // Keep the two near misses as controlled alternative first clicks.
      const placed =
        left === 5
          ? diagnose(fork, "Maestro", corp, true, true).state
          : place(target);
      expect(placed.corp.servers.find((s) => s.id === site)!.ice.at(-1)).toBe(
        scanner,
      );
      const { risk } = projectedWindowRisk(placed, false, site);
      expect(risk).toMatchObject({
        knowledge: "known",
        conditionalPointExposure: 0,
        jointRezCredits: 15,
      });
      let state = play(placed, read(placed, "corp", "end_turn"));
      if (cash !== 13)
        state = defendRun(
          play(state, read(state, "runner", "start_run", undefined, "hq")),
          gate,
        );
      state = defendRun(
        play(state, read(state, "runner", "start_run", undefined, "rd")),
        corridor,
      );
      expect(state.corp.credits - 7).toBe(left);
      state = playNextCorpTurn(state);
      expect(state.corp.servers.find((s) => s.id === site)!.root).toContain(
        agenda,
      );
      state = defendRun(
        play(state, read(state, "runner", "start_run", undefined, site)),
        scanner,
      );
      if (left === 5) {
        expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
        state = finishPreparedScore(state, agenda);
        expect(state.corp.credits).toBe(0);
      } else {
        state = playNextCorpTurn(state);
        expect(state.corp.scoreArea).not.toContain(agenda);
        expect(state.cardInstances[agenda]!.advancementCounters).toBeLessThan(
          5,
        );
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

function preparedSixClickScore(cash: number) {
  const { start, place, corridor, scanner, agenda } = scannerDecision({ cash });
  const placed = place("new_remote");
  let state = play(placed, read(placed, "corp", "end_turn"));
  // Charge both activations even though the remote is still empty.
  for (const [site, ice] of [
    ["rd", corridor],
    ["r2", scanner],
  ] as const) {
    state = play(state, read(state, "runner", "start_run", undefined, site));
    state = play(state, read(state, "corp", "rez_ice", ice));
    state = play(state, read(state, "runner", "continue_run"));
    expect(state.run).toBeUndefined();
  }
  expect(state.corp.credits).toBe(cash - 8);
  return { start, agenda, initial: passRunnerAndDraw(state) };
}

it("keeps preparation eligible when the six-click score is one credit short", () => {
  const { start, initial, agenda } = preparedSixClickScore(12);
  const { summary, state } = diagnose(initial, "Maestro");
  const sibling = summary.legal.find(
    (a) => a.source === agenda && a.target === "r1",
  )!;
  const reason = summary.dispositions.find((d) => d.actionId === sibling.id)!;
  expect(reason.ownerModuleId).toBe("corp.score_agenda");
  expect(reason.evidenceCode).not.toContain(
    "corp_ready_score_sibling_dominates_preparation",
  );
  verifyReplay(start, state);
});

it("retains a six-click score after funding the R&D stop and the new fort", () => {
  const { start, agenda, initial } = preparedSixClickScore(13);
  let state = initial;
  // From here even the installation must be selected by H.
  releaseAiMatchRuntime(start.matchId);
  try {
    const placed = diagnose(state, "Maestro", corp, true, true);
    expect(placed.summary.owner).toBe("corp.score_agenda");
    const sibling = placed.summary.legal.find(
      (a) => a.source === agenda && a.target === "r1",
    )!;
    expect(
      placed.summary.dispositions.find((d) => d.actionId === sibling.id)
        ?.evidenceCode,
    ).toContain("corp_ready_score_sibling_dominates_preparation");
    state = placed.state;
    expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
      agenda,
    );
    for (let i = 0; i < 2; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
    state = play(state, read(state, "corp", "end_turn"));
    state = passRunnerAndDraw(state);
    for (let i = 0; i < 4; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.corp.credits).toBe(0);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each(["single", "decoder", "interface"])(
  "measures both known ICE at the first free decision (%s)",
  (mode) => {
    const { start, scanner, corridor } = pairedIce(
      13,
      mode === "decoder",
      mode === "interface",
      mode === "single" ? 5 : 7,
    );
    const { summary, state } = diagnose(start, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    if (mode === "interface") {
      // Even in the double-access case, test what the first funded stop
      // actually does before allowing the planner to add another layer.
      expect(c.block).toBe("priority");
      expect(c.bindings[c.selected]?.site).toBe("rd");
      const layer = summary.legal.find((a) => a.id === summary.choice)!.source!;
      const end = play(state, read(state, "corp", "end_turn"));
      const run = play(end, read(end, "runner", "start_run", undefined, "rd"));
      try {
        verifyReplay(start, defendRun(run, layer));
      } finally {
        releaseAiMatchRuntime(start.matchId);
      }
      return;
    }
    const { rows } = validateCompetitionPriceReceipt(c);
    const prior = rows!.find((row) => row.index === c.reference)!;
    if (mode === "single") {
      // The preference belongs only to free comparisons. Neither a hard
      // central obligation nor the old plan-only ranking can borrow it.
      for (const [independent, priority] of [
        [false, false],
        [true, true],
      ] as const) {
        expect(
          rankCorpPlans(
            rows!,
            c.reference,
            7,
            c.options,
            String,
            independent,
            priority,
          ).reason,
        ).toBe("tie");
      }
      const copy = structuredClone(rows!);
      const leaders = copy.filter(
        (r) => r.schedule?.opportunity?.rdFollowUp?.status === "funded",
      );
      expect(leaders).toHaveLength(2);
      leaders[0]!.attack.maximum--;
      expect(
        rankCorpPlans(copy, c.reference, 7, undefined, undefined, true)
          .tieBreak,
      ).toBeUndefined();
    }
    for (const source of [scanner, corridor]) {
      for (const target of ["new_remote", "r1"]) {
        const legal = summary.legal.find(
          (a) => a.source === source && a.target === target,
        )!;
        expect(legal).toBeDefined();
        const measured = rows!.find(
          (row) => c.bindings[row.index]!.action === legal.id,
        )!;
        expect(measured).toBeDefined();
        if (mode === "decoder") {
          expect(measured.schedule?.opportunity?.rdFollowUp).toBeUndefined();
          expect(measured.hqTransfer).not.toBe("secured");
          continue;
        }
        expect(measured.hqTransfer).toBe("secured");
        expect(measured.total).toBeGreaterThan(prior.total);
        expect(measured.attack).toMatchObject({
          maximum: 4,
          rd: 1,
          terminal: false,
        });
        expect(measured.schedule).toMatchObject({
          kind: "second",
          access: 0,
          jointRez: source === scanner ? 7 : 4,
          opportunity: {
            spareClicks: 1,
            spareCredits:
              (source === scanner ? 5 : 8) - Number(target === "r1"),
            rdFollowUp: {
              install: 1,
              rez: source === scanner ? 4 : 7,
              margin: target === "r1" ? -1 : 0,
              status: target === "r1" ? "short" : "funded",
            },
            rdAfterSaving: { access: 1, maximum: 8, terminal: true },
          },
        });
      }
    }
  },
);

it("distinguishes spare funds behind both known ICE at the second click", () => {
  const { start, scanner, corridor, income } = singleRunPair();
  const state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const { summary } = diagnose(state, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const rows = validateCompetitionPriceReceipt(c).rows!;
  const price = (source: string, target?: string) => {
    const offer = summary.legal.find(
      (a) => a.source === source && a.target === target,
    )!;
    return rows.find((row) => c.bindings[row.index]!.action === offer.id)!;
  };
  const funding = price(income),
    hq = price(corridor, "hq"),
    rd = price(corridor, "rd");
  expect(funding.attack).toEqual(hq.attack);
  expect(hq.schedule?.opportunity?.rdFollowUp).toBeUndefined();
  expect(c.selected).toBe(funding.index);
  expect(c.competition).toMatchObject({
    reason: "change",
    tieBreak: { method: "funded_rd_followup" },
  });
  expect(funding.schedule).toMatchObject({
    kind: "second",
    jointRez: 7,
    opportunity: { spareCredits: 5 },
  });
  expect(hq.schedule).toMatchObject({
    kind: "second",
    jointRez: 7,
    opportunity: { spareCredits: 0 },
  });
  expect(rd.attack.rd).toBe(0);
  expect(rd.schedule).toMatchObject({ kind: "none", jointRez: 11, free: 1 });
});

it.each([
  { cash: 13, existing: false, swap: false },
  { cash: 13, existing: false, swap: true },
  { cash: 12, existing: false, swap: false },
  { cash: 13, existing: true, swap: false },
])(
  "checks both known ICE against the same deadline after funding %j",
  ({ cash, existing, swap }) => {
    const { start, scanner, corridor, agenda, income, top } = pairedIce(cash);
    const fortIce = swap ? corridor : scanner;
    const rdIce = swap ? scanner : corridor;
    const fort = existing ? "r1" : "r2";
    const funded = cash === 13 && !existing;
    releaseAiMatchRuntime(start.matchId);
    try {
      // Prescribe the fort and the operation. From this point H chooses
      // the installation, subsequent actions and every actual rez.
      let state = play(
        start,
        read(
          start,
          "corp",
          "install_card",
          fortIce,
          existing ? fort : "new_remote",
        ),
      );
      state = play(state, read(state, "corp", "play_operation", income));
      const step = () => diagnose(state, "Maestro", corp, true, true);
      state = step().state;
      expect(state.corp.servers.find((s) => s.id === fort)!.root).toContain(
        agenda,
      );
      expect(state.corp.credits).toBe(funded ? 17 : 16);
      state = play(state, read(state, "corp", "end_turn"));
      for (let i = 0; i < 4; i++)
        state = play(state, read(state, "runner", "gain_credit"));
      state = passRunnerAndDraw(state);
      expect(state.corp.hq).toContain(top);
      expect(state.runner.credits).toBe(11);
      const install = step();
      const c = install.summary.probe.search!.strategicChoice!;
      const chosen = validateCompetitionPriceReceipt(c).rows!.find(
        (row) => row.index === c.selected,
      )!;
      expect(install.summary.owner).toBe("corp.defend_servers");
      expect(
        install.state.corp.servers.find((s) => s.id === "rd")!.ice,
      ).toContain(rdIce);
      expect(chosen.schedule).toMatchObject({
        kind: funded ? "next" : "second",
        jointRez: 11,
        access: 0,
      });
      state = install.state;
      for (let i = 0; i < 2; i++) state = step().state;
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, fort));
      state = defendRun(state, fortIce);
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      state = defendRun(state, rdIce, funded);
      if (funded) {
        expect(state.corp.credits).toBe(3);
        state = passRunnerAndDraw(state);
        for (let i = 0; i < 4; i++) state = step().state;
        expect(state.corp.scoreArea).toContain(agenda);
      } else {
        expect(state.corp.credits).toBe(6);
        expect(state.cardInstances[rdIce]!.rezzed).toBe(false);
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([false, true])(
  "funds both known ICE from the first free decision through scoring (reverse %s)",
  (reverse) => {
    const { start, scanner, corridor, income, agenda, top } = singleRunPair();
    // Only the fixture can see the losing pair below the mandatory draw.
    if (reverse) {
      const pair = [432, 424].map(
        (n) =>
          start.corp.rd.find(
            (id) => start.cardInstances[id]!.definitionId === n,
          )!,
      );
      expect(pair.every(Boolean)).toBe(true);
      start.corp.rd = [
        top,
        ...pair,
        ...start.corp.rd.slice(1).filter((id) => !pair.includes(id)),
      ];
      expect(validateGameState(start).errors).toEqual([]);
    }
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      const step = () => diagnose(state, "Maestro", corp, true, true, reverse);
      for (const source of [corridor, income]) {
        const { summary, state: next } = step();
        const c = summary.probe.search!.strategicChoice!;
        expect(c.block).toBeNull();
        const { rows, leaders } = validateCompetitionPriceReceipt(c);
        expect(leaders).toEqual([c.selected]);
        expect(c.competition).toMatchObject({
          reason: "change",
          tieBreak: { method: "funded_rd_followup", selected: c.selected },
        });
        expect(summary.legal.find((a) => a.id === summary.choice)?.source).toBe(
          source,
        );
        const winner = rows!.find((r) => r.index === c.selected)!;
        expect(winner.schedule?.opportunity?.rdFollowUp).toEqual({
          status: "funded",
          install: 1,
          rez: 7,
          margin: 0,
        });
        const corrupt = structuredClone(c);
        const tie =
          corrupt.competition && "tieBreak" in corrupt.competition
            ? corrupt.competition.tieBreak
            : undefined;
        if (tie?.method !== "funded_rd_followup")
          throw Error("missing follow-up");
        tie.comparisons[0]!.delta++;
        expect(() => validateCompetitionPriceReceipt(corrupt)).toThrow(
          "corp_explanation:funded_rd_tie",
        );
        state = next;
      }
      state = step().state;
      const fort = state.corp.servers.find((s) => s.id === "r2")!;
      expect(fort.ice).toEqual([corridor]);
      expect(fort.root).toContain(agenda);
      expect(state.corp.credits).toBe(17);
      state = play(state, read(state, "corp", "end_turn"));
      state = saveToEleven(state);
      state = passRunnerAndDraw(state);
      expect(state.corp.hq).toContain(top);
      const stop = step();
      expect(stop.summary.owner).toBe("corp.defend_servers");
      state = stop.state;
      expect(state.corp.servers.find((s) => s.id === "rd")!.ice.at(-1)).toBe(
        scanner,
      );
      for (let i = 0; i < 2; i++) state = step().state;
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      state = defendRun(state, scanner);
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      state = play(state, read(state, "runner", "continue_run"));
      expect(state.run).toBeUndefined();
      state = play(state, read(state, "runner", "start_run", undefined, "r2"));
      state = defendRun(state, corridor);
      expect(state.corp.credits).toBe(3);
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; i++) state = step().state;
      expect(state.corp.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([
  { held: 451, pox: 0, status: "funded" },
  { held: 451, pox: 2, status: "short" },
  { held: 449, pox: 0, status: "breakable" },
])("requotes a held layer on the closed board %j", ({ held, pox, status }) => {
  const { start, scanner, corridor, income, agenda } = singleRunPair();
  // Keep the installed wall at r1. Use a distinct copy from R&D.
  const source =
    held === 451
      ? corridor
      : start.corp.rd.find(
          (id) => start.cardInstances[id]!.definitionId === held,
        )!;
  if (source !== corridor) {
    start.corp.hq[start.corp.hq.indexOf(corridor)] = source;
    start.corp.rd[start.corp.rd.indexOf(source)] = corridor;
    start.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
    start.cardInstances[corridor]!.zone = { side: "corp", zone: "rd" };
  }
  if (pox) start.poxCountersByServer = { rd: pox };
  expect(validateGameState(start).errors).toEqual([]);
  const fort = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const state = play(fort, read(fort, "corp", "play_operation", income));
  const forecast = (from: GameState) => {
    const install = read(from, "corp", "install_card", agenda, "r2");
    const step = createCorpTurnForecast(from, true).start(install.actionId);
    if (!step.known || !step.runnerWindow.complete) throw Error("open window");
    return step.runnerWindow;
  };
  const before = hashState(state);
  const window = forecast(state);
  expect(window.heldRdIce?.source).toBe(source);
  expect(window.heldRdIce?.projectedView).not.toHaveProperty("legalActions");
  expect(window.projectedView.own.credits).toBe(17);
  expect(hashState(state)).toBe(before);
  const twin = structuredClone(state);
  twin.corp.rd.reverse();
  twin.runner.stack.reverse();
  twin.runner.grip.reverse();
  expect(forecast(twin)).toEqual(window);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
  });
  const plan = forecastScoreWindows(
    input,
    window,
    7,
    undefined,
    undefined,
    true,
  )?.[0];
  expect(plan?.opportunity?.rdAfterSaving?.terminal).toBe(true);
  if (status === "breakable") {
    expect(plan?.opportunity?.rdFollowUp).toBeUndefined();
  } else {
    expect(plan?.opportunity?.rdFollowUp).toEqual({
      status,
      rez: 4,
      install: pox ? 2 : 1,
      margin: pox ? -1 : 0,
    });
  }
});

it("does not claim a funded follow-up with one credit missing", () => {
  const { start, scanner, income } = singleRunPair(12);
  const state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const { summary } = diagnose(state, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const operation = summary.legal.find((a) => a.source === income)!;
  const price = rows!.find(
    (r) => c.bindings[r.index]!.action === operation.id,
  )!;
  expect(price.schedule?.opportunity?.rdFollowUp).toEqual({
    status: "short",
    install: 1,
    rez: 4,
    margin: -1,
  });
  expect(c.competition).not.toMatchObject({
    tieBreak: { method: "funded_rd_followup" },
  });
});

it("checks both known ICE when two early runs strand the operation", () => {
  const { start, scanner, corridor, agenda, income } = pairedIce();
  // Same cards and deadline, but spend the spare click on the second
  // layer now. Both stops are affordable before the Corp plays for cash.
  let state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  state = play(state, read(state, "corp", "install_card", agenda, "r2"));
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "play_operation" && a.source === income,
    ),
  ).toBe(true);
  state = play(state, read(state, "corp", "install_card", corridor, "rd"));
  state = play(state, read(state, "corp", "end_turn"));
  releaseAiMatchRuntime(start.matchId);
  try {
    state = play(state, read(state, "runner", "start_run", undefined, "rd"));
    state = defendRun(state, corridor);
    state = play(state, read(state, "runner", "start_run", undefined, "r2"));
    state = defendRun(state, scanner);
    state = passRunnerAndDraw(state);
    expect(state.corp.credits).toBe(1);
    expect(state.corp.hq).toContain(income);
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.type === "play_operation" && a.source === income,
      ),
    ).toBe(false);
    for (let i = 0; i < 3; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    expect(state.cardInstances[agenda]!.advancementCounters).toBeLessThan(2);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([521, 451])(
  "checks two lethal single accesses after saving against a fresh R&D defense (draw %i)",
  (draw) => {
    const start = offensiveMidgame(false, { runnerCredits: 5 });
    // Only the test knows the order. The first run must remove the top
    // card for the second. The other draw changes only the defense.
    const cards = [draw, 432, 424].map(
      (definition) =>
        start.corp.rd.find(
          (id) => start.cardInstances[id]!.definitionId === definition,
        )!,
    );
    expect(cards.every(Boolean)).toBe(true);
    start.corp.rd = [
      ...cards,
      ...start.corp.rd.filter((id) => !cards.includes(id)),
    ];
    expect(validateGameState(start).errors).toEqual([]);
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (let i = 0; i < 3; i++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      const fort = state.corp.servers.find((s) => s.id === "r2")!;
      expect(fort.root).toHaveLength(1);
      expect(state.corp.credits).toBe(17);
      state = play(state, read(state, "corp", "end_turn"));
      state = saveToEleven(state);
      state = passRunnerAndDraw(state);
      expect(state.runner.credits).toBe(11);
      const after = diagnose(state, "Maestro", corp, true, true);
      const c = after.summary.probe.search!.strategicChoice!;
      const rows = validateCompetitionPriceReceipt(c).rows!;
      const chosen = rows.find((row) => row.index === c.selected)!;
      state = after.state;
      for (let i = 0; i < 2; i++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      state = play(state, read(state, "corp", "end_turn"));
      if (draw === 451) {
        expect(chosen.attack).toMatchObject({
          rd: 0,
          maximum: 0,
          terminal: false,
        });
        expect(chosen.schedule).toMatchObject({
          kind: "next",
          jointRez: 11,
          access: 0,
        });
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "rd"),
        );
        state = defendRun(state, cards[0]!);
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "r2"),
        );
        state = defendRun(state, fort.ice[0]!);
        expect(state.corp.credits).toBe(3);
        expect(state.cardInstances[fort.root[0]!]!.advancementCounters).toBe(2);
      } else {
        expect(chosen.attack).toMatchObject({
          rd: 1,
          maximum: 8,
          terminal: true,
        });
        expect(state.cardInstances[fort.root[0]!]!.advancementCounters).toBe(3);
        for (const agenda of cards.slice(1)) {
          expect(state.corp.rd[0]).toBe(agenda);
          state = breakRdWall(state);
          state = play(state, read(state, "runner", "access_card"));
          state = play(state, read(state, "runner", "steal_agenda"));
          expect(state.runner.scoreArea).toContain(agenda);
        }
        expect(state.winner).toBe("runner");
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

function breakRdWall(state: GameState) {
  const credits = state.runner.credits;
  state = play(state, read(state, "runner", "start_run", undefined, "rd"));
  for (
    let i = 0;
    i < 5 &&
    !getLegalActions(state, "runner").some(
      (a) => a.type === "break_subroutine",
    );
    i++
  )
    state = play(state, read(state, "runner", "pump_breaker"));
  state = play(state, read(state, "runner", "break_subroutine"));
  expect(state.runner.credits).toBe(credits - 5);
  state = play(state, read(state, "runner", "continue_run"));
  return play(state, read(state, "runner", "continue_run"));
}

function nextDefense(
  draw: number,
  cash: number,
  breaker: boolean,
  runnerCredits: number,
) {
  const start = offensiveMidgame(false, { runnerCredits, cash });
  const top = start.corp.rd.find(
    (id) => start.cardInstances[id]!.definitionId === draw,
  )!;
  expect(top).toBeDefined();
  start.corp.rd.splice(start.corp.rd.indexOf(top), 1);
  start.corp.rd.unshift(top);
  if (breaker) {
    RealEngineFixtureBuilder.forState(start).withRunnerProgramInstalled(226);
    start.runner.memoryUsed++;
  }
  expect(validateGameState(start).errors).toEqual([]);
  const own = (d: number) =>
    start.corp.hq.find((id) => start.cardInstances[id]!.definitionId === d)!;
  const scanner = own(442),
    agenda = own(424);
  // Prescribe the same fort run (including no break) before varying
  // the actual hand, reserve and visible rig in the next Corp turn.
  let state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  state = play(state, read(state, "corp", "play_operation", own(493)));
  state = play(state, read(state, "corp", "install_card", agenda, "r2"));
  state = play(state, read(state, "corp", "end_turn"));
  state = play(state, read(state, "runner", "start_run", undefined, "r2"));
  state = play(state, read(state, "corp", "rez_ice", scanner));
  state = play(state, read(state, "runner", "continue_run"));
  expect(state.run).toBeUndefined();
  state = passRunnerAndDraw(state);
  expect(state.corp.hq).toContain(top);
  return { start, state, agenda, top };
}

function chooseRunDefense(state: GameState) {
  const view = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
    actionNumber: state.stateVersion,
    decisionId: `${state.matchId}:${state.stateVersion}:corp`,
  });
  expect(assertAiInputIsSideSafe(view)).toBe(true);
  const chosen = chooseAiAction(
    view,
    simulationEngineRuntimeOptions(state, "corp"),
  );
  expect(chosen.fallbackUsed || chosen.timeoutUsed).toBe(false);
  return getLegalActions(state, "corp").find(
    (a) => a.actionId === chosen.actionId,
  )!;
}

function defendRun(state: GameState, ice: string, activate = true) {
  const chosen = chooseRunDefense(state);
  const rez = read(state, "corp", "rez_ice", ice);
  if (!activate) {
    const decline = read(state, "corp", "decline_rez");
    expect(chosen.actionId).toBe(decline.actionId);
    return play(state, decline);
  }
  expect(chosen.actionId).toBe(rez.actionId);
  state = play(state, rez);
  state = play(state, read(state, "runner", "continue_run"));
  expect(state.run).toBeUndefined();
  return state;
}

it.each(
  [
    { draw: 451, cash: 13, breaker: false, kind: "next", rd: 0 },
    { draw: 451, cash: 12, breaker: false, kind: "second", rd: 0 },
    { draw: 451, cash: 13, breaker: true, kind: "next", rd: 1 },
    { draw: 449, cash: 13, breaker: false, kind: "next", rd: 1 },
    { draw: 521, cash: 13, breaker: false, kind: "next", rd: 1 },
  ].flatMap((base) => [
    { ...base, runnerCredits: 5 },
    { ...base, runnerCredits: 7, kind: base.breaker ? "second" : base.kind },
  ]),
)(
  "reassesses R&D and the fixed scoring deadline after the first fort run and draw %j",
  ({ draw, cash, breaker, kind, rd, runnerCredits }) => {
    const {
      start,
      state: initial,
      agenda,
      top,
    } = nextDefense(draw, cash, breaker, runnerCredits);
    releaseAiMatchRuntime(start.matchId);
    try {
      const first = diagnose(initial, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(c);
      const ice = first.summary.legal.find(
        (a) => a.source === top && a.mode === "ice" && a.target === "rd",
      );
      const install = rows!.find(
        (row) => c.bindings[row.index]!.action === ice?.id,
      );
      const chosen = rows!.find((row) => row.index === c.selected)!;
      if (draw === 521) expect(ice).toBeUndefined();
      else {
        expect(install?.attack.rd).toBe(rd);
        expect(install?.schedule?.kind).toBe(kind);
      }
      expect(chosen.attack.rd).toBe(rd);
      if (rd === 1) {
        const action = first.summary.legal.find(
          (a) => a.id === first.summary.choice,
        );
        if (breaker) expect(chosen.schedule?.access).toBe(1);
        if (breaker && runnerCredits === 5) {
          expect(first.summary.owner).toBe("corp.defend_servers");
          expect(c.bindings[c.selected]?.site).toBe("r2");
        } else if (!breaker && runnerCredits === 7) {
          // A single breach still fits, but the surcharge prevents two.
          expect(action).toMatchObject({ definition: 567, target: "rd" });
          expect(chosen.attack).toMatchObject({ maximum: 4, terminal: false });
        } else {
          expect(first.state.cardInstances[agenda]?.advancementCounters).toBe(
            1,
          );
        }
        verifyReplay(start, first.state);
        return;
      }
      expect(c.selected).toBe(install!.index);
      expect(install!.schedule!.jointRez).toBe(4);
      // Compare the incumbent as a challenger as well. A paid stop with a
      // later score is different from a stop at the original deadline.
      const advance = rows!.find(
        (row) => row.endings?.[0]?.path[0] === "advance_card",
      )!;
      expect(
        reviewOffense(rows!, advance.index)?.find(
          (row) => row.index === install!.index,
        )?.response,
      ).toBe(cash === 12 ? "score_conflict" : "covered");
      expect(first.state.corp.credits).toBe(cash - 4);
      let state = first.state;
      for (let i = 0; i < 2; ++i)
        state = diagnose(state, "Maestro", corp, true, true).state;
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      if (cash === 12) {
        expect(install!.schedule!.opportunity?.scoreFirst).toMatchObject({
          status: "known",
          shortfall: 1,
          reserved: 3,
          rez: 0,
          access: 0,
          rd: 1,
          maximum: runnerCredits === 7 ? 8 : 4,
          terminal: runnerCredits === 7,
        });
        state = defendRun(state, top, false);
        expect(state.cardInstances[top]?.rezzed).toBe(false);
        expect(state.corp.credits).toBe(6);
      } else {
        expect(install!.schedule!.opportunity?.scoreFirst).toBeUndefined();
        state = defendRun(state, top);
        expect(state.corp.credits).toBe(3);
        state = passRunnerAndDraw(state);
        for (let i = 0; i < 4; i++)
          state = diagnose(state, "Maestro", corp, true, true).state;
        expect(state.corp.scoreArea).toContain(agenda);
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("checks pressure across a second Runner turn before committing the remaining scoring budget", () => {
  const start = rewardWindow(13, 0);
  start.runner.credits = 1;
  releaseAiMatchRuntime(start.matchId);
  try {
    const first = diagnose(start, "Maestro", corp, true, true);
    const c = first.summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(c).rows!;
    const advance = rows.find((row) => row.index === c.selected)!;
    expect(advance.attack.rd).toBe(0);
    expect(advance.schedule?.opportunity?.rdAfterSaving).toMatchObject({
      access: 1,
    });
    const savingRisk = rows.find(
      (row) =>
        row.index !== c.selected &&
        row.attack.rd === 0 &&
        row.schedule?.opportunity?.rdAfterSaving?.access === 1,
    )!;
    expect(
      c.offense?.find((row) => row.index === savingRisk.index)?.response,
    ).toBe("unproved");
    let state = play(first.state, read(first.state, "corp", "end_turn"));
    for (let i = 0; i < 4; i++)
      state = play(state, read(state, "runner", "gain_credit"));
    state = passRunnerAndDraw(state);
    expect(state.runner.credits).toBe(5);
    const second = diagnose(state, "Maestro", corp, true, true);
    const selected = second.summary.probe.search!.strategicChoice!;
    expect(selected.bindings[selected.selected]?.site).toBe("rd");
    const layer = validateCompetitionPriceReceipt(selected).rows!.find(
      (row) => row.index === selected.selected,
    )!;
    expect(layer.attack.rd).toBe(0);
    expect(layer.schedule).toMatchObject({
      kind: "next",
      jointRez: 7,
      opportunity: { spareCredits: 0 },
    });
    verifyReplay(start, second.state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([
  { marks: 0, kind: "second", turns: 2, free: 1 },
  { marks: 1, kind: "second", turns: 2, free: 2 },
  { marks: 2, kind: "next", turns: 1, free: 0 },
])(
  "prices the same five-counter project after $marks advances",
  ({ marks, kind, turns, free }) => {
    const state = rewardWindow(10, marks);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
    });
    const window = createCorpTurnForecast(state, true).wait();
    const schedule = forecastScoreWindows(
      input,
      window,
      0,
      undefined,
      undefined,
      true,
    )?.[0];
    expect(schedule).toMatchObject({
      kind,
      advance: 5 - marks,
      access: 0,
      funding: 0,
      points: 3,
      opportunity: {
        runnerTurns: turns,
        spareClicks: free,
        spareCredits: 5 + marks,
        remainingPoints: 4,
        reward: { status: "no_target" },
      },
    });
  },
);

it("checks the lost rez and actual R&D access after taking the tied credit", () => {
  // Prescribe the other opening, then let H make each scoring decision.
  const start = rewardWindow(5);
  const agenda = start.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  const scanner = start.corp.hq[0]!;
  releaseAiMatchRuntime(start.matchId);
  try {
    let state = play(start, read(start, "corp", "gain_credit"));
    state = play(state, read(state, "corp", "end_turn"));
    state = passRunnerAndDraw(state);
    for (let i = 0; i < 4; i++) {
      const result = diagnose(state, "Maestro", corp, true, true);
      expect(result.summary.owner).toBe("corp.score_agenda");
      state = result.state;
    }
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.corp.hq).toContain(scanner);
    expect(state.corp.credits).toBe(3);
    state = play(state, read(state, "corp", "end_turn"));
    state = breakRdWall(state);
    state = play(state, read(state, "runner", "access_card"));
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([false, true])(
  "prepares a conditional score reward on the last free click (reverse %s)",
  (reverse) => {
    const initial = rewardWindow(5);
    const scanner = initial.corp.hq[0]!;
    const agenda = initial.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    releaseAiMatchRuntime(initial.matchId);
    try {
      const first = diagnose(initial, "Maestro", corp, true, true, reverse);
      const c = first.summary.probe.search!.strategicChoice!;
      expect(c.block).toBeNull();
      const { rows } = validateCompetitionPriceReceipt(c);
      expect(c.competition).toMatchObject({
        reason: "change",
        tieBreak: { method: "prepare_score_rez", selected: c.selected },
      });
      const held = rows!.find((r) => r.index === c.reference)!;
      const chosen = rows!.find((r) => r.index === c.selected)!;
      expect(c.offense?.find((r) => r.index === c.selected)).toMatchObject({
        response: "on_next_score",
        reason: "no_time_saved",
        threat: 0,
      });
      const corrupt = structuredClone(c);
      const tie =
        corrupt.competition && "tieBreak" in corrupt.competition
          ? corrupt.competition.tieBreak
          : undefined;
      if (tie?.method !== "prepare_score_rez")
        throw Error("missing reward receipt");
      tie.comparisons[0]!.delta++;
      expect(() => validateCompetitionPriceReceipt(corrupt)).toThrow(
        "corp_explanation:score_rez_tie",
      );
      expect(chosen.total).toBe(held.total);
      expect(chosen.attack).toEqual(held.attack);
      expect(chosen.attack).toMatchObject({
        terminal: false,
        rd: 1,
        maximum: 4,
      });
      expect(held.schedule?.opportunity?.reward?.status).toBe("no_target");
      expect(chosen.schedule?.opportunity).toMatchObject({
        runnerTurns: 1,
        spareClicks: 0,
        spareCredits: 1,
        remainingPoints: 4,
        reward: { status: "conditional_rd_stop", cost: 7, site: "rd" },
      });
      expect(first.summary.owner).toBe("corp.defend_servers");
      expect(
        first.state.corp.servers.find((s) => s.id === "rd")!.ice.at(-1),
      ).toBe(scanner);
      expect(first.state.corp.credits).toBe(4);
      expect(first.state.cardInstances[scanner]!.rezzed).toBe(false);
      if (reverse) return;
      // Fix the Runner pass and mandatory draw. Re-enter the controller
      // for each advance, scoring decision and mandatory target choice.
      let state = diagnose(first.state, "Maestro", corp, true, true).state;
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; i++) {
        const action = diagnose(state, "Maestro", corp, true, true);
        expect(action.summary.owner).toBe("corp.score_agenda");
        expect(
          action.summary.legal.find((a) => a.id === action.summary.choice),
        ).toMatchObject({
          type: i === 3 ? "score_agenda" : "advance_card",
          source: agenda,
        });
        state = action.state;
      }
      expect(state.corp.scoreArea).toContain(agenda);
      expect(state.corp.credits).toBe(1);
      expect(state.cardInstances[scanner]!.rezzed).toBe(false);
      const input = buildAiDecisionInput(state, "corp", {
        profileId: "corp-maestro-v0.1-hard",
        difficulty: "hard",
        ownDeckSnapshot: corp,
        actionNumber: state.stateVersion,
        decisionId: `${state.matchId}:${state.stateVersion}:corp`,
      });
      const execution =
        residentPlanPortfolioSnapshot(input)!.executorInstanceId;
      const decision = chooseAiAction(
        input,
        simulationEngineRuntimeOptions(state, "corp"),
      );
      expect(decision.selectedChoices).toMatchObject({
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [`rez_${scanner}_fixed`],
      });
      expect(residentPlanPortfolioSnapshot(input)?.executorInstanceId).toBe(
        execution,
      );
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      if (!applied.ok) throw Error(applied.error.message);
      state = applied.state;
      expect(state.cardInstances[scanner]!.rezzed).toBe(true);
      expect(state.corp.credits).toBe(1);
      // Verify the exact stop at the follow-up window.
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      expect(state.run?.encounteredIceId).toBe(scanner);
      expect(
        getLegalActions(state, "runner").some(
          (a) => a.type === "break_subroutine",
        ),
      ).toBe(false);
      state = play(state, read(state, "runner", "continue_run"));
      expect(state.run).toBeUndefined();
      verifyReplay(initial, state);
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  },
);

it.each([
  { cash: 3, marks: 2, agenda: 424, breaker: false },
  { cash: 5, marks: 1, agenda: 424, breaker: false },
  { cash: 5, marks: 2, agenda: 427, breaker: false },
  { cash: 5, marks: 2, agenda: 424, breaker: true },
  { cash: 8, marks: 2, agenda: 424, breaker: false },
])(
  "keeps the protection and timing tests for the score reward %j",
  ({ cash, marks, agenda, breaker }) => {
    const state = rewardWindow(cash, marks, agenda, breaker);
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const install = summary.legal.find(
      (a) => a.target === "rd" && a.definition === 442,
    )!;
    const slot = c.bindings.findIndex((b) => b.action === install.id);
    const { rows } = validateCompetitionPriceReceipt(c);
    const plan = rows!.find((row) => row.index === slot)!.schedule!;
    expect(c.competition).not.toMatchObject({
      tieBreak: { method: "prepare_score_rez" },
    });
    if (breaker) expect(plan.opportunity?.reward?.status).toBe("breakable");
    if (agenda !== 424) expect(plan.opportunity?.reward).toBeUndefined();
    if (cash === 8)
      expect(plan.opportunity?.reward?.status).toBe("already_reserved");
    if (cash === 3 || marks === 1) expect(plan.kind).toBe("second");
    if (cash === 3 || agenda !== 424 || breaker)
      expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
        "gain_credit",
      );
    if (marks === 1) {
      expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
        "advance_card",
      );
      expect(
        rows!.find((row) => row.index === c.selected)?.schedule?.kind,
      ).toBe("next");
    }
  },
);

it("measures both midgame score forts without overriding a terminal R&D obligation", () => {
  const state = meisterEMidgame();
  const { summary } = diagnose(state, "Maestro");
  const receipt = summary.probe.search!.strategicChoice!;
  expect(receipt).toMatchObject({
    block: "priority",
    protectedFortReview: true,
    values: null,
    selected: receipt.reference,
  });
  expect(receipt.competition).toBeUndefined();
  expect(receipt.bindings[receipt.selected]).toMatchObject({
    action: summary.choice,
    priority: "P2",
    site: "rd",
  });
  expect(
    receipt.options[receipt.selected]!.outlook?.after?.attack,
  ).toMatchObject({
    terminal: false,
    maximum: 3,
  });
  const observation = summary.observation!;
  expect(observation.searchLimit).toBe(24);
  const own = (definition: number) =>
    state.corp.hq.find(
      (id) => state.cardInstances[id]?.definitionId === definition,
    )!;
  for (const [site, destination, cash] of [
    ["r1", "r1", 16],
    ["new_remote", "r2", 17],
  ] as const) {
    const action = summary.legal.find(
      (a) => a.source === own(442) && a.target === site,
    )!;
    const slot = receipt.bindings.findIndex((b) => b.action === action.id);
    expect(receipt.bindings[slot]).toMatchObject({ site, priority: "P4" });
    expect(receipt.options[slot]).toMatchObject({
      role: "score",
      outlook: {
        after: { agendas: 1, attack: { terminal: true, maximum: 8 } },
      },
    });
    const path = observation.previews.find(
      (p) =>
        p.option === slot &&
        p.stop === "turn_complete" &&
        p.path.join("/") === "install_card/play_operation/install_card",
    );
    expect(path?.followUps).toEqual([
      { source: own(493), server: null },
      { source: own(424), server: destination },
    ]);
    expect(path?.position?.after).toMatchObject({
      cash,
      clicks: 0,
      agendas: 1,
    });
    // Reproduce the exact three actions independently of the forecast.
    let actual = state;
    for (const [source, server] of [
      [own(442), site],
      [own(493), undefined],
      [own(424), destination],
    ] as const) {
      actual = play(
        actual,
        getLegalActions(actual, "corp").find(
          (a) => a.source === source && a.payload?.serverId === server,
        )!,
      );
    }
    expect(actual.corp.credits).toBe(cash);
    expect(
      actual.corp.servers.find((s) => s.id === destination)!.root,
    ).toContain(own(424));
    verifyReplay(state, actual);
  }
  expect(diagnose(state, "Oldboy").summary.choice).toBe(summary.choice);
  const control = diagnose(state, "Maestro", corp, false).summary;
  expect(control.choice).toBe(summary.choice);
  expect(control.probe.search?.strategicChoice?.bindings).toHaveLength(1);
});

it("retains the delegated agenda across both fort sites when HQ contains another agenda", () => {
  const state = meisterEMidgame({ multiple: true });
  const result = diagnose(state, "Maestro").summary;
  const receipt = result.probe.search!.strategicChoice!;
  const targets = receipt.bindings.map((b) => b.site);
  expect(targets.sort()).toEqual(["new_remote", "r1", "rd"]);
  const transfers = result.observation!.previews.filter(
    (p) =>
      p.stop === "turn_complete" &&
      p.path.join("/") === "install_card/play_operation/install_card",
  );
  expect(transfers).toHaveLength(2);
  expect(new Set(transfers.map((p) => p.followUps[1]!.source)).size).toBe(1);
  expect(transfers.map((p) => p.followUps[1]!.server).sort()).toEqual([
    "r1",
    "r2",
  ]);
});

it.each([{ breaker: true }, { cash: 8 }, { ice: 491 }, { clicks: 1 }])(
  "does not certify a midgame fort without an effective funded route %j",
  (params) => {
    const state = meisterEMidgame(params);
    const review = diagnose(state, "Maestro").summary.probe.search!
      .strategicChoice!;
    expect(review.block).toBe("priority");
    expect(review.bindings.map((x) => x.site)).toEqual(["rd"]);
    expect(review.protectedFortReview).toBeUndefined();
  },
);

it("offers both midgame forts once in a free comparison, independent of legal action order", () => {
  const state = meisterEMidgame({ multiAccess: false, runnerCredits: 1 });
  for (const reverse of [false, true]) {
    const { summary } = diagnose(state, "Maestro", corp, true, false, reverse);
    const receipt = summary.probe.search!.strategicChoice!;
    expect(receipt.block).toBeNull();
    expect(receipt.protectedFortReview).toBeUndefined();
    const forts = receipt.options.flatMap((o, slot) =>
      o.role === "score" ? [slot] : [],
    );
    const layers = forts.filter(
      (i) => receipt.options[i]!.provider === "defense",
    );
    expect(layers.map((i) => receipt.bindings[i]!.site).sort()).toEqual([
      "new_remote",
      "r1",
    ]);
    const trials = forts.filter((i) => receipt.bindings[i]!.additionalScore);
    expect(trials).toHaveLength(1);
    const trial = trials[0]!;
    expect(receipt.bindings[trial]!.site).toBe("r1");
    expect(receipt.options[trial]!.outlook!.steps.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
      "advance_card",
    ]);
    const prices = receipt.competition!;
    if (!("searchCoverage" in prices))
      throw Error("missing comparison coverage");
    const coverage = prices.searchCoverage!;
    expect(coverage.filter((c) => c.firstMeasured)).toHaveLength(16);
    expect(coverage.reduce((sum, c) => sum + c.visits, 0)).toBeLessThanOrEqual(
      Math.max(24, coverage.length * 4),
    );
    const draw = receipt.bindings.findIndex((b) =>
      summary.legal.some((a) => a.type === "draw_card" && a.id === b.action),
    );
    expect(coverage[draw]).toMatchObject({ visits: 0, firstMeasured: false });
    expect(receipt.options[draw]!.outlook?.stop).toBe("information_boundary");
    expect(prices.rows!.find((r) => r.index === trial)).toMatchObject({
      protected: false,
      contested: { funded: true, next: true },
    });
    for (const slot of forts) {
      const offer = receipt.bindings[slot]!;
      expect(
        receipt.bindings.filter((b) => b.action === offer.action),
      ).toHaveLength(1);
      expect(receipt.options[slot]!.outlook?.after?.agendas).toBe(1);
      expect(receipt.competition!.rows!.some((r) => r.index === slot)).toBe(
        true,
      );
    }
    validateCompetitionPriceReceipt(receipt);
  }
});

it.each([1, 7])(
  "can actually build the first midgame fort at %i runner credits",
  (runnerCredits) => {
    const opening = meisterEMidgame({
      multiAccess: false,
      runnerCredits,
      remote: false,
    });
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = opening;
      for (let click = 0; click < 3; click++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const { choice, legal, probe } = result.summary;
        if (click === 0) {
          const receipt = probe.search!.strategicChoice!;
          expect(legal.find((a) => a.id === choice)).toMatchObject({
            definition: 442,
            target: "new_remote",
          });
          expect(receipt.options[receipt.selected]!.role).toBe("score");
          expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
            reason: "change",
          });
        }
        state = result.state;
      }
      const fort = state.corp.servers.find((s) => s.id === "r1")!;
      expect(
        fort.root.map((id) => state.cardInstances[id]!.definitionId),
      ).toContain(424);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("does not lose a strictly superior midgame HQ transfer to a tie between its sites", () => {
  const opening = meisterEMidgame({ multiAccess: false });
  for (const reverse of [false, true]) {
    const { summary } = diagnose(
      opening,
      "Maestro",
      corp,
      true,
      false,
      reverse,
    );
    const receipt = summary.probe.search!.strategicChoice!;
    const { rows, leaders } = validateCompetitionPriceReceipt(receipt);
    expect(receipt.competition).toMatchObject({
      reason: "change",
      tieBreak: {
        method: "fort_install_cost",
        target: "score_fort",
        comparisons: [{ criterion: "install_cost", delta: 1 }],
      },
    });
    const forts = rows!.filter((r) => r.hqTransfer === "secured");
    expect(forts).toHaveLength(2);
    expect(forts[0]!.total).toBe(forts[1]!.total);
    expect(forts[0]!.total).toBeGreaterThan(
      rows!.find((r) => r.index === receipt.reference)!.total,
    );
    expect(leaders).toEqual([receipt.selected]);
    expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
      definition: 442,
      target: "new_remote",
    });
    // Equal values alone are insufficient. Changing the bound ICE or the
    // observed risk must preserve the unresolved tie.
    const options = receipt.options;
    expect(
      rankCorpPlans(rows!, receipt.reference, 7, options, String).reason,
    ).toBe("tie");
    const control = structuredClone({ rows: rows!, options });
    const first = control.rows.find((row) => row.index === forts[0]!.index)!;
    first.attack.maximum -= 1;
    expect(
      rankCorpPlans(
        control.rows,
        receipt.reference,
        7,
        control.options,
        () => "same",
      ).reason,
    ).toBe("tie");
  }
});

it("retains the midgame score owner's reasons after the gate must protect R&D", () => {
  const opening = meisterEMidgame();
  releaseAiMatchRuntime(opening.matchId);
  try {
    let state = diagnose(opening, "Maestro", corp, true, true).state;
    for (const clicks of [2, 1]) {
      const result = diagnose(state, "Maestro", corp, true, true);
      const { dispositions, legal, probe } = result.summary;
      const installs = legal.filter(
        (a) => a.definition === 424 && a.type === "install_card",
      );
      expect(installs).toHaveLength(2);
      for (const install of installs) {
        const reason = dispositions.find((d) => d.actionId === install.id)!;
        expect(reason.ownerModuleId).toBe("corp.score_agenda");
        const review = probe.independentActions!.reviews.find(
          (r) => r.actionId === install.id,
        );
        const offered = probe.search!.strategicChoice!.bindings.filter(
          (b) => b.action === install.id,
        );
        if (install.target === "r1") {
          // The ordinary portfolio is unchanged. The separate comparison
          // now has an owner, so the inventory must not offer it twice.
          expect(reason.evidenceCode).toBe(
            clicks === 2
              ? "corp_score_protection_required:r1"
              : "corp_last_click_score_install_deferred:r1",
          );
          expect(review).toMatchObject({
            owner: "existing",
            status: "existing",
            reason: "current_or_strategic_owner_route",
          });
          expect(offered).toHaveLength(1);
          expect(offered[0]).toMatchObject({ additionalScore: true });
        } else {
          expect(review).toMatchObject({
            owner: "corp.score_agenda",
            status: "unknown",
            reason: reason.evidenceCode,
          });
          expect(offered).toHaveLength(1);
          expect(offered[0]?.directAction).toBe(true);
          expect(probe.search!.strategicChoice!.actionReviews).toContainEqual(
            expect.objectContaining({
              action: install.id,
              reason: "missing_project_quote",
            }),
          );
        }
      }
      state = result.state;
    }
    verifyReplay(opening, state);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

// F isolates a timing issue from the independent need to defend R&D.
// The singleton code gate is already active there. Corrosion leaves the
// Data Wall exposed. Only the Runner's optional pass below is scripted.
function developmentPosition({
  multiAccess = true,
  cards = [424, 493, 582, 567],
  ...params
}: MidgameSetup = {}) {
  return meisterEMidgame({ ...params, multiAccess, installedRd: 442, cards });
}

it.each([
  { card: 424, remote: true, due: 2 },
  { card: 424, remote: false, due: 2 },
  { card: 405, remote: true, due: 2 },
  { card: 432, remote: true, due: 1 },
])(
  "F executes the priced development on the same agenda and fort %j",
  ({ card, remote, due }) => {
    // Both income operations compete with the same voluntary install.
    // First keep the original three-card HQ. All three free clicks can
    // preserve that hand. With an HQ Interface this no longer reduces
    // the exposure compared to installing the agenda.
    const params = { cards: [card, 493, 502], remote };
    const ordinary = diagnose(developmentPosition(params), "Maestro");
    const free = ordinary.summary.probe.search!.strategicChoice!;
    const priced = validateCompetitionPriceReceipt(free).rows!;
    const kept = priced.find((r) => r.index === free.selected)!;
    const project = priced.find(
      (r) => free.bindings[r.index]!.additionalScore,
    )!;
    expect(kept.hold?.cards).toBe(3);
    expect(kept.attack.exposure).toBeLessThan(project.attack.exposure);
    expect(kept.total).toBeGreaterThan(project.total);
    expect(project.contested).toMatchObject({ funded: true, next: true });
    expect(
      free.options[free.selected]!.outlook!.steps.map((s) => s.type),
    ).toEqual(["gain_credit", "gain_credit", "gain_credit"]);
    const opening = developmentPosition({ ...params, hqMulti: true });
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === card,
    )!;
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = opening;
      const steps: string[] = [];
      const first = diagnose(state, "Maestro", corp, true, true);
      const { summary } = first;
      const receipt = summary.probe.search!.strategicChoice!;
      const binding = receipt.bindings[receipt.selected]!;
      expect(binding).toMatchObject({
        action: summary.choice,
        site: remote ? "r1" : "new_remote",
        additionalScore: true,
        priority: "P4",
      });
      expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
        type: "install_card",
        source: agenda,
        target: binding.site,
      });
      expect(summary.owner).toBe("corp.score_agenda");
      const { rows } = validateCompetitionPriceReceipt(receipt);
      expect(rows!.find((r) => r.index === receipt.selected)).toMatchObject({
        protected: false,
        contested: { funded: true, next: true, theftWins: false },
        schedule: { kind: "next", advance: 3, access: 1 },
        attack: { terminal: false },
      });
      state = first.state;
      steps.push("install_card");
      const site = state.corp.servers.find((s) => s.root.includes(agenda))!.id;
      expect(site).toBe("r1");
      for (let i = 0; i < 2; i++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const move = result.summary.legal.find(
          (a) => a.id === result.summary.choice,
        )!;
        if (i < due) {
          expect(move).toMatchObject({ type: "advance_card", source: agenda });
          expect(result.summary.owner).toBe("corp.score_agenda");
        }
        steps.push(move.type);
        state = result.state;
      }
      expect(steps).toEqual(
        receipt.options[receipt.selected]!.outlook!.steps.map((s) => s.type),
      );
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(due);
      expect(state.corp.credits).toBe(due === 2 ? 11 : 16);
      expect(state.corp.servers.find((s) => s.id === site)!.root).toContain(
        agenda,
      );
      expect(state.corp.scoreArea).not.toContain(agenda);
      for (const [side, type] of [
        ["corp", "end_turn"],
        ["runner", "end_turn"],
        ["corp", "mandatory_draw"],
      ] as const)
        state = play(
          state,
          getLegalActions(state, side).find((a) => a.type === type)!,
        );
      for (const type of [
        "advance_card",
        "advance_card",
        "advance_card",
        "score_agenda",
      ]) {
        const result = diagnose(state, "Maestro", corp, true, true);
        expect(
          result.summary.legal.find((a) => a.id === result.summary.choice),
        ).toMatchObject({
          type,
          source: agenda,
        });
        state = result.state;
      }
      expect(state.corp.scoreArea).toContain(agenda);
      expect(state.corp.credits).toBe(due === 2 ? 8 : 13);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

// Preserve the original four-card counterexample. An open search at a
// different slot must not hide a measured, less exposed way to keep the
// agenda. The real controller still chooses the first action only.
it.each([
  { card: 424, remote: true },
  { card: 424, remote: false },
  { card: 405, remote: true },
  { card: 432, remote: true },
])(
  "G prices all measured ways of holding against the development %j",
  ({ card, remote }) => {
    const opening = developmentPosition({
      cards: [card, 493, 582, 567],
      remote,
    });
    const a = diagnose(opening, "Maestro");
    const b = diagnose(opening, "Maestro", corp, true, false, true);
    const c = a.summary.probe.search!.strategicChoice!;
    const receipt = c.competition!;
    const { rows, partial } = validateCompetitionPriceReceipt(c);
    expect(partial).toBe(true);
    expect(b.summary.probe.search!.strategicChoice!.competition).toEqual(
      receipt,
    );
    expect(hashState(a.state)).toBe(hashState(b.state));
    expect(c.values).toBeNull();
    expect(receipt).toMatchObject({
      comparisonScope: "measured_paths",
      reason: "change",
    });
    if (!("searchCoverage" in receipt) || !receipt.searchCoverage)
      throw Error("Missing measured paths");
    const coverage = receipt.searchCoverage;
    expect(
      coverage.reduce((sum, item) => sum + item.visits, 0),
    ).toBeLessThanOrEqual(Math.max(24, coverage.length * 4));
    expect(coverage.filter((r) => r.visits > 0)).toHaveLength(
      coverage.length - 1,
    );
    expect(coverage.some((r) => !r.complete)).toBe(true);
    const byType = (type: string, definition?: number) => {
      const action = a.summary.legal.find(
        (l) =>
          l.type === type &&
          (!definition || l.definition === definition) &&
          (type !== "install_card" ||
            l.target === (remote ? "r1" : "new_remote")),
      )!;
      const index = c.bindings.findIndex((b) => b.action === action.id);
      expect(index).toBeGreaterThanOrEqual(0);
      return index;
    };
    const operation = byType("play_operation", 493),
      credit = byType("gain_credit"),
      install = byType("install_card", card);
    expect(c.reference).toBe(operation);
    expect(c.selected).toBe(credit);
    expect(coverage[operation]).toMatchObject({ visits: 3, complete: true });
    expect(coverage[credit]).toMatchObject({ visits: 6, complete: true });
    expect(coverage[install]!.visits).toBeGreaterThanOrEqual(3);
    expect(coverage[install]).toMatchObject({
      firstMeasured: true,
      complete: remote,
    });
    const upgrade = c.options.findIndex((o) => o.rootActivation === "unpriced");
    const target = a.summary.legal.find(
      (l) => l.id === c.bindings[upgrade]!.action,
    )!;
    expect(target).toMatchObject({
      definition: 582,
      type: "install_card",
      target: "rd",
    });
    // The effect cannot be priced by deferring this exact placement
    // to the second click. No sibling may claim that unknown receipt.
    for (const index of [operation, credit, install])
      expect(a.summary.observation!.previews).toContainEqual(
        expect.objectContaining({
          option: index,
          visit: "excluded",
          stop: "root_activation_not_in_native_forecast",
          followUps: [{ source: target.source, server: target.target }],
          value: null,
        }),
      );
    expect(
      rows
        ?.filter((r) => !c.bindings[r.index]!.directAction)
        .map((r) => r.index)
        .sort(),
    ).toEqual([credit, operation, install, upgrade].sort());
    expect(c.options[upgrade]!.outlook!.steps[0]).toMatchObject({
      type: "install_card",
      inactiveRoot: true,
    });
    expect(rows!.find((r) => r.index === upgrade)).toMatchObject({
      optionalPlacement: true,
    });
    expect(coverage[byType("draw_card")]).toMatchObject({
      visits: 0,
      firstMeasured: false,
      stop: "information_boundary",
    });
    const agenda = rows!.find((r) => r.index === install)!;
    expect(c.bindings[install]).toMatchObject({
      additionalScore: true,
      site: remote ? "r1" : "new_remote",
    });
    expect(agenda).toMatchObject({
      protected: false,
      contested: { next: true, funded: true, theftWins: false },
      schedule: { advance: 3, access: 1 },
    });
    expect(
      agenda.endings!.some(
        (e) => e.path[0] === "install_card" && e.path[1] === "advance_card",
      ),
    ).toBe(true);
    const paid = rows!.find((r) => r.index === operation)!;
    const full = rows!.find((r) => r.index === credit)!;
    expect(paid.total).toBeGreaterThan(agenda.total);
    expect(full.total).toBeGreaterThan(paid.total);
    expect(paid.attack.exposure).toBeLessThan(agenda.attack.exposure);
    expect(full.attack.exposure).toBeLessThan(paid.attack.exposure);
    const hashes = new Set<string>();
    for (const held of [paid, full]) {
      const endpoint = c.options[held.index]!.outlook!;
      expect(held.total).toBe(Math.max(...held.endings!.map((e) => e.total)));
      expect(held.attack.maximum).toBe(agenda.attack.maximum);
      expect(held.hold).toMatchObject({
        cards: held === paid ? 3 : 4,
        window: "second",
      });
      expect(endpoint.after.cash).toBe(held === paid ? 19 : 16);
      expect(endpoint.steps.map((s) => s.type)).toEqual(
        held === paid
          ? ["play_operation", "gain_credit", "gain_credit"]
          : ["gain_credit", "gain_credit", "gain_credit"],
      );
      // Replay every priced sibling, including all three placements
      // of the operation. Only the no-spend path keeps four HQ cards.
      for (const end of held.endings!) {
        let next = opening;
        for (const type of end.path) {
          expect(["gain_credit", "play_operation"]).toContain(type);
          const action = getLegalActions(next, "corp").find(
            (a) =>
              a.type === type &&
              (a.type !== "play_operation" ||
                next.cardInstances[a.source]!.definitionId === 493),
          )!;
          next = play(next, action);
        }
        const played = end.path.includes("play_operation");
        expect(end.total).toBe(played ? paid.total : full.total);
        expect(next.corp.credits).toBe(played ? 19 : 16);
        expect(next.corp.hq).toHaveLength(played ? 3 : 4);
        expect(next.corp.clicks).toBe(0);
        verifyReplay(opening, next);
        if (played) hashes.add(hashState(next));
      }
    }
    expect(full.endings!.map((e) => e.path)).toEqual(
      expect.arrayContaining([
        ["gain_credit", "play_operation", "gain_credit"],
        ["gain_credit", "gain_credit", "play_operation"],
        ["gain_credit", "gain_credit", "gain_credit"],
      ]),
    );
    expect(hashes.size).toBe(1);
    const wrong = structuredClone(c);
    Object.assign(wrong.competition!, {
      comparisonScope: "first_measured_paths",
    });
    expect(() => validateCompetitionPriceReceipt(wrong)).toThrow(
      "corp_explanation:comparison_coverage",
    );
    const inflated = structuredClone(c);
    const ends = inflated.competition!.rows!.find(
      (row) => row.index === credit,
    )!.endings!;
    Object.assign(ends[1]!, { total: agenda.total + 100 });
    expect(() => validateCompetitionPriceReceipt(inflated)).toThrow(
      "corp_explanation:comparison_coverage",
    );
  },
);

it.each([[424], [424, 493]].map((cards) => ({ cards })))(
  "G keeps a certified project when exposure stays equal %j",
  ({ cards }) => {
    const opening = developmentPosition({ cards });
    const { summary } = diagnose(opening, "Maestro");
    const receipt = summary.probe.search!.strategicChoice!;
    const slot = receipt.bindings.findIndex((b) => b.additionalScore);
    expect(receipt.bindings[slot]).toMatchObject({ site: "r1" });
    const option = receipt.options[slot]!;
    expect(option.outlook!.steps.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
      "advance_card",
    ]);
    expect(option.outlook!.before.attack).toMatchObject({
      maximum: 3,
      exposure: 3,
      terminal: false,
    });
    expect(option.outlook!.after.attack).toMatchObject({
      maximum: 3,
      exposure: 3,
      terminal: false,
    });
    const { rows } = validateCompetitionPriceReceipt(receipt);
    if (cards.length === 1) {
      expect(receipt.competition!.reason).toBe("conditional_reference");
      expect(rows).toHaveLength(2);
      expect(rows!.some((r) => r.index === receipt.reference)).toBe(false);
      expect(rows!.find((r) => r.index === slot)).toMatchObject({
        protected: false,
        contested: { next: true, funded: true, theftWins: false },
      });
      expect(rows!.find((r) => r.index === slot)!.total).toBeGreaterThan(
        rows!.find((r) => r.index !== slot)!.total,
      );
      expect(receipt.selected).toBe(receipt.reference);
      expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
        "draw_card",
      );
    } else {
      expect(receipt.competition).toMatchObject({
        reason: "change",
        risk: { allowed: true, reason: "no_extra_exposure", extra: 0 },
      });
      expect(receipt.selected).toBe(slot);
      expect(rows!.find((r) => r.index === slot)).toMatchObject({
        protected: false,
        contested: { next: true, funded: true, theftWins: false },
      });
    }
  },
);

it.each([582, 502])(
  "J keeps the full HQ, one payout and both agenda projects distinct with %i",
  (support) => {
    const opening = developmentPosition({
      cards: [424, 405, 493, support, 567],
    });
    let double!: Price;
    const first = diagnose(
      opening,
      "Maestro",
      corp,
      true,
      false,
      false,
      false,
      support === 502
        ? (row) => {
            double = row;
          }
        : undefined,
    );
    const second = diagnose(opening, "Maestro", corp, true, false, true);
    const c = first.summary.probe.search!.strategicChoice!;
    expect(second.summary.probe.search!.strategicChoice!.competition).toEqual(
      c.competition,
    );
    const { rows } = validateCompetitionPriceReceipt(c);
    const installs = c.bindings.flatMap((b, i) =>
      b.additionalScore ? [i] : [],
    );
    expect(installs).toHaveLength(2);
    const candidates = installs.map(
      (index) => rows!.find((r) => r.index === index)!,
    );
    expect(candidates.map((r) => r.schedule!.points).sort()).toEqual([2, 3]);
    for (const candidate of candidates) {
      const kept = candidate.contested!.holdingWindows!;
      expect(kept.map((h) => h.index)).toEqual(
        rows!.filter((r) => r !== candidate).map((r) => r.index),
      );
      expect(kept.every((h) => h.window === "second")).toBe(true);
      expect(candidate.attack).toMatchObject({ maximum: 5, terminal: false });
      expect(candidate.hold).toMatchObject({ counted: false, cards: 4 });
      expect(candidate.contested).toMatchObject({
        next: true,
        theftWins: false,
      });
    }
    const full = rows!.find((r) => r.hold?.cards === 5 && r.hold.counted)!;
    const winner = rows!.find((r) => r.index === c.selected)!;
    expect(winner.total).toBeGreaterThanOrEqual(full.total);
    if (winner !== full) {
      expect(c.bindings[winner.index]).toMatchObject({
        directAction: true,
        site: "hq",
      });
      expect(first.summary.choice).toBe(c.bindings[winner.index]!.action);
    }
    const single = rows!.find((r) => r.index === c.reference)!;
    expect(full.hold).toMatchObject({ cards: 5, counted: true });
    expect(full.attack.exposure).toBe(2);
    expect(single.hold).toMatchObject({ cards: 4, counted: true });
    expect(single.attack.exposure).toBe(2.5);
    expect(c.options[full.index]!.outlook!.after.cash).toBe(16);
    expect(c.options[single.index]!.outlook!.after.cash).toBe(19);
    expect(candidates.every((r) => r.total < single.total)).toBe(true);
    if (support === 582) {
      const owned = rows!.filter((r) => !c.bindings[r.index]!.directAction);
      expect(owned).toHaveLength(5);
      const placement = owned.find(
        (r) => c.options[r.index]!.rootActivation === "unpriced",
      )!;
      expect(placement.optionalPlacement).toBe(true);
      expect(c.options[placement.index]!.outlook!.steps[0]?.inactiveRoot).toBe(
        true,
      );
      return;
    }
    // With two approved receipts the other head must still reach both
    // operations. Restrict only this ranking probe to the former subset.
    // Its three prices and windows are all from this real search.
    expect(double.hold?.cards).toBe(3);
    expect(double.attack.exposure).toBeCloseTo(10 / 3, 8);
    const best = rows!.find((r) => r.index === double.index)!;
    expect(best.endings).toContainEqual(
      expect.objectContaining({ total: double.total, hold: double.hold }),
    );
    expect(best.total).toBeGreaterThan(double.total);
    const former = [double, ...candidates].sort((a, b) => a.index - b.index);
    const result = rankCorpPlans(former, double.index);
    expect(result).toMatchObject({
      reason: "change",
      risk: { allowed: true, reason: "earlier_score" },
    });
    const elected = candidates.find((r) => r.index === result.leaders[0])!;
    expect(elected.schedule!.points).toBe(2);
    const risk = result.risk!;
    expect(installs).not.toContain(risk.against);
    const held = former.find((r) => r.index === risk.against)!;
    expect(held.hold!.counted).toBe(true);
    expect(risk.extra).toBeCloseTo(
      elected.attack.exposure - held.attack.exposure,
      8,
    );
    expect(risk.extra).toBeGreaterThan(0);
    expect(risk.cost).toBeCloseTo(
      held.components.exposure - elected.components.exposure,
      8,
    );
    expect(risk.gain).toBeGreaterThan(risk.cost);
    // A sibling may still have the highest scalar for some *other*
    // agenda. Only the clock of the proposed install can prove a gain.
    const testClock = (shorter: boolean) =>
      rankCorpPlans(
        former.map((row) =>
          row === elected
            ? {
                ...row,
                contested: {
                  ...row.contested!,
                  holdingWindows: shorter
                    ? [{ index: double.index, window: "next" as const }]
                    : [],
                },
              }
            : row,
        ),
        double.index,
      );
    expect(testClock(true).risk).toMatchObject({
      reason: "no_time_saved",
      allowed: false,
    });
    expect(testClock(false).risk).toMatchObject({
      reason: "no_hold",
      allowed: false,
    });
  },
);

it("J compares a contested agenda with the other install, never with itself", () => {
  const opening = developmentPosition({
    cards: [424, 405, 493, 582],
    hqMulti: true,
  });
  const { summary } = diagnose(opening, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const elected = rows!.find((r) => r.index === c.selected)!;
  const sibling = rows!.find((r) => r !== elected && r.contested)!;
  expect(elected.schedule?.points).toBe(3);
  expect(sibling.schedule?.points).toBe(2);
  expect(elected.contested!.holdingWindows!.map((h) => h.index)).toEqual(
    rows!.filter((r) => r !== elected).map((r) => r.index),
  );
  expect(c.competition).toMatchObject({
    reason: "change",
    risk: {
      against: sibling.index,
      allowed: true,
      reason: "no_extra_exposure",
    },
  });
});

// H isolates the last click. There is a Data Wall in r1, with no
// installed wall breaker unless the test explicitly supplies one.
function finalChoice(cards: number[], cash = 13, corrosion = false) {
  return developmentPosition({ cards, cash, clicks: 1, corrosion });
}

it.each([
  { cards: [424, 405, 493, 582, 567], chosen: 424, markers: 5, points: [2, 3] },
  { cards: [424, 405], chosen: 424, markers: 5, points: [2, 3] },
  { cards: [424, 432, 493, 582, 567], chosen: 432, markers: 4, points: [3, 4] },
])(
  "H prices each last-click agenda and follows the selected copy through two Runner passes %j",
  ({ cards, chosen, markers, points }) => {
    const opening = finalChoice(cards);
    const inverse = diagnose(opening, "Maestro", corp, true, false, true);
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      expect(
        inverse.summary.probe.search!.strategicChoice!.competition,
      ).toEqual(c.competition);
      expect(hashState(first.state)).toBe(hashState(inverse.state));
      expect(c.competition).toMatchObject({
        reason: "change",
        comparisonScope: "completed_search",
      });
      const { rows } = validateCompetitionPriceReceipt(c);
      const projects = rows!.filter((r) => !!r.schedule);
      expect(projects.map((r) => r.schedule!.points).sort()).toEqual(points);
      for (const row of projects) {
        const other = projects.find((r) => r !== row)!;
        expect(row).toMatchObject({
          protected: true,
          hold: { counted: false, points: other.schedule!.points },
          schedule: {
            kind: "second",
            jointRez: 6,
            free: 7,
            access: 0,
            afterSaving: { access: 0 },
          },
          attack: { maximum: 0, terminal: false },
        });
        const move = first.summary.legal.find(
          (a) => a.id === c.bindings[row.index]!.action,
        )!;
        expect(move).toMatchObject({ type: "install_card", target: "r1" });
        expect(
          planningCardFactsByDefinitionId(move.definition!)?.agendaPoints,
        ).toBe(row.schedule!.points);
        expect(
          planningCardFactsByDefinitionId(move.definition!)
            ?.advancementRequirement,
        ).toBe(row.schedule!.advance);
      }
      const selected = projects.find((r) => r.index === c.selected)!;
      expect(selected.total).toBeGreaterThan(
        Math.max(...rows!.filter((r) => r !== selected).map((r) => r.total)),
      );
      const copy = opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === chosen,
      )!;
      let state = first.state;
      expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        copy,
      );
      expect(state.corp.clicks).toBe(0);
      for (const count of [3, markers - 3]) {
        for (const [side, type] of [
          ["corp", "end_turn"],
          ["runner", "end_turn"],
          ["corp", "mandatory_draw"],
        ] as const) {
          state = play(
            state,
            getLegalActions(state, side).find((a) => a.type === type)!,
          );
        }
        for (let i = 0; i < count; i++) {
          const step = diagnose(state, "Maestro", corp, true, true);
          expect(
            step.summary.legal.find((a) => a.id === step.summary.choice),
          ).toMatchObject({ type: "advance_card", source: copy });
          state = step.state;
        }
      }
      expect(state.cardInstances[copy]!.advancementCounters).toBe(markers);
      const score = diagnose(state, "Maestro", corp, true, true);
      expect(
        score.summary.legal.find((a) => a.id === score.summary.choice),
      ).toMatchObject({ type: "score_agenda", source: copy });
      expect(score.state.corp.scoreArea).toContain(copy);
      expect(score.state.corp.credits).toBe(opening.corp.credits - markers);
      verifyReplay(opening, score.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cards: [424, 405, 493, 582, 567], first: 424, counted: true },
  { cards: [405, 432, 493], first: 432, counted: false },
])(
  "I compares another exposed install without borrowing the occupied fort's protection %j",
  ({ cards, first, counted }) => {
    const opening = finalChoice(cards);
    const existing = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === first,
    )!;
    const offered = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 405,
    )!;
    function follow(reverse: boolean) {
      releaseAiMatchRuntime(opening.matchId);
      try {
        let state = diagnose(
          opening,
          "Maestro",
          corp,
          true,
          true,
          reverse,
        ).state;
        expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          existing,
        );
        // Run the real completion decision to release this turn's
        // commitment before asking about another project.
        const end = diagnose(state, "Maestro", corp, true, true, reverse);
        expect(
          end.summary.legal.find((a) => a.id === end.summary.choice),
        ).toMatchObject({ type: "end_turn" });
        state = end.state;
        for (const [side, type] of [
          ["runner", "end_turn"],
          ["corp", "mandatory_draw"],
        ] as const) {
          state = play(
            state,
            getLegalActions(state, side).find((a) => a.type === type)!,
          );
        }
        const result = diagnose(state, "Maestro", corp, true, true, reverse);
        verifyReplay(opening, result.state);
        return result;
      } finally {
        releaseAiMatchRuntime(opening.matchId);
      }
    }
    const a = follow(false),
      b = follow(true);
    const c = a.summary.probe.search!.strategicChoice!;
    expect(b.summary.probe.search!.strategicChoice!.competition).toEqual(
      c.competition,
    );
    expect(hashState(b.state)).toBe(hashState(a.state));
    const { rows } = validateCompetitionPriceReceipt(c);
    const slot = c.bindings.findIndex((b) => b.additionalScore);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(
      a.summary.legal.find((x) => x.id === c.bindings[slot]!.action),
    ).toMatchObject({
      source: offered,
      type: "install_card",
      target: "new_remote",
    });
    const challenge = rows!.find((r) => r.index === slot)!;
    expect(challenge).toMatchObject({
      protected: false,
      attack: { maximum: 2, terminal: false },
      additionalProject: {
        counted,
        schedule: { kind: "next", points: 2, advance: 3, access: 1 },
      },
    });
    expect(c.options[slot]!.outlook!.steps.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
      "advance_card",
    ]);
    if (counted) {
      expect(challenge.contested).toMatchObject({ next: true, funded: true });
      expect(challenge.schedule).toEqual(challenge.additionalProject!.schedule);
    } else {
      expect(challenge.schedule).toMatchObject({
        kind: "second",
        points: 4,
        advance: 4,
        access: 0,
      });
      expect(challenge.contested).toBeUndefined();
    }
    expect(challenge.total).toBeLessThan(
      rows!.find((r) => r.index === c.selected)!.total,
    );
    expect(
      a.summary.legal.find((x) => x.id === a.summary.choice),
    ).toMatchObject({ source: existing, type: "advance_card" });
    expect(a.state.cardInstances[existing]!.advancementCounters).toBe(1);
    expect(a.state.corp.hq).toContain(offered);
  },
);

it("H keeps both last-click schedules when only one agenda fits the joint reserve", () => {
  const opening = finalChoice([424, 432, 493, 582, 567], 9);
  const { summary } = diagnose(opening, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const rejected = rows!.find((r) => r.schedule?.points === 3)!;
  // This line keeps the four-point agenda. Its better HQ credit must
  // neither erase nor fund the actual five-counter project.
  expect(rejected).toMatchObject({
    protected: false,
    schedule: {
      kind: "none",
      reason: "outside_horizon",
      shortfall: 1,
      advance: 5,
      free: 3,
      funding: 2,
      jointRez: 6,
    },
    hold: { points: 4, counted: true },
  });
  expect(rejected.development).toBeUndefined();
  expect(rejected.contested).toBeUndefined();
  expect(rows!.find((r) => r.index === c.selected)).toMatchObject({
    protected: true,
    schedule: {
      kind: "second",
      points: 4,
      advance: 4,
      free: 3,
      funding: 1,
      jointRez: 6,
    },
    hold: { points: 3, counted: false },
  });
  expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
    definition: 432,
    target: "r1",
  });
});

// Play both installations up to the last free click under control.
// Only the second agenda is in hand. A calculation for just this copy
// would erase the earlier install from the holding and advance paths.
it.each([
  { first: 424, second: 405, corrosion: true },
  { first: 424, second: 405, corrosion: false },
  { first: 405, second: 424, corrosion: true },
  { first: 405, second: 424, corrosion: false },
])(
  "L keeps both clocks when a second fort competes with the last advance %j",
  ({ first, second, corrosion }) => {
    const opening = meisterEMidgame({
      cards: [first, second, 493, 567, 442],
      cash: 18,
      corrosion,
    });
    const held = (card: number) =>
      opening.corp.hq.find(
        (source) => opening.cardInstances[source]!.definitionId === card,
      )!;
    let state = opening;
    for (const [card, site] of [
      [442, "rd"],
      [first, "r1"],
    ] as const) {
      state = play(
        state,
        getLegalActions(state, "corp").find(
          (a) =>
            a.type === "install_card" &&
            a.source === held(card) &&
            a.payload?.serverId === site,
        )!,
      );
    }
    expect(state.corp.clicks).toBe(1);
    const a = diagnose(state, "Maestro");
    const b = diagnose(state, "Maestro", corp, true, false, true);
    const c = a.summary.probe.search!.strategicChoice!;
    expect(b.summary.probe.search!.strategicChoice!.competition).toEqual(
      c.competition,
    );
    expect(hashState(b.state)).toBe(hashState(a.state));
    const { rows } = validateCompetitionPriceReceipt(c);
    const extra = rows!.find((r) => r.additionalProject)!;
    const order = c.bindings[extra.index]!;
    expect(order).toMatchObject({ additionalScore: true, site: "new_remote" });
    const before = first === 424 ? 3 : 2;
    const after = second === 424 ? 3 : 2;
    // A protected prior project supplies no protection to the second site.
    const counted = corrosion && after > before;
    expect(extra).toMatchObject({
      protected: false,
      schedule: {
        points: counted ? after : before,
        kind: "second",
        advance: 5,
      },
      additionalProject: {
        counted,
        schedule: {
          kind: "second",
          advance: 5,
          points: after,
          access: 1,
          afterSaving: { access: 1 },
        },
      },
    });
    if (counted)
      expect(extra.contested).toMatchObject({ funded: true, next: false });
    else expect(extra.contested).toBeUndefined();
    const elected = rows!.find((r) => r.index === c.selected)!;
    expect(elected).toMatchObject({
      schedule: { points: before, advance: corrosion ? 5 : 4, kind: "second" },
      // When the two-point agenda is exposed, the three-point agenda
      // in HQ supplies the better clock. Its value must count only once.
      hold: { points: after, counted: corrosion && after > before },
    });
    if (elected.hold!.counted) {
      expect(elected.hold!.credited).toBe(5);
      expect(elected.development).toBeUndefined();
    } else {
      expect(elected.development!.credited).toBeGreaterThan(
        elected.hold!.credited,
      );
    }
    expect(elected.total).toBeGreaterThan(extra.total);
    const chosen = a.summary.legal.find((l) => l.id === a.summary.choice)!;
    if (corrosion) expect(chosen.type).toBe("gain_credit");
    else
      expect(chosen).toMatchObject({
        type: "advance_card",
        source: held(first),
      });
    expect(a.state.corp.hq).toContain(held(second));
    verifyReplay(opening, a.state);
    const projected = play(
      state,
      getLegalActions(state, "corp").find(
        (act) => act.actionId === order.action,
      )!,
    );
    expect(projected.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      held(first),
    );
    expect(projected.corp.servers.find((s) => s.id === "r2")!.root).toContain(
      held(second),
    );
    verifyReplay(opening, projected);
  },
);

function firstFortWithSecondSite(
  cash: number,
  ice: number,
  exposed = 424,
  other = 405,
) {
  const opening = meisterEMidgame({
    cards: [exposed, other, 493, 567, 442],
    cash,
  });
  RealEngineFixtureBuilder.forState(opening).withCorpIceOnServer("r2", ice);
  expect(validateGameState(opening).ok).toBe(true);
  const held = (card: number) =>
    opening.corp.hq.find(
      (source) => opening.cardInstances[source]!.definitionId === card,
    )!;
  let state = opening;
  for (const [card, site] of [
    [442, "rd"],
    [exposed, "r1"],
  ] as const) {
    state = play(
      state,
      getLegalActions(state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === held(card) &&
          a.payload?.serverId === site,
      )!,
    );
  }
  return { opening, held, start: state };
}

function stealFirstRemote(state: GameState) {
  for (const type of [
    "start_run",
    "rez_ice",
    "break_subroutine",
    "continue_run",
    "continue_run",
    "access_card",
    "steal_agenda",
  ]) {
    const action = getLegalActions(
      state,
      type === "rez_ice" ? "corp" : "runner",
    ).find(
      (a) =>
        a.type === type &&
        (type !== "start_run" || a.payload?.serverId === "r1"),
    )!;
    state = play(state, action);
  }
  return state;
}

function passRunnerAndDraw(state: GameState) {
  for (const [side, type] of [
    ["runner", "end_turn"],
    ["corp", "mandatory_draw"],
  ] as const)
    state = play(
      state,
      getLegalActions(state, side).find((a) => a.type === type)!,
    );
  return state;
}

it.each([
  { cash: 13, funding: 2, kind: "none" },
  { cash: 14, funding: 1, kind: "second" },
  { cash: 15, funding: 0, kind: "second" },
])(
  "R keeps both agenda prices beside a deferred defensive asset %j",
  ({ cash, funding, kind }) => {
    const opening = developmentPosition({
      cash,
      clicks: 2,
      cards: [424, 405, 567, 529, 451],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        definition: 451,
        target: "r1",
      });
      const second = diagnose(
        first.state,
        "Maestro",
        corp,
        true,
        true,
        cash === 15,
      );
      const { summary } = second;
      const c = summary.probe.search!.strategicChoice!;
      const receipt = validateCompetitionPriceReceipt(c);
      const move = (index: number) =>
        summary.legal.find((a) => a.id === c.bindings[index]!.action)!;
      const asset = c.bindings.findIndex(
        (_, i) => move(i).definition === 529 && move(i).target === "new_remote",
      );
      expect(move(asset)).toMatchObject({
        type: "install_card",
        target: "new_remote",
      });
      expect(c.options[asset]).toMatchObject({
        provider: "defense",
        rootActivation: "unpriced",
      });
      expect(c.competition).toMatchObject({
        hidden: expect.not.arrayContaining([asset]),
        estimates: expect.arrayContaining([
          expect.objectContaining({
            index: asset,
            reason: "root_activation_not_in_native_forecast",
          }),
        ]),
      });
      const quote = getLegalActions(first.state, "corp").find(
        (a) => a.actionId === move(asset).id,
      )!;
      const built = play(first.state, quote);
      expect(built.cardInstances[quote.source!]!.rezzed).toBe(false);
      expect(built.corp.credits).toBe(first.state.corp.credits);
      verifyReplay(opening, built);
      const prices = receipt.rows!;
      const placement = prices.find((r) => r.index === asset)!;
      expect(placement).toMatchObject({ optionalPlacement: true });
      expect(c.options[asset]!.outlook!.steps[0]).toMatchObject({
        inactiveRoot: true,
        cashAfter: built.corp.credits,
        clicksAfter: built.corp.clicks,
      });
      expect(
        prices.filter((r) => !c.bindings[r.index]!.directAction),
      ).toHaveLength(4);
      const agendas = prices.filter(
        (r) =>
          c.options[r.index]!.role === "score" &&
          move(r.index).type === "install_card",
      );
      expect(agendas).toHaveLength(2);
      expect(prices.some((r) => move(r.index).type === "gain_credit")).toBe(
        true,
      );
      for (const id of [424, 405]) {
        const row = agendas.find((r) => move(r.index).definition === id)!;
        expect(move(row.index).target).toBe("r1");
        expect(row).toMatchObject({
          protected: kind === "second",
          schedule: {
            kind,
            points: id === 424 ? 3 : 2,
            advance: 5,
            free: cash - 10,
            jointRez: 9,
            funding,
            access: 0,
          },
          attack: { maximum: id === 424 ? 2 : 3, terminal: false },
        });
      }
      const card = move(c.selected);
      expect(card).toMatchObject({
        type: "install_card",
        definition: 424,
        target: "r1",
        id: summary.choice,
      });
      expect(
        second.state.corp.servers.find((s) => s.id === "r1")!.root,
      ).toContain(card.source);
      verifyReplay(opening, second.state);
      if (cash === 14) {
        // At the exact funding threshold the Runner actually makes us
        // spend four of the nine reserved credits. Only the Runner's
        // actions and that defensive rez are prescribed.
        let state = diagnose(second.state, "Maestro", corp, true, true).state;
        for (const [side, type] of [
          ["runner", "start_run"],
          ["corp", "rez_ice"],
          ["runner", "continue_run"],
        ] as const) {
          const action = getLegalActions(state, side).find(
            (a) =>
              a.type === type &&
              (type !== "start_run" || a.payload?.serverId === "r1"),
          )!;
          if (type === "rez_ice")
            expect(state.cardInstances[action.source!]!.definitionId).toBe(451);
          state = play(state, action);
        }
        expect(state.corp.credits).toBe(9);
        expect(state.runner.scoreArea).toHaveLength(0);
        const moves: string[] = [];
        for (let turn = 0; turn < 2; turn++) {
          state = passRunnerAndDraw(state);
          for (
            let i = 0;
            i < 6 &&
            state.timingPoint === "corp_action.main" &&
            !state.corp.scoreArea.length;
            i++
          ) {
            const step = diagnose(state, "Maestro", corp, true, true);
            const move = step.summary.legal.find(
              (a) => a.id === step.summary.choice,
            )!;
            moves.push(move.type);
            if (move.type === "advance_card" || move.type === "score_agenda")
              expect(move.source).toBe(card.source);
            state = step.state;
          }
        }
        expect(moves.filter((m) => m === "gain_credit")).toHaveLength(1);
        expect(moves.filter((m) => m === "advance_card")).toHaveLength(5);
        expect(moves.at(-1)).toBe("score_agenda");
        expect(state.corp.scoreArea).toContain(card.source);
        expect(state.corp.credits).toBe(5);
        verifyReplay(opening, state);
      }
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { extra: 582, reverse: false },
  { extra: 405, reverse: true },
])(
  "R measures both immediately active region sites on a full hand %j",
  ({ extra, reverse }) => {
    const opening = developmentPosition({
      cash: 10,
      cards: [424, extra, 493, 567, 529, 450],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    const step = diagnose(opening, "Maestro", corp, true, false, reverse);
    const c = step.summary.probe.search!.strategicChoice!;
    const { rows } = validateCompetitionPriceReceipt(c);
    const move = (index: number) =>
      step.summary.legal.find((a) => a.id === c.bindings[index]!.action)!;
    const regions = rows!.filter((r) => move(r.index).definition === 567);
    expect(regions.map((r) => move(r.index).target).sort()).toEqual([
      "hq",
      "new_remote",
      "r1",
      "rd",
    ]);
    const recommended = regions.filter(
      (r) => !c.bindings[r.index]!.directAction,
    );
    expect(recommended.map((r) => move(r.index).target).sort()).toEqual([
      "hq",
      "rd",
    ]);
    for (const row of recommended) {
      const option = c.options[row.index]!;
      expect(option).toMatchObject({
        role: "hand",
        provider: "hand",
        hand: { phase: "resolve_hq_overflow" },
        rootActivation: "included",
        immediate: { credits: 5, clicks: 1 },
      });
      const action = getLegalActions(opening, "corp").find(
        (a) => a.actionId === move(row.index).id,
      )!;
      const paid = play(opening, action);
      expect(paid.corp.credits).toBe(5);
      expect(paid.corp.hq).toHaveLength(5);
      expect(
        paid.corp.servers.find((s) => s.id === move(row.index).target)!.root,
      ).toContain(action.source);
      expect(paid.cardInstances[action.source!]!.rezzed).toBe(true);
      verifyReplay(opening, paid);
    }
    expect(rows!.some((r) => move(r.index).type === "gain_credit")).toBe(true);
    expect(rows!.some((r) => move(r.index).type === "draw_card")).toBe(false);
    expect(
      rows!.some(
        (r) =>
          move(r.index).definition === 450 && move(r.index).target === "r1",
      ),
    ).toBe(true);
    expect(move(c.selected)).toMatchObject({
      type: "play_operation",
      definition: 493,
    });
    verifyReplay(opening, step.state);
  },
);

it.each([
  { layer: 450, reverse: false },
  { layer: 450, reverse: true },
  { layer: 451, reverse: true },
])(
  "T compares both physical copies at the actual fort without reusing a plan %j",
  ({ layer, reverse }) => {
    const opening = developmentPosition({
      cash: 14,
      clicks: 2,
      cards: [424, 567, 529, layer],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    // The builder selects a definition's first instance. Move a real
    // second copy from R&D and keep the original snapshot and deck size.
    const extra = opening.corp.rd.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    expect(extra).toBeDefined();
    opening.corp.rd = opening.corp.rd.filter((id) => id !== extra);
    opening.corp.hq.unshift(extra);
    opening.cardInstances[extra] = {
      ...opening.cardInstances[extra]!,
      zone: { side: "corp", zone: "hq" },
    };
    const copies = opening.corp.hq.filter(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    );
    expect(new Set(copies).size).toBe(2);
    expect(validateGameState(opening).ok).toBe(true);
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        definition: layer,
        target: "r1",
      });
      const second = diagnose(
        first.state,
        "Maestro",
        corp,
        true,
        true,
        reverse,
      );
      const c = second.summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(c);
      const actions = copies.map(
        (id) =>
          getLegalActions(first.state, "corp").find(
            (a) =>
              a.type === "install_card" &&
              a.source === id &&
              a.payload?.serverId === "r1",
          )!,
      );
      const slots = actions.map((a) =>
        c.bindings.findIndex((b) => b.action === a.actionId),
      );
      expect(new Set(slots.map((i) => c.bindings[i]!.root)).size).toBe(2);
      const prices = slots.map((i) => rows!.find((r) => r.index === i)!);
      expect(prices[0]!.total).toBe(prices[1]!.total);
      for (const row of prices)
        expect(row).toMatchObject({
          protected: layer === 451,
          schedule: { advance: 5, points: 3, access: layer === 451 ? 0 : 1 },
        });
      for (const a of actions) {
        const placed = play(first.state, a);
        expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          a.source,
        );
        expect(placed.corp.hq).toContain(copies.find((id) => id !== a.source));
        verifyReplay(opening, placed);
      }
      if (layer === 450) {
        const reviews = first.summary.observation!.previews.filter(
          (p) => p.fortComparison,
        );
        expect(reviews).toHaveLength(1);
        const bound = reviews[0]!.followUps[0]!.source;
        const offered = slots[actions.findIndex((a) => a.source === bound)]!;
        expect(c.bindings[offered]!.root).toBe(c.bindings[c.reference]!.root);
        expect(c.competition?.reason).toBe("conditional_reference");
        expect(c.selected).toBe(c.reference);
      } else {
        expect(slots).toContain(c.selected);
      }
      verifyReplay(opening, second.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { remote: false, hqMulti: false, reason: "contested_reference" },
  { remote: true, hqMulti: true, reason: "contested_tie" },
])(
  "S prices only the agenda inside the fort built with this ICE %j",
  ({ remote, hqMulti, reason }) => {
    const opening = developmentPosition({
      cash: 14,
      clicks: 2,
      remote,
      hqMulti,
      cards: [424, 582, 567, 529, 450],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    const { summary } = diagnose(opening, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const obs = summary.observation!;
    const trials = obs.previews.filter((p) => p.fortComparison);
    expect(trials).toHaveLength(1);
    const path = trials[0]!;
    const b = c.bindings[path.option]!;
    const action = getLegalActions(opening, "corp").find(
      (a) => a.actionId === b.action,
    )!;
    expect(action.payload?.serverId).toBe(remote ? "r1" : "new_remote");
    const built = play(opening, action);
    const site = built.corp.servers.find((s) =>
      s.ice.includes(action.source!),
    )!;
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    expect(path.followUps).toEqual([{ source: agenda, server: site.id }]);
    expect(path).toMatchObject({ stop: reason, value: null, preferred: false });
    expect(path.fortComparison!.schedule).toMatchObject({
      kind: "second",
      advance: 5,
      jointRez: 2,
      access: 1,
    });
    expect(path.fortComparison!.install === path.fortComparison!.bestHold).toBe(
      hqMulti,
    );
    const legal = getLegalActions(built, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === site.id,
    )!;
    const placed = play(built, legal);
    expect(placed.corp.servers.find((s) => s.id === site.id)!.root).toContain(
      agenda,
    );
    verifyReplay(opening, placed);
  },
);

it.each([
  { cash: 14, extra: 582, layer: 450, offered: true },
  { cash: 12, extra: 405, layer: 450, offered: false },
  { cash: 13, extra: 405, layer: 450, offered: true },
  { cash: 14, extra: 405, layer: 450, offered: true },
  { cash: 14, extra: 432, layer: 450, offered: false },
  { cash: 7, extra: 582, layer: 450, offered: false },
  { cash: 14, extra: 582, layer: 451, offered: true },
])(
  "Q compares the bound project after its real defense step %j",
  ({ cash, extra, layer, offered }) => {
    const opening = developmentPosition({
      cash,
      clicks: 2,
      cards: [424, extra, 567, 529, layer],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    expect(validateGameState(opening).ok).toBe(true);
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        target: "r1",
        definition: layer,
      });
      const prep = first.summary.probe.search!.strategicChoice!;
      validateCompetitionPriceReceipt(prep);
      const preview = first.summary.observation!;
      const agenda = opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === 424,
      )!;
      const path = preview.previews.find(
        (p) =>
          p.option === prep.selected &&
          p.followUps[0]?.source === agenda &&
          p.followUps[0]?.server === "r1",
      )!;
      expect(preview.previews.filter((p) => p.fortComparison).length).toBe(
        Number(offered && layer === 450),
      );
      if (offered && layer === 450) {
        expect(path.path).toEqual(["install_card", "install_card"]);
        expect(path.incomeComparison).toBeUndefined();
        expect(path.fortComparison!.scope).toBe("same_copy");
        expect(path.value).toBeNull();
        expect(path.preferred).toBe(false);
        expect(typeof path.visit).toBe("number");
        expect(path.visit).toBeLessThanOrEqual(preview.searchLimit!);
      }
      const second = diagnose(first.state, "Maestro", corp, true, true);
      verifyReplay(opening, second.state);
      const { summary } = second;
      const c = summary.probe.search!.strategicChoice!;
      const { rows, reason } = validateCompetitionPriceReceipt(c);
      const installed = summary.legal.find(
        (a) =>
          a.type === "install_card" &&
          a.definition === 424 &&
          a.target === "r1",
      )!;
      const actions = c.bindings.filter((b) => b.action === installed.id);
      expect(actions).toHaveLength(1);
      expect(actions.filter((a) => !a.directAction)).toHaveLength(
        Number(offered),
      );
      expect(c.actionReviews?.some((a) => a.action === installed.id)).toBe(
        true,
      );
      const actual = summary.legal.find((a) => a.id === summary.choice)!;
      if (layer === 451) {
        expect(actual.id).toBe(installed.id);
        expect(rows!.find((r) => r.index === c.selected)).toMatchObject({
          protected: true,
          schedule: { access: 0 },
        });
        return;
      }
      expect(actual.type).toBe("draw_card");
      expect(c.selected).toBe(c.reference);
      if (!offered) {
        expect(
          rows?.some((row) => c.bindings[row.index]!.action === installed.id) ??
            false,
        ).toBe(false);
        return;
      }
      expect(actions[0]).toMatchObject({
        additionalScore: true,
        root: c.bindings[c.reference]!.root,
        site: "r1",
      });
      const slot = c.bindings.indexOf(actions[0]!);
      expect(reason).toBe("conditional_reference");
      expect(
        rows!.filter((r) => c.bindings[r.index]!.additionalScore),
      ).toHaveLength(extra === 405 ? 2 : 1);
      expect(rows!.some((r) => r.index === c.reference)).toBe(false);
      const project = rows!.find((r) => r.index === slot)!;
      expect(project).toMatchObject({
        protected: false,
        contested: { funded: true, next: false, theftWins: false },
        schedule: {
          kind: "second",
          advance: 5,
          jointRez: extra === 405 ? 7 : 2,
          access: 1,
        },
      });
      expect(project.schedule!.free).toBeGreaterThanOrEqual(5);
      const credit = rows!.find(
        (r) => r.economicOpportunity?.kind === "residual_credit",
      )!;
      expect(credit.economicOpportunity?.kind).toBe("residual_credit");
      expect(credit.total).toBeGreaterThan(project.total);
      // Only the difference within each comparison has the same baseline.
      expect(
        path.fortComparison!.install - path.fortComparison!.bestHold,
      ).toBeCloseTo(project.total - credit.total);
      expect(path.fortComparison!.schedule).toMatchObject({
        jointRez: project.schedule!.jointRez,
        access: project.schedule!.access,
        free: project.schedule!.free,
      });
      // Another agenda may compete now, but cannot inherit the first
      // project's staging receipt or retroactively improve its forecast.
      if (extra === 405) {
        const sibling = summary.legal.find(
          (a) => a.definition === 405 && a.target === "r1",
        )!;
        expect(sibling).toBeDefined();
        const other = c.bindings.findIndex((b) => b.action === sibling.id);
        const binding = c.bindings[other]!;
        expect(binding).toMatchObject({
          additionalScore: true,
          site: "r1",
          need: null,
        });
        expect(binding.root).toBe(binding.plan);
        expect(binding.root).not.toBe(actions[0]!.root);
        const alt = rows!.find((r) => r.index === other)!;
        expect(alt).toMatchObject({
          protected: false,
          schedule: {
            kind: "second",
            advance: 5,
            points: 2,
            jointRez: 7,
            access: 1,
          },
        });
        expect(alt.total).toBeGreaterThan(project.total);
        expect(credit.total).toBeGreaterThan(alt.total);
        expect(
          preview.previews.some(
            (p) =>
              p.fortComparison && p.followUps[0]?.source === sibling.source,
          ),
        ).toBe(false);
        const legal = getLegalActions(first.state, "corp").find(
          (a) => a.actionId === sibling.id,
        )!;
        const placed = play(first.state, legal);
        expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          sibling.source,
        );
        expect(placed.corp.hq).toContain(agenda);
        verifyReplay(opening, placed);
      }
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 12, extra: 582, offered: false },
  { cash: 13, extra: 582, offered: true },
  { cash: 17, extra: 405, offered: false },
  { cash: 18, extra: 405, offered: true },
  { cash: 19, extra: 405, offered: true },
  { cash: 18, extra: 431, offered: true },
  { cash: 20, extra: 432, offered: false },
])(
  "O prices a last marker only after funding the joint defense %j",
  ({ cash, extra, offered }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, extra, 493, 567, 442],
    });
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const covered = diagnose(opening, "Maestro", corp, true, true).state;
      const install = getLegalActions(covered, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "r1",
      )!;
      // Reproduce the unchosen second click without letting the controller
      // retain a commitment to a different second step.
      const state = play(covered, install);
      const marker = getLegalActions(state, "corp").find(
        (a) => a.type === "advance_card" && a.source === agenda,
      )!;
      const advanced = play(state, marker);
      expect(advanced.corp.credits).toBe(cash - 2);
      expect(advanced.cardInstances[agenda]!.advancementCounters).toBe(1);
      verifyReplay(opening, advanced);
      const step = diagnose(state, "Maestro", corp, true, true, cash === 19);
      const { summary } = step;
      verifyReplay(opening, step.state);
      const c = summary.probe.search!.strategicChoice!;
      const receipt = validateCompetitionPriceReceipt(c);
      const index = c.bindings.findIndex((b) => b.action === marker.actionId);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(c.bindings[index]!.additionalScore === true).toBe(offered);
      expect(receipt.rows!.some((r) => r.index === index)).toBe(offered);
      const credit = receipt.rows!.find(
        (r) => r.economicOpportunity?.kind === "residual_credit",
      )!;
      expect(credit.schedule).toMatchObject({ kind: "second", advance: 5 });
      const selected = summary.legal.find((a) => a.id === summary.choice)!;
      if (extra === 431 || extra === 432) {
        expect(selected).toMatchObject({
          type: "install_card",
          definition: 567,
          target: "hq",
        });
        const upgrade = receipt.rows!.find((r) => r.index === c.selected)!;
        expect(upgrade.optionalPlacement).toBe(true);
        expect(upgrade.total).toBeGreaterThanOrEqual(credit.total);
        expect(upgrade.attack.exposure).toBeLessThan(credit.attack.exposure);
      } else
        expect(selected.type).toBe(
          extra === 582 ? "play_operation" : "gain_credit",
        );
      if (extra === 432)
        expect(credit.attack).toMatchObject({ maximum: 7, terminal: true });
      if (!offered) return;
      expect(c.bindings[index]).toMatchObject({
        additionalScore: true,
        priority: "P4",
        site: "r1",
        fromFront: false,
      });
      const row = receipt.rows!.find((r) => r.index === index)!;
      const jointRez = extra === 582 ? 7 : 12;
      expect(row).toMatchObject({
        advanceProject: { onlyInstalled: true, counted: true },
        attack: {
          maximum: extra === 405 ? 5 : extra === 431 ? 6 : 3,
          terminal: false,
        },
        schedule: {
          advance: 4,
          free: cash - 2 - jointRez,
          jointRez,
          kind: "second",
          access: 1,
        },
      });
      expect(row.advanceProject!.schedule).toEqual(row.schedule);
      expect(row.total).toBe(credit.total);
      if (extra !== 582) {
        expect(credit.attack.exposure).toBeLessThan(
          receipt.rows!.find((r) => r.index === c.reference)!.attack.exposure,
        );
        const priorRanking = rankCorpPlans(
          receipt.rows!.filter((r) => !r.optionalPlacement),
          c.reference,
          undefined,
          undefined,
          undefined,
          true,
        );
        expect(priorRanking.economicTie).toEqual({
          selected: credit.index,
          reason: "safer_leader_keeps_liquidity_at_same_score_window",
        });
        if (extra === 431) {
          expect(receipt.economicTie?.reason).toBe(
            "safer_measured_leader_over_credit",
          );
        } else {
          expect(receipt.economicTie).toEqual(priorRanking.economicTie);
          expect(c.selected).toBe(credit.index);
          expect(summary.choice).toBe(c.bindings[credit.index]!.action);
        }
        const invalid = structuredClone(c);
        delete invalid.bindings[index]!.additionalScore;
        expect(() => validateCompetitionPriceReceipt(invalid)).toThrow(
          "corp_explanation:competition_prices",
        );
        return;
      }
      expect(receipt.reason).toBe("tie");
      expect(c.selected).toBe(c.reference);
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        profileId: "corp-maestro-v0.1-hard",
        ownDeckSnapshot: corp,
        actionNumber: state.stateVersion,
        decisionId: state.matchId + ":last-advance",
      });
      const card = input.playerView.servers
        .find((s) => s.id === "r1")!
        .root.find((a) => a.instanceId === agenda)!;
      const current = input.legalActions.find(
        (a) => a.actionId === marker.actionId,
      )!;
      const line = current.corpScoreDevelopmentQuote;
      if (!line?.complete) throw Error("missing development quote");
      expect(
        lastAdvanceFitsSecondTurn(input, current.actionId, "r1", card, 0),
      ).toBe(true);
      expect(
        lastAdvanceFitsSecondTurn(input, current.actionId, "r1", card, 1),
      ).toBe(false);
      for (const change of [
        { actionId: "other" },
        { stateVersion: state.stateVersion - 1 },
        { agendaCardId: "other" },
        { targetServerId: "r2" },
        { after: { ...line.after, advancement: 2 } },
      ]) {
        const replaced = {
          ...current,
          corpScoreDevelopmentQuote: { ...line, ...change },
        };
        expect(
          lastAdvanceFitsSecondTurn(
            { ...input, legalActions: [replaced] },
            current.actionId,
            "r1",
            card,
            0,
          ),
        ).toBe(false);
      }
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 13, extra: 582, count: 1 },
  { cash: 17, extra: 405, count: 0 },
  { cash: 18, extra: 405, count: 2 },
])(
  "O checks each last marker behind the proposed placement %j",
  ({ cash, extra, count }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, extra, 493, 567, 442],
    });
    releaseAiMatchRuntime(opening.matchId);
    try {
      const covered = diagnose(opening, "Maestro", corp, true, true).state;
      const second = diagnose(covered, "Maestro", corp, true, true);
      const c = second.summary.probe.search!.strategicChoice!;
      const rows = validateCompetitionPriceReceipt(c).rows!;
      const ends = second.summary.observation!.previews.filter(
        (p) =>
          p.path[0] === "install_card" &&
          p.path[1] === "advance_card" &&
          !c.bindings[p.option]?.directAction &&
          p.stop === "turn_complete",
      );
      expect(ends).toHaveLength(count);
      expect(new Set(ends.map((p) => p.followUps[0]!.source)).size).toBe(count);
      for (const p of ends) {
        const start = c.bindings[p.option]!;
        const install = getLegalActions(covered, "corp").find(
          (a) => a.actionId === start.action,
        )!;
        expect(install.source).toBe(p.followUps[0]!.source);
        expect(install.payload?.serverId).toBe("r1");
        const row = rows.find((r) => r.index === p.option)!;
        expect(row.endings!.map((e) => e.path[1])).toEqual(
          expect.arrayContaining([
            "advance_card",
            "gain_credit",
            "play_operation",
          ]),
        );
        expect(row.total).toBe(Math.max(...row.endings!.map((e) => e.total)));
      }
      verifyReplay(opening, second.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { first: 424, second: 405, layer: 451 },
  { first: 405, second: 424, layer: 451 },
  { first: 424, second: 405, layer: 449 },
])(
  "O attributes competing final markers to their own projects %j",
  ({ first, second, layer }) => {
    const opening = meisterEMidgame({
      installedRd: 442,
      cash: 18,
      cards: [first, second, 493, 567, 582],
    });
    RealEngineFixtureBuilder.forState(opening).withCorpIceOnServer("r2", layer);
    expect(validateGameState(opening).ok).toBe(true);
    let state = opening;
    for (const [definition, server] of [
      [first, "r1"],
      [second, "r2"],
    ] as const) {
      const place = getLegalActions(state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.payload?.serverId === server &&
          state.cardInstances[a.source!]!.definitionId === definition,
      )!;
      state = play(state, place);
    }
    const decision = diagnose(state, "Maestro");
    const { summary } = decision;
    const c = summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(c).rows!.filter(
      (r) => r.advanceProject,
    );
    expect(rows).toHaveLength(2);
    const guarded = layer === 451;
    const scored = guarded ? second : 424;
    for (const row of rows) {
      const binding = c.bindings[row.index]!;
      const move = summary.legal.find((a) => a.id === binding.action)!;
      expect(move.type).toBe("advance_card");
      expect(binding.site).toBe(move.definition === first ? "r1" : "r2");
      expect(!!binding.additionalScore).toBe(
        !guarded || move.definition === first,
      );
      expect(row.advanceProject).toMatchObject({
        counted: move.definition === scored,
        schedule: {
          points: move.definition === 424 ? 3 : 2,
          advance: 4,
          access: guarded && move.definition === second ? 0 : 1,
        },
      });
      expect(row.advanceProject!.onlyInstalled).toBeUndefined();
      expect(row.schedule!.points).toBe(scored === 424 ? 3 : 2);
    }
    const actual = summary.legal.find((a) => a.id === summary.choice)!;
    if (guarded)
      expect(actual).toMatchObject({
        type: "advance_card",
        definition: second,
      });
    else expect(actual.type).toBe("play_operation");
    verifyReplay(opening, decision.state);
  },
);

it.each([
  { cash: 13, bot: "Maestro", reverse: false },
  { cash: 14, bot: "Maestro", reverse: true },
  { cash: 15, bot: "Maestro", reverse: false },
  { cash: 13, bot: "Oldboy", reverse: false },
] as const)(
  "P completes the funded three-step score and the bound defensive rez %j",
  ({ cash, bot, reverse }) => {
    const opening = meisterEMidgame({ cash });
    const inHand = (definition: number) =>
      opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === definition,
      )!;
    const scanner = inHand(442);
    const agenda = inHand(424);
    releaseAiMatchRuntime(opening.matchId);
    try {
      // Control only the exposed placement and its first marker. Follow
      // the actual Corp controller after both Runner passes, including
      // the additional draw and the extra layer in front of R&D.
      let state = diagnose(opening, "Maestro", corp, true, true).state;
      expect(state.corp.servers.find((s) => s.id === "rd")!.ice).toContain(
        scanner,
      );
      for (const type of ["install_card", "advance_card"] as const) {
        state = play(
          state,
          getLegalActions(state, "corp").find(
            (a) =>
              a.type === type &&
              a.source === agenda &&
              (type !== "install_card" || a.payload?.serverId === "r1"),
          )!,
        );
      }
      state = diagnose(state, "Maestro", corp, true, true).state;
      state = passRunnerAndDraw(state);
      for (let k = 0; k < 4; k++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      state = passRunnerAndDraw(state);
      expect(state.corp.credits).toBe(cash - 5);
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      if (bot === "Oldboy") releaseAiMatchRuntime(state.matchId);
      for (let i = 0; i < 3; i++) {
        const step = diagnose(state, bot, corp, true, true, reverse);
        expect(step.summary.owner).toBe("corp.score_agenda");
        expect(
          step.summary.legal.find((a) => a.id === step.summary.choice),
        ).toMatchObject({
          type: "advance_card",
          source: agenda,
        });
        expect(step.state.corp.credits).toBe(state.corp.credits - 1);
        expect(step.state.cardInstances[scanner]!.rezzed).toBe(false);
        state = step.state;
      }
      const score = diagnose(state, bot, corp, true, true, reverse);
      expect(score.summary.owner).toBe("corp.score_agenda");
      expect(score.state.corp.scoreArea).toContain(agenda);
      expect(score.state.cardInstances[scanner]!.rezzed).toBe(false);
      const input = buildAiDecisionInput(score.state, "corp", {
        profileId:
          bot === "Maestro" ? "corp-maestro-v0.1-hard" : "corp-ai-v0.9-hard",
        difficulty: "hard",
        ownDeckSnapshot: corp,
        actionNumber: score.state.stateVersion,
        decisionId: `${state.matchId}:${score.state.stateVersion}:corp`,
      });
      expect(assertAiInputIsSideSafe(input)).toBe(true);
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.instanceId).toBe(score.summary.plan);
      expect(executor.moduleState).toMatchObject({
        choiceContinuation: {
          selectedActionId: score.summary.choice,
          selectedAtStateVersion: state.stateVersion,
          targetCardId: agenda,
          freeRezChoiceBinding: {
            targetCardId: scanner,
            selectedVariantId: "fixed",
            selectedOptionId: `rez_${scanner}_fixed`,
          },
        },
      });
      const choice = chooseAiAction(
        input,
        simulationEngineRuntimeOptions(score.state, "corp"),
      );
      expect(choice.actionId).toBe(
        input.legalActions.find((a) => a.type === "resolve_choice")!.actionId,
      );
      expect(choice.selectedChoices?.choiceId).toBe(
        score.state.pendingChoice!.choiceId,
      );
      expect(choice.selectedChoices?.selectedOptionIds).toEqual([
        `rez_${scanner}_fixed`,
      ]);
      expect(residentPlanPortfolioSnapshot(input)?.executorInstanceId).toBe(
        executor.instanceId,
      );
      const result = applyAction(score.state, {
        actionId: choice.actionId!,
        matchId: state.matchId,
        side: "corp",
        clientKnownStateVersion: score.state.stateVersion,
        selectedChoices: choice.selectedChoices!,
      });
      if (!result.ok) throw Error(result.error.message);
      expect(validateGameState(result.state).ok).toBe(true);
      expect(result.state.cardInstances[scanner]!.rezzed).toBe(true);
      expect(result.state.corp.credits).toBe(cash - 8);
      expect(result.state.corp.credits).toBe(score.state.corp.credits);
      verifyReplay(opening, result.state);

      // Control the response. The extra layer stays down. A Runner with
      // Corrosion can pump it but cannot break the activated code gate.
      state = result.state;
      for (const [side, type] of [
        ["corp", "end_turn"],
        ["runner", "start_run"],
        ["corp", "decline_rez"],
        ["runner", "continue_run"],
      ] as const)
        state = play(
          state,
          getLegalActions(state, side).find(
            (a) =>
              a.type === type &&
              (type !== "start_run" || a.payload?.serverId === "rd"),
          )!,
        );
      expect(state.run?.encounteredIceId).toBe(scanner);
      const runnerActions = getLegalActions(state, "runner");
      expect(runnerActions.some((a) => a.type === "break_subroutine")).toBe(
        false,
      );
      state = play(
        state,
        runnerActions.find((a) => a.type === "continue_run")!,
      );
      expect(state.run).toBeFalsy();
      expect(state.timingPoint).toBe("runner_action.main");
      expect(state.corp.credits).toBe(cash - 8);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 8, agenda: 405, other: false, hand: [], outer: 450, target: null },
  { cash: 8, agenda: 424, other: true, hand: [], outer: 450, target: 451 },
  {
    cash: 8,
    agenda: 424,
    other: false,
    hand: [405, 432],
    outer: 450,
    target: 457,
  },
  { cash: 8, agenda: 424, other: false, hand: [], outer: 475, target: 475 },
  { cash: 6, agenda: 424, other: false, hand: [], outer: 475, target: 475 },
  { cash: 6, agenda: 405, other: false, hand: [], outer: 450, target: null },
])(
  "P keeps a funded stop or its priority funding when the score cannot supply that ICE %j",
  ({ cash, agenda, other, hand, outer, target }) => {
    const state = meisterEMidgame({ cash, cards: [...hand, 493, 582] });
    const board = RealEngineFixtureBuilder.forState(state)
      .withCorpIceOnServer("rd", 442)
      .withCorpIceOnServer("rd", outer)
      .withCorpRemoteRoot("r1", agenda, 2);
    if (other)
      board.withCorpIceOnServer("r2", 451).withCorpRemoteRoot("r2", 405, 0);
    expect(validateGameState(state).ok).toBe(true);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
      profileId: "corp-maestro-v0.1-hard",
    });
    const source = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!
      .instanceId;
    if (target)
      expect(
        corpScoredAgendaFreeRezDefenseTarget(input, source)?.card.definitionId,
      ).toBe(target);
    const scanner = state.corp.servers
      .find((s) => s.id === "rd")!
      .ice.find((id) => state.cardInstances[id]!.definitionId === 442)!;
    const { summary } = diagnose(state, "Maestro");
    const advance = summary.legal.find(
      (a) => a.type === "advance_card" && a.source === source,
    )!;
    expect(summary.choice).not.toBe(advance.id);
    if (cash >= 7)
      expect(
        summary.dispositions.find((d) => d.actionId === advance.id),
      ).toMatchObject({
        ownerModuleId: "corp.score_agenda",
        evidenceCode: expect.stringMatching(
          /^corp_same_turn_score_consumes_funded_defense_reserve:5:0:7/,
        ),
      });
    else
      expect(summary.probe.search!.heads).toContainEqual(
        expect.objectContaining({
          actionId: summary.choice,
          priority: "P2",
          root: "corp.defend_servers",
          need: `terminal-central-rez-reserve:rd:${scanner}`,
        }),
      );
  },
);

it.each([
  { exposed: 424, other: 405, reverse: false, steal: false },
  { exposed: 405, other: 424, reverse: true, steal: false },
  { exposed: 424, other: 405, reverse: true, steal: true },
])(
  "M compares two real advances after a free protected second install %j",
  ({ exposed, other, reverse, steal }) => {
    const { opening, held, start } = firstFortWithSecondSite(
      18,
      451,
      exposed,
      other,
    );
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = start;
      const free = () => {
        const result = diagnose(state, "Maestro", corp, true, true, reverse);
        state = result.state;
        return result.summary;
      };
      free();
      expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
        held(other),
      );
      free();
      state = passRunnerAndDraw(state);
      const seek = free();
      expect(seek.probe.search!.strategicChoice!.block).toBeNull();
      expect(seek.legal.find((a) => a.id === seek.choice)?.type).toBe(
        "draw_card",
      );
      const result = free();
      const c = result.probe.search!.strategicChoice!;
      const receipt = validateCompetitionPriceReceipt(c);
      expect(receipt.reason).toBe("change");
      expect(
        c.bindings.filter((b) =>
          result.legal.some(
            (a) => a.id === b.action && a.type === "advance_card",
          ),
        ),
      ).toHaveLength(2);
      expect(c.bindings[c.reference]).toMatchObject({
        site: "r1",
        priority: "P3",
      });
      expect(c.bindings[c.selected]).toMatchObject({
        site: "r2",
        priority: "P4",
        reopenedForAdvance: true,
        action: result.choice,
        root: result.plan,
        plan: result.plan,
      });
      expect(result.owner).toBe("corp.score_agenda");
      const advances = receipt.rows!.filter((row) => row.advanceProject);
      expect(advances).toHaveLength(2);
      for (const row of advances) {
        const chosen = row.index === c.selected;
        const agenda = chosen ? other : exposed;
        const id = c.bindings[row.index]!.action;
        expect(result.legal.find((a) => a.id === id)).toMatchObject({
          type: "advance_card",
          source: held(agenda),
        });
        expect(row.advanceProject).toMatchObject({
          counted: true,
          schedule: {
            kind: "next",
            advance: 3,
            access: chosen ? 0 : 1,
            points: agenda === 424 ? 3 : 2,
            free: 4,
            jointRez: 11,
          },
        });
        expect(c.options[row.index]!.outlook!.steps.map((s) => s.type)).toEqual(
          ["advance_card", "advance_card"],
        );
      }
      expect(advances.find((row) => row.index === c.selected)!.attack).toEqual(
        advances.find((row) => row.index === c.reference)!.attack,
      );
      expect(state.cardInstances[held(other)]!.advancementCounters).toBe(1);
      free();
      expect(state.cardInstances[held(other)]!.advancementCounters).toBe(2);
      expect(state.cardInstances[held(exposed)]!.advancementCounters).toBe(0);
      free();
      if (steal) {
        state = stealFirstRemote(state);
        expect(state.runner.scoreArea).toContain(held(exposed));
      }
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; i++) {
        const current = free();
        expect(current.probe.search!.strategicChoice!.block).toBe("priority");
        expect(
          current.legal.find((a) => a.id === current.choice),
        ).toMatchObject({
          type: i < 3 ? "advance_card" : "score_agenda",
          source: held(other),
        });
      }
      expect(state.corp.scoreArea).toContain(held(other));
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 17, ice: 451, compare: true },
  { cash: 16, ice: 451, compare: false },
  { cash: 18, ice: 449, compare: false },
])(
  "M requires the full reserve and real cover to replace exposure pressure %j",
  ({ cash, ice, compare }) => {
    const { opening, held, start } = firstFortWithSecondSite(cash, ice);
    // Force the placement here, including when L would have refused it.
    let state = play(
      start,
      getLegalActions(start, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === held(405) &&
          a.payload?.serverId === "r2",
      )!,
    );
    releaseAiMatchRuntime(opening.matchId);
    try {
      state = passRunnerAndDraw(
        diagnose(state, "Maestro", corp, true, true).state,
      );
      const first = diagnose(state, "Maestro", corp, true, true);
      const second = diagnose(first.state, "Maestro", corp, true, true);
      expect(
        second.summary.legal.filter((a) => a.type === "advance_card"),
      ).toHaveLength(2);
      const c = second.summary.probe.search!.strategicChoice!;
      if (compare) {
        expect(validateCompetitionPriceReceipt(c).reason).toBe("change");
        expect(
          c.competition!.rows!.find((r) => r.index === c.selected)!
            .advanceProject!.schedule,
        ).toMatchObject({ free: 3, advance: 3, kind: "next", access: 0 });
      } else {
        expect(c.block).toBeNull();
        validateCompetitionPriceReceipt(c);
        expect(c.bindings.some((b) => b.reopenedForAdvance)).toBe(false);
      }
      expect(c.bindings[c.selected]!.site).toBe(compare ? "r2" : "r1");
      verifyReplay(opening, second.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 18, ice: 451, place: true },
  { cash: 13, ice: 451, place: false },
  { cash: 18, ice: 449, place: false },
])(
  "L requires a funded independent second fort after the first agenda is exposed %j",
  ({ cash, ice, place }) => {
    const { opening, held, start } = firstFortWithSecondSite(cash, ice);
    let state = start;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(state, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      const extra = validateCompetitionPriceReceipt(c).rows!.find(
        (r) => r.additionalProject,
      )!;
      expect(c.bindings[extra.index]!.site).toBe("r2");
      expect(extra.protected).toBe(place);
      const timeline = extra.additionalProject!.schedule;
      expect(timeline.points).toBe(2);
      expect(timeline.advance).toBe(5);
      expect(timeline.jointRez).toBe(ice === 451 ? 11 : 7);
      expect(timeline.access).toBe(ice === 451 ? 0 : 1);
      expect(timeline.free).toBe(cash - 1 - timeline.jointRez);
      expect(timeline.kind).toBe(cash === 13 ? "none" : "second");
      expect(extra.index === c.selected).toBe(place);
      state = first.state;
      if (!place) {
        expect(state.corp.hq).toContain(held(405));
        if (cash === 13) {
          expect(c.competition!.reason).toBe("unfunded");
          expect(timeline.shortfall).toBe(3);
        }
      } else {
        expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
          held(405),
        );
        expect(extra.additionalProject!.counted).toBe(true);
        // The Runner steals the first agenda. Maestro must be able to
        // carry the second one to a real score after two access windows.
        state = diagnose(state, "Maestro", corp, true, true).state;
        state = stealFirstRemote(state);
        expect(state.runner.scoreArea).toContain(held(424));
        for (let turn = 0; turn < 2; turn++) {
          state = passRunnerAndDraw(state);
          for (
            let i = 0;
            i < 6 &&
            state.timingPoint === "corp_action.main" &&
            !state.corp.scoreArea.includes(held(405));
            i++
          )
            state = diagnose(state, "Maestro", corp, true, true).state;
        }
        expect(state.corp.scoreArea).toContain(held(405));
      }
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("H never borrows a different agenda's reserve or a defense disproved by Corrosion", () => {
  const cards = [424, 405, 493, 582, 567];
  const tight = diagnose(finalChoice(cards, 6), "Maestro");
  const c = tight.summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const installs = rows!.filter((r) => r.schedule);
  expect(installs).toHaveLength(2);
  for (const row of installs)
    expect(row).toMatchObject({
      protected: false,
      contested: { funded: false },
      schedule: { kind: "none", free: 0 },
    });
  expect(
    tight.summary.legal.find((a) => a.id === tight.summary.choice),
  ).toMatchObject({ type: "play_operation", definition: 493 });
  const exposed = diagnose(finalChoice(cards, 13, true), "Maestro");
  const r = exposed.summary.probe.search!.strategicChoice!;
  expect(
    exposed.summary.legal.filter(
      (a) =>
        a.target === "r1" && (a.definition === 405 || a.definition === 424),
    ),
  ).toHaveLength(2);
  const open = validateCompetitionPriceReceipt(r).rows!.filter(
    (row) => row.schedule,
  );
  expect(open).toHaveLength(2);
  for (const row of open) {
    expect(r.bindings[row.index]).toMatchObject({
      additionalScore: true,
      site: "r1",
    });
    expect(row.index).not.toBe(r.selected);
    expect(row).toMatchObject({
      protected: false,
      schedule: { kind: "second", access: 1, afterSaving: { access: 1 } },
    });
  }
  const legacy = diagnose(finalChoice(cards), "Maestro", corp, false);
  expect(
    legacy.summary.probe.search!.strategicChoice!.competition,
  ).toMatchObject({ reason: "different_projects", rows: null });
});

it("F prices the exposed route without requiring a switch, even with two agendas", () => {
  for (const cards of [
    [424, 493, 582, 567],
    [424, 405, 493, 582, 567],
  ]) {
    const state = developmentPosition({ multiAccess: false, cards });
    for (const reverse of [false, true]) {
      const { summary } = diagnose(
        state,
        "Maestro",
        corp,
        true,
        false,
        reverse,
      );
      const receipt = summary.probe.search!.strategicChoice!;
      expect(receipt.block).toBeNull();
      const { rows } = validateCompetitionPriceReceipt(receipt);
      const sites = receipt.bindings.filter((b) => b.additionalScore);
      expect(sites).toHaveLength(cards.includes(405) ? 2 : 1);
      expect(sites.map((s) => s.action)).not.toContain(summary.choice);
      for (const card of cards.filter((c) => c === 424 || c === 405)) {
        const action = summary.legal.find(
          (a) => a.definition === card && a.target === "r1",
        )!;
        const slot = receipt.bindings.findIndex((b) => b.action === action.id);
        expect(receipt.bindings[slot]?.additionalScore).toBe(true);
        expect(
          receipt.options[slot]!.outlook!.steps.map((s) => s.type),
        ).toEqual(["install_card", "advance_card", "advance_card"]);
        expect(rows!.find((r) => r.index === slot)).toMatchObject({
          protected: false,
          contested: { funded: true, next: true },
          schedule: { points: card === 424 ? 3 : 2, advance: 3 },
          attack: { maximum: cards.includes(405) ? 5 : 3, terminal: false },
        });
      }
    }
  }
});

it.each([
  { cash: 12, multiple: false },
  { cash: 13, multiple: false },
  { cash: 16, multiple: true },
  { cash: 17, multiple: true },
  { cash: 18, multiple: true },
])(
  "N prices the actual last-click window after independent income, per agenda %j",
  ({ cash, multiple }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, multiple ? 405 : 582, 493, 567, 442],
    });
    releaseAiMatchRuntime(opening.matchId);
    try {
      const covered = diagnose(opening, "Maestro", corp, true, true).state;
      const second = diagnose(covered, "Maestro", corp, true, true);
      const c = second.summary.probe.search!.strategicChoice!;
      const candidates = second.summary.observation!.previews.filter(
        (p) =>
          p.path.length === 2 &&
          ["gain_credit", "play_operation"].includes(p.path[0]!) &&
          p.path[1] === "install_card" &&
          p.followUps[0]!.server === "r1" &&
          second.summary.observation!.hqAgendas.some(
            (agenda) => agenda.source === p.followUps[0]!.source,
          ),
      );
      const reserve = multiple ? 12 : 7;
      const expected = multiple ? 2 : 1;
      expect(candidates).toHaveLength(2 * expected);
      validateCompetitionPriceReceipt(c);
      const last = diagnose(second.state, "Maestro", corp, true, true);
      const next = last.summary.probe.search!.strategicChoice!;
      const prices = validateCompetitionPriceReceipt(next).rows!;
      for (const prefix of ["gain_credit", "play_operation"]) {
        const after = candidates.filter((p) => p.path[0] === prefix);
        expect(new Set(after.map((p) => p.followUps[0]!.source)).size).toBe(
          expected,
        );
        for (const path of after) {
          const id = path.followUps[0]!.source;
          const head = c.bindings[path.option]!;
          const action = getLegalActions(covered, "corp").find(
            (a) => a.actionId === head.action,
          )!;
          expect(action.type).toBe(prefix);
          expect(head.need).toBeNull();
          const available = play(covered, action);
          const amount = available.corp.credits - reserve;
          if (amount < 5) {
            expect(path.visit).toBe("excluded");
            expect(path.incomeComparison).toBeUndefined();
            expect(path.stop).toBe("corp_last_click_score_install_deferred");
            continue;
          }
          expect(typeof path.visit).toBe("number");
          const comparison = path.incomeComparison!;
          expect(comparison).toMatchObject({
            scope: "same_copy",
            schedule: {
              kind: "second",
              advance: 5,
              access: 1,
              jointRez: reserve,
              free: amount,
              points: opening.cardInstances[id]!.definitionId === 424 ? 3 : 2,
              shortfall: 0,
              afterSaving: { access: 1 },
            },
          });
          expect(comparison.install).toBeLessThan(comparison.bestHold);
          expect(path.stop).toBe("contested_reference");
          // The rejected path has a measured price but cannot inflate the
          // earlier income command. The held branch still owns its value.
          expect(
            c
              .competition!.rows!.find((p) => p.index === path.option)!
              .endings!.some((e) => e.path[1] === "install_card"),
          ).toBe(false);
          const install = getLegalActions(available, "corp").find(
            (a) =>
              a.type === "install_card" &&
              a.source === id &&
              a.payload?.serverId === "r1",
          )!;
          const installed = play(available, install);
          expect(
            installed.corp.servers.find((s) => s.id === "r1")!.root,
          ).toContain(id);
          expect(installed.corp.clicks).toBe(0);
          verifyReplay(opening, installed);
          if (path.option === c.selected) {
            expect(hashState(available)).toBe(hashState(second.state));
            const live = prices.find(
              (p) => next.bindings[p.index]!.action === install.actionId,
            )!;
            expect(comparison.schedule).toEqual(live.schedule);
            if (!multiple) {
              expect(comparison.install).toBe(live.total);
              expect(comparison.bestHold).toBe(
                prices.find((p) => p.index === next.selected)!.total,
              );
            }
          }
        }
      }
      verifyReplay(opening, last.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("N keeps the risk veto when an exposed second-turn project beats its hold price", () => {
  const state = meisterEMidgame({
    cash: 13,
    cards: [424],
    clicks: 2,
    installedRd: 442,
  });
  const result = diagnose(state, "Maestro");
  const price = result.summary.observation!.previews.find(
    (p) => p.incomeComparison,
  )!;
  const trial = price.incomeComparison!;
  expect(trial.install).toBeGreaterThan(trial.bestHold);
  expect(trial.risk).toBe("no_score_next");
  expect(trial.schedule).toMatchObject({ kind: "second", access: 1 });
  expect(price.stop).toBe("contested_increased_risk");
  expect(price.preferred).toBe(false);
});

it.each([
  [424, 405],
  [405, 424],
])(
  "N prices each independently admitted sibling after income in the same fort, starting with %i",
  (a, b) => {
    const opening = meisterEMidgame({
      cash: 15,
      clicks: 2,
      installedRd: 442,
      remote: false,
      cards: [a, b, 493],
    });
    RealEngineFixtureBuilder.forState(opening).withCorpIceOnServer("r1", 451);
    expect(validateGameState(opening).ok).toBe(true);
    const projects = opening.corp.hq.filter((x) =>
      [424, 405].includes(opening.cardInstances[x]!.definitionId),
    );
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true, a === 405);
      const c = first.summary.probe.search!.strategicChoice!;
      const prices = validateCompetitionPriceReceipt(c).rows!;
      const receipts = first.summary.observation!.previews.filter(
        (p) =>
          p.stop === "turn_complete" &&
          p.path[1] === "install_card" &&
          ["gain_credit", "play_operation"].includes(p.path[0]!),
      );
      expect(receipts).toHaveLength(4);
      for (const type of ["gain_credit", "play_operation"]) {
        const paths = receipts.filter((p) => p.path[0] === type);
        expect(new Set(paths.map((p) => p.followUps[0]!.source))).toEqual(
          new Set(projects),
        );
        const slot = paths[0]!.option;
        const row = prices.find((r) => r.index === slot)!;
        const installs = row.endings!.filter(
          (e) => e.path[1] === "install_card",
        );
        expect(installs).toHaveLength(2);
        expect(row.endings!.some((e) => e.path[1] === "gain_credit")).toBe(
          true,
        );
        expect(row.total).toBe(Math.max(...installs.map((e) => e.total)));
        for (const path of paths) {
          const paid = play(
            opening,
            getLegalActions(opening, "corp").find(
              (m) => m.actionId === c.bindings[path.option]!.action,
            )!,
          );
          const offer = path.followUps[0]!;
          const placed = play(
            paid,
            getLegalActions(paid, "corp").find(
              (m) =>
                m.type === "install_card" &&
                m.source === offer.source &&
                m.payload?.serverId === offer.server,
            )!,
          );
          expect(placed.corp.credits).toBe(path.position!.after.cash);
          expect(
            placed.corp.servers.find((s) => s.id === "r1")!.root,
          ).toContain(offer.source);
          verifyReplay(opening, placed);
        }
      }
      const last = diagnose(
        first.state,
        "Maestro",
        corp,
        true,
        true,
        a === 405,
      );
      expect(
        first.summary.legal.find((m) => m.id === first.summary.choice),
      ).toMatchObject({ type: "play_operation", definition: 493 });
      expect(
        last.summary.legal.find((m) => m.id === last.summary.choice),
      ).toMatchObject({ type: "install_card", definition: 424, target: "r1" });
      verifyReplay(opening, last.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

// Replay all three decisions on the same board. The starting fixture
// captures the relevant threat and budgets of decision 24. It does not
// supply a saved historical search or a forced choice to the controller.
it.each([
  { cash: 13, multiple: false },
  { cash: 16, multiple: true },
  { cash: 17, multiple: true },
  { cash: 18, multiple: true },
])(
  "K prices a longer install after the urgent R&D cover with its own joint reserve %j",
  ({ cash, multiple }) => {
    const opening = meisterEMidgame({
      cash,
      cards: [424, multiple ? 405 : 582, 493, 567, 442],
    });
    const sequence = (reverse: boolean) => {
      releaseAiMatchRuntime(opening.matchId);
      try {
        let state = opening;
        const records = [];
        for (let i = 0; i < 3; i++) {
          const { summary, state: next } = diagnose(
            state,
            "Maestro",
            corp,
            true,
            true,
            reverse,
          );
          const c = summary.probe.search!.strategicChoice!;
          const choice = summary.legal.find((a) => a.id === summary.choice)!;
          records.push({
            choice: summary.choice,
            receipt: c.competition,
            hash: hashState(next),
          });
          if (i === 0) {
            expect(choice).toMatchObject({
              type: "install_card",
              definition: 442,
              target: "rd",
            });
            expect(c).toMatchObject({
              block: "priority",
              protectedFortReview: true,
            });
          } else {
            const { rows } = validateCompetitionPriceReceipt(c);
            const projects = rows!.filter(
              (r) => c.bindings[r.index]!.additionalScore,
            );
            // The second agenda left in HQ requires another five credits
            // of joint defense. Without it only the R&D reserve is needed.
            const reserve = multiple ? 12 : 7;
            const funded = state.corp.credits >= reserve + 5;
            expect(projects).toHaveLength(funded ? (multiple ? 2 : 1) : 0);
            if (multiple && i === 1) {
              expect(choice).toMatchObject({
                type: "install_card",
                definition: 567,
                target: "hq",
              });
              const selected = rows!.find((r) => r.index === c.selected)!;
              const credit = rows!.find(
                (r) => r.economicOpportunity?.kind === "residual_credit",
              )!;
              expect(selected.optionalPlacement).toBe(true);
              expect(selected.total).toBeGreaterThanOrEqual(credit.total);
              expect(selected.attack.maximum).toBeLessThanOrEqual(
                credit.attack.maximum,
              );
            } else if (!multiple) expect(choice.type).toBe("gain_credit");
            for (const project of projects) {
              const order = c.bindings[project.index]!;
              const install = summary.legal.find((a) => a.id === order.action)!;
              expect(install).toMatchObject({
                type: "install_card",
                target: "r1",
              });
              expect(project.index).not.toBe(c.selected);
              expect(project).toMatchObject({
                protected: false,
                attack: { terminal: false, maximum: multiple ? 5 : 3 },
                schedule: {
                  kind: "second",
                  points: install.definition === 424 ? 3 : 2,
                  advance: 5,
                  jointRez: reserve,
                  access: 1,
                  afterSaving: { access: 1 },
                  shortfall: 0,
                },
              });
              if (project.contested)
                expect(project.contested).toMatchObject({
                  funded: true,
                  next: false,
                });
              // The suggested line must also work as actual legal actions.
              let alternative = play(
                state,
                getLegalActions(state, "corp").find(
                  (a) => a.actionId === order.action,
                )!,
              );
              if (i === 1) {
                const endpoint = c.options[project.index]!.outlook!;
                const follow = endpoint.steps[1]!;
                expect(["gain_credit", "play_operation"]).toContain(
                  follow.type,
                );
                alternative = play(
                  alternative,
                  getLegalActions(alternative, "corp").find(
                    (a) =>
                      a.type === follow.type &&
                      (a.type !== "play_operation" ||
                        alternative.cardInstances[a.source]!.definitionId ===
                          493),
                  )!,
                );
                expect(alternative.corp.credits).toBe(follow.cashAfter);
              }
              expect(alternative.corp.clicks).toBe(0);
              expect(
                alternative.corp.servers.find((s) => s.id === "r1")!.root,
              ).toContain(install.source);
              expect(alternative.corp.credits - reserve).toBe(
                project.schedule!.free,
              );
              verifyReplay(opening, alternative);
            }
          }
          if (i === 1 && multiple) {
            // Check the real last click after the newly preferred HQ
            // install and the previous funding branch independently.
            const actual = diagnose(next, "Maestro", corp, true, true, reverse);
            verifyReplay(opening, actual.state);
            records.push({
              choice: actual.summary.choice,
              hash: hashState(actual.state),
              receipt:
                actual.summary.probe.search!.strategicChoice!.competition,
            });
            releaseAiMatchRuntime(opening.matchId);
            state = play(
              state,
              getLegalActions(state, "corp").find(
                (a) => a.type === "gain_credit",
              )!,
            );
          } else state = next;
        }
        verifyReplay(opening, state);
        return records;
      } finally {
        releaseAiMatchRuntime(opening.matchId);
      }
    };
    expect(sequence(false)).toEqual(sequence(true));
  },
);

it.each([
  { clicks: 2, card: 424 },
  { clicks: 3, card: 431 },
])(
  "K prices only a second-turn timeline when the native next-turn deadline is missed %j",
  ({ clicks, card }) => {
    const state = developmentPosition({
      clicks,
      cards: [card, 493, 582, 567],
      multiAccess: false,
    });
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const slot = c.bindings.findIndex((b) => b.additionalScore);
    const project = validateCompetitionPriceReceipt(c).rows!.find(
      (r) => r.index === slot,
    )!;
    expect(project).toMatchObject({
      protected: false,
      contested: { funded: true, next: false, theftWins: false },
      schedule: { kind: "second", access: 1, afterSaving: { access: 1 } },
    });
    expect(project.schedule!.advance).toBeGreaterThan(3);
    expect(c.selected).not.toBe(slot);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
      actionNumber: state.stateVersion,
      decisionId: state.matchId + ":later",
    });
    const action = input.legalActions.find(
      (a) => a.actionId === c.bindings[slot]!.action,
    )!;
    expect(
      compareCorpAgendaInstallWindow(input, action, 0, "score"),
    ).toMatchObject({
      knowledge: "unknown",
      reason: "native_score_continuation_not_bounded",
    });
    expect(developmentAfterInstall(input, action)).toBeUndefined();
    expect(secondTurnInstallReserve(input, action)).toBe(card === 424 ? 5 : 6);
    const quote = action.corpScoreDevelopmentQuote!;
    if (!quote.complete) throw Error("missing install segment");
    for (const changed of [
      { stateVersion: state.stateVersion - 1 },
      { agendaCardId: "other" },
      { actionId: "other" },
      { targetServerId: "hq" },
      { serverId: "r2" },
      { outcome: { kind: "revalidate", reason: "observation" } as const },
    ]) {
      expect(
        secondTurnInstallReserve(input, {
          ...action,
          corpScoreDevelopmentQuote: { ...quote, ...changed },
        }),
      ).toBeUndefined();
    }
    expect(
      secondTurnInstallReserve(input, {
        ...action,
        payload: {
          ...action.payload,
          agendaInstallScoreHorizonQuoteExpiresAtStateVersion:
            state.stateVersion - 1,
        },
      }),
    ).toBeUndefined();
  },
);

it.each([
  { cash: 4 },
  { breaker: true },
  { cards: [424, 432, 493, 567] },
  { cards: [424, 432, 493, 567], clicks: 1 },
  { cards: [424, 432, 493, 567], clicks: 2 },
])("F keeps the bounds on funding and terminal access %j", (params) => {
  const state = developmentPosition({ ...params, multiAccess: false });
  const { summary } = diagnose(state, "Maestro");
  const receipt = summary.probe.search!.strategicChoice!;
  expect(
    summary.legal.some(
      (a) =>
        a.target === "r1" &&
        a.mode === "root" &&
        a.definition === (params.cards?.[0] ?? 424),
    ),
  ).toBe(true);
  expect(receipt.bindings.some((b) => b.additionalScore)).toBe(false);
});

it("F accepts a funded four-advance line with just two clicks, with a binding to the current quote", () => {
  const state = developmentPosition({
    multiAccess: false,
    cards: [432, 493, 582, 567],
    clicks: 2,
  });
  const { summary } = diagnose(state, "Maestro");
  const receipt = summary.probe.search!.strategicChoice!;
  const slot = receipt.bindings.findIndex((b) => b.additionalScore);
  expect(receipt.options[slot]!.outlook!.steps.map((s) => s.type)).toEqual([
    "install_card",
    "advance_card",
  ]);
  expect(
    validateCompetitionPriceReceipt(receipt).rows!.find(
      (r) => r.index === slot,
    ),
  ).toMatchObject({
    protected: false,
    contested: { next: true, funded: true },
  });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":timing",
  });
  const action = input.legalActions.find(
    (a) => a.actionId === receipt.bindings[slot]!.action,
  )!;
  expect(
    compareCorpAgendaInstallWindow(input, action, 0, "score"),
  ).toMatchObject({
    knowledge: "unknown",
    reason: "native_score_continuation_not_bounded",
  });
  expect(developmentAfterInstall(input, action)).toMatchObject({
    serverId: "r1",
    advancesDue: 1,
  });
  const quote = action.corpScoreDevelopmentQuote!;
  for (const changed of [
    { stateVersion: state.stateVersion - 1 },
    { agendaCardId: "other" },
    { actionId: "other" },
    { targetServerId: "hq" },
    { serverId: "r2" },
  ]) {
    expect(
      developmentAfterInstall(input, {
        ...action,
        corpScoreDevelopmentQuote: { ...quote, ...changed },
      }),
    ).toBeUndefined();
  }
  expect(
    developmentAfterInstall(input, {
      ...action,
      payload: {
        ...action.payload,
        agendaInstallScoreHorizonQuoteExpiresAtStateVersion:
          state.stateVersion - 1,
      },
    }),
  ).toBeUndefined();
});

it.each([
  { cash: 5, breaker: false, allowed: true, extra: false },
  { cash: 4, breaker: false, allowed: false, extra: false },
  { cash: 13, breaker: true, allowed: false, extra: false },
  { cash: 13, breaker: false, allowed: false, extra: true },
])(
  "F rechecks the last advance in its own Runner window %j",
  ({ cash, breaker, allowed, extra }) => {
    const opening = developmentPosition({
      multiAccess: false,
      cash,
      breaker,
      multiple: extra,
    });
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    // The installment and first counter deliberately bypass the planner here.
    // This fresh decision cannot inherit a quote or a previous reservation.
    const installed = play(
      opening,
      getLegalActions(opening, "corp").find(
        (a) =>
          a.source === agenda &&
          a.type === "install_card" &&
          a.payload?.serverId === "r1",
      )!,
    );
    const position = play(
      installed,
      getLegalActions(installed, "corp").find(
        (a) => a.source === agenda && a.type === "advance_card",
      )!,
    );
    const { summary, state } = diagnose(position, "Maestro");
    const advance = summary.legal.find(
      (a) => a.type === "advance_card" && a.source === agenda,
    )!;
    if (allowed) {
      expect(summary.choice).toBe(advance.id);
      expect(summary.owner).toBe("corp.score_agenda");
      expect(state.corp.credits).toBe(3);
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      expect(diagnose(position, "Oldboy").summary.choice).not.toBe(advance.id);
    } else {
      expect(summary.choice).not.toBe(advance.id);
      expect(
        summary.probe.independentActions!.reviews.find(
          (d) => d.actionId === advance.id,
        ),
      ).toMatchObject({
        owner: "corp.score_agenda",
        reason: "corp_score_protection_required:r1",
      });
    }
    verifyReplay(opening, state);
  },
);

it("F reserves clicks only for the selected install and its immediate, requoted follow-up", () => {
  const opening = developmentPosition({
    cards: [424, 493, 502],
    hqMulti: true,
  });
  releaseAiMatchRuntime(opening.matchId);
  try {
    const { state } = diagnose(opening, "Maestro", corp, true, true);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
      actionNumber: state.stateVersion,
      decisionId: state.matchId + ":continuation",
    });
    const previous = residentPlanPortfolioSnapshot(input)!;
    const lease = previous.turnPlanExecutionLease!;
    const advance = input.legalActions.find((a) => a.type === "advance_card")!;
    expect(selectedInstallDevelopment(input, previous)).toEqual({
      actionId: advance.actionId,
      developmentClicks: 2,
    });
    expect(selectedInstallDevelopment(input, undefined)).toBeUndefined();
    expect(
      selectedInstallDevelopment(input, {
        ...previous,
        turnPlanExecutionLease: {
          ...lease,
          currentBinding: { ...lease.currentBinding, actionId: "different" },
        },
      }),
    ).toBeUndefined();
    expect(
      selectedInstallDevelopment(
        {
          ...input,
          playerView: {
            ...input.playerView,
            stateVersion: state.stateVersion + 1,
          },
        },
        previous,
      ),
    ).toBeUndefined();
    expect(
      selectedInstallDevelopment(
        {
          ...input,
          legalActions: input.legalActions.filter(
            (a) => a.actionId !== advance.actionId,
          ),
        },
        previous,
      ),
    ).toBeUndefined();
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

it("F leaves the real immediate counterplay visible even after rezzing the Data Wall", () => {
  const opening = developmentPosition({
    cards: [424, 493, 502],
    hqMulti: true,
  });
  releaseAiMatchRuntime(opening.matchId);
  try {
    let next = opening;
    for (let i = 0; i < 3; i++)
      next = diagnose(next, "Maestro", corp, true, true).state;
    const agenda = next.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    expect(next.cardInstances[agenda]!.definitionId).toBe(424);
    expect(next.cardInstances[agenda]!.advancementCounters).toBe(2);
    // Controlled opponent reply, including the paid rez. No assumption
    // about a real Runner's choice enters the preceding Corp decision.
    for (const [side, type] of [
      ["corp", "end_turn"],
      ["runner", "start_run"],
      ["corp", "rez_ice"],
      ["runner", "break_subroutine"],
      ["runner", "continue_run"],
      ["runner", "continue_run"],
      ["runner", "access_card"],
      ["runner", "steal_agenda"],
    ] as const) {
      const action = getLegalActions(next, side).find(
        (a) =>
          a.type === type &&
          (type !== "start_run" || a.payload?.serverId === "r1"),
      )!;
      next = play(next, action);
    }
    expect(next.runner.scoreArea).toContain(agenda);
    expect(next.runner.credits).toBe(opening.runner.credits);
    expect(next.runner.clicks).toBe(3);
    expect(next.corp.credits).toBe(10);
    verifyReplay(opening, next);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

it("F leaves the ordinary score owner and the non-independent comparison unchanged", () => {
  const state = developmentPosition();
  for (const bot of ["Oldboy", "Maestro"] as const) {
    const { summary } = diagnose(state, bot, corp, false);
    const install = summary.legal.find(
      (a) => a.definition === 424 && a.target === "r1",
    )!;
    expect(summary.choice).not.toBe(install.id);
    expect(
      summary.dispositions.find((d) => d.actionId === install.id),
    ).toMatchObject({
      ownerModuleId: "corp.score_agenda",
      evidenceCode: "corp_score_protection_required:r1",
    });
  }
});

function meisterDStartingPosition(
  kind: "early_fort" | "last_click",
  agenda = 424,
  snapshot = corp,
) {
  let state = createGameAfterSetup({
    matchId: `meister-D-${kind}-${agenda}`,
    seed: `meister-D-${kind}`,
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  state.traceRulesProfile = "modern_open";
  state = play(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(kind === "early_fort" ? 5 : 3)
    .withCorpCardInHq(agenda);
  if (kind === "early_fort") {
    for (const id of [457, 477, 493, 502, 582]) board.withCorpCardInHq(id);
    board.withRunnerCredits(5);
  } else {
    for (const id of [502, 449, 582]) board.withCorpCardInHq(id);
    board
      .withCorpIceOnServer("hq", 457)
      .withRezzedCorpIceOnServer("rd", 477)
      .withRunnerCredits(12)
      .withRunnerGripSize(2);
  }
  state.corp.clicks = 3;
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it.each(["early_fort", "last_click"] as const)(
  "D compares native free opening and actual continuations for %s",
  (kind) => {
    const initial = meisterDStartingPosition(kind);
    for (const bot of ["Oldboy", "Maestro"] as const) {
      releaseAiMatchRuntime(initial.matchId);
      try {
        let state = initial;
        const applied: {
          definition: number | undefined;
          type: string;
          target: unknown;
        }[] = [];
        for (
          let i = 0;
          i < 5 &&
          state.corp.clicks > 0 &&
          state.timingPoint === "corp_action.main" &&
          !state.pendingChoice;
          i++
        ) {
          const r = diagnose(state, bot, corp, true, true);
          const action = r.summary.legal.find(
            (a) => a.id === r.summary.choice,
          )!;
          applied.push({
            definition: action.definition,
            type: action.type,
            target: action.target,
          });
          state = r.state;
        }
        verifyReplay(initial, state);
        if (bot === "Oldboy") {
          expect(applied).toEqual(
            kind === "early_fort"
              ? [
                  { definition: 457, type: "install_card", target: "hq" },
                  {
                    definition: 493,
                    type: "play_operation",
                    target: undefined,
                  },
                  { definition: 477, type: "install_card", target: "rd" },
                ]
              : [
                  {
                    definition: 502,
                    type: "play_operation",
                    target: undefined,
                  },
                  {
                    definition: 449,
                    type: "install_card",
                    target: "new_remote",
                  },
                  // Common safekeeping owner now recognizes the actual safe
                  // agenda rather than a technical root-upgrade rank.
                  { definition: 424, type: "install_card", target: "r1" },
                ],
          );
        }
        if (bot === "Maestro" && kind === "early_fort") {
          const fort = state.corp.servers.find(
            (s) =>
              s.kind === "remote" &&
              s.ice.some((id) => state.cardInstances[id]?.definitionId === 457),
          );
          expect(
            fort?.root.some(
              (id) => state.cardInstances[id]?.definitionId === 424,
            ),
          ).toBe(true);
          expect(state.corp.credits).toBe(9);
          expect(state.corp.clicks).toBe(0);
        }
        if (bot === "Maestro" && kind === "last_click") {
          expect(
            state.corp.servers.some(
              (s) =>
                s.kind === "remote" &&
                s.root.some(
                  (id) => state.cardInstances[id]?.definitionId === 424,
                ),
            ),
          ).toBe(true);
          expect(state.corp.credits).toBe(6);
        }
      } finally {
        releaseAiMatchRuntime(initial.matchId);
      }
    }
  },
);

it("compares the same funded transfer when a smaller operation precedes a larger one in HQ", () => {
  const opening = meisterDStartingPosition("early_fort");
  const reordered = structuredClone(opening);
  const hq = reordered.corp.hq;
  const smaller = hq.findIndex(
    (id) => reordered.cardInstances[id]?.definitionId === 502,
  );
  const larger = hq.findIndex(
    (id) => reordered.cardInstances[id]?.definitionId === 493,
  );
  expect(larger).toBeGreaterThanOrEqual(0);
  expect(smaller).toBeGreaterThan(larger);
  [hq[larger], hq[smaller]] = [hq[smaller]!, hq[larger]!];
  expect(validateGameState(reordered).ok).toBe(true);
  for (const initial of [opening, reordered]) {
    releaseAiMatchRuntime(initial.matchId);
    try {
      let state = initial;
      for (let click = 0; click < 3; click++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      const fort = state.corp.servers.find((s) => s.kind === "remote");
      expect(
        fort?.ice.map((id) => state.cardInstances[id]?.definitionId),
      ).toEqual([457]);
      expect(
        fort?.root.map((id) => state.cardInstances[id]?.definitionId),
      ).toEqual([424]);
      expect(state.corp.credits).toBe(9);
      expect(state.corp.hq).toContain(opening.corp.hq[smaller]);
      verifyReplay(initial, state);
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  }
});

it("D native forced Fire Wall, agenda and income receipts remain a real route", () => {
  const initial = meisterDStartingPosition("early_fort");
  const select = (state: GameState, definition: number, target?: string) =>
    getLegalActions(state, "corp").find(
      (a) =>
        state.cardInstances[a.source]?.definitionId === definition &&
        (target === undefined
          ? a.type === "play_operation"
          : a.type === "install_card" && a.payload?.serverId === target),
    )!;
  const wall = select(initial, 457, "new_remote");
  expect(wall).toBeDefined();
  const fortified = play(initial, wall);
  const target = fortified.corp.servers.find((s) =>
    s.ice.includes(wall.source),
  )?.id;
  expect(target).toBeDefined();
  const installed = play(fortified, select(fortified, 424, target));
  const funded = play(installed, select(installed, 493));
  expect(funded.corp.credits).toBe(9);
  expect(funded.corp.clicks).toBe(0);
  verifyReplay(initial, funded);
});

it.each([3, 4, 5])(
  "D checks actual last-click %i-advance quote and native hold/install alternatives",
  (requirement) => {
    const list = standardDeckCatalog.decks.find(
      (d) => d.standardDeckId === "standard_corp_ivory_bastion",
    )!.cards;
    const same = list.find(
      (c) =>
        planningCardFactsByDefinitionId(c.cardId)?.type === "agenda" &&
        planningCardFactsByDefinitionId(c.cardId)?.advancementRequirement ===
          requirement,
    );
    const replacement = same
      ? undefined
      : standardDeckCatalog.decks
          .filter((d) => d.side === "corp")
          .flatMap((d) => d.cards)
          .find((c) => {
            const f = planningCardFactsByDefinitionId(c.cardId);
            return (
              f?.type === "agenda" &&
              f.advancementRequirement === requirement &&
              list.some(
                (original) =>
                  planningCardFactsByDefinitionId(original.cardId)
                    ?.agendaPoints === f.agendaPoints,
              )
            );
          });
    const agenda = (same ?? replacement)!.cardId;
    const previous = list.find(
      (c) =>
        planningCardFactsByDefinitionId(c.cardId)?.agendaPoints ===
        planningCardFactsByDefinitionId(agenda)?.agendaPoints,
    )!;
    const snapshot = replacement
      ? standardSnapshot("standard_corp_ivory_bastion", 523, {
          from: previous.cardId,
          to: agenda,
        })
      : corp;
    const initial = meisterDStartingPosition("last_click", agenda, snapshot);
    const choose = (
      state: GameState,
      id: number,
      type: string,
      site?: string,
    ) =>
      getLegalActions(state, "corp").find(
        (a) =>
          state.cardInstances[a.source]?.definitionId === id &&
          a.type === type &&
          (site === undefined || a.payload?.serverId === site),
      )!;
    const money = play(initial, choose(initial, 502, "play_operation"));
    const fort = play(money, choose(money, 449, "install_card", "new_remote"));
    const move = choose(fort, agenda, "install_card", "r1");
    expect(
      move.payload?.agendaInstallScoreHorizonQuoteAdvancementRequirement,
    ).toBe(requirement);
    expect(
      move.payload?.agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances,
    ).toBe(0);
    expect(
      move.payload
        ?.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks,
    ).toBe(3);
    const installed = play(fort, move);
    expect(installed.corp.credits).toBe(6);
    const wait = play(
      fort,
      getLegalActions(fort, "corp").find((a) => a.type === "gain_credit")!,
    );
    expect(wait.corp.credits).toBe(7);
    const free = diagnose(fort, "Maestro", snapshot, true, false);
    expect(
      free.summary.probe.search?.strategicChoice?.options.some(
        (o) => o.score?.phase === "install_agenda",
      ),
    ).toBe(true);
    if (requirement === 3) {
      expect(free.state.corp.credits).toBe(7);
      expect(
        free.state.corp.hq.some(
          (id) => free.state.cardInstances[id]?.definitionId === agenda,
        ),
      ).toBe(true);
    } else {
      expect(
        free.state.corp.servers
          .find((s) => s.id === "r1")
          ?.root.some(
            (id) => free.state.cardInstances[id]?.definitionId === agenda,
          ),
      ).toBe(true);
    }
    // Native next-turn counterpart: both branches see the same mandatory
    // draw after a declared Runner pass. Record legal timing only; neither
    // assumes that the opponent will give this free window in a real match.
    const nextCorp = (s: GameState) => {
      let next = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      next = play(
        next,
        getLegalActions(next, "runner").find((a) => a.type === "end_turn")!,
      );
      return play(
        next,
        getLegalActions(next, "corp").find((a) => a.type === "mandatory_draw")!,
      );
    };
    let early = nextCorp(installed),
      late = nextCorp(wait);
    expect(early.corp.clicks).toBe(3);
    late = play(late, choose(late, agenda, "install_card", "r1"));
    expect(late.corp.clicks).toBe(2);
    const advance = (s: GameState, count: number) => {
      let next = s;
      for (let i = 0; i < count; i++)
        next = play(
          next,
          getLegalActions(next, "corp").find(
            (a) => a.type === "advance_card" && a.source === move.source,
          )!,
        );
      return next;
    };
    early = advance(early, 3);
    late = advance(late, 2);
    expect(early.cardInstances[move.source]?.advancementCounters).toBe(3);
    expect(late.cardInstances[move.source]?.advancementCounters).toBe(2);
    expect(
      getLegalActions(early, "corp").some(
        (a) => a.type === "score_agenda" && a.source === move.source,
      ),
    ).toBe(requirement === 3);
    expect(
      getLegalActions(late, "corp").some(
        (a) => a.type === "score_agenda" && a.source === move.source,
      ),
    ).toBe(false);
    verifyReplay(initial, early);
    verifyReplay(initial, late);
    verifyReplay(fort, free.state);
  },
);

it("D does not displace HQ protection by transferring only one of two held agendas", () => {
  const initial = meisterDStartingPosition("early_fort");
  RealEngineFixtureBuilder.forState(initial).withCorpCardInHq(405);
  const choice = diagnose(initial, "Maestro", corp, true, false);
  expect(choice.summary.probe.search?.strategicChoice?.hqTransfer).not.toBe(
    true,
  );
  expect(
    choice.state.corp.servers.find((s) => s.id === "hq" || s.id === "rd")?.ice
      .length === 1 ||
      choice.state.corp.servers.find((s) => s.id === "rd")?.ice.length === 1,
  ).toBe(true);
  verifyReplay(initial, choice.state);
});

it.each([
  { breaker: 233, cash: 1, effect: "satisfied", rez: 1 },
  { breaker: 233, cash: 2, effect: "progress", rez: 1 },
  { breaker: 141, cash: 1, effect: "no_progress", rez: 0 },
])(
  "binds the Tesseract fee to the funded ICE install and rez choice %j",
  ({ breaker, cash, effect, rez }) => {
    const opening = campaignOpening(
      breaker === 233
        ? standardSnapshot("standard_runner_rd_express", 233)
        : runner,
    );
    RealEngineFixtureBuilder.forState(opening)
      .withCorpHqSize(0)
      .withCorpCardInHq(424)
      .withCorpCardInHq(449)
      .withCorpCardInHq(582)
      .withRunnerProgramInstalled(breaker)
      .withRunnerCredits(cash);
    const install = getLegalActions(opening, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "root" &&
        a.payload?.serverId === "hq" &&
        opening.cardInstances[a.source]?.definitionId === 582,
    )!;
    const built = play(opening, install);
    const active = play(
      built,
      getLegalActions(built, "corp").find(
        (a) => a.type === "rez_card" && a.source === install.source,
      )!,
    );
    const input = buildAiDecisionInput(active, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
    const { own, opponent, servers, stateVersion } = input.playerView;
    const hq = servers.find((site) => site.id === "hq")!;
    const action = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "ice" &&
        a.payload?.serverId === "hq",
    )!;
    const scoreReserve = { creditBreakdown: [], hardClickReserve: 0 };
    const threshold = { numerator: 0, denominator: 1 };
    const baseline = assessBestFundedCorpScoreProtection({
      serverIce: hq.ice,
      serverRoot: hq.root,
      runnerRig: opponent.rig!,
      runnerCredits: cash,
      targetServerId: "hq",
      observedAtStateVersion: stateVersion,
      availableCorpCredits: own.credits,
      availableCorpClicks: own.clicks,
      availableCorpAgendaPoints: own.agendaPoints,
      scoreReserve,
      maximumRunnerAccessSuccessProbability: threshold,
    });
    const route = projectCorpFundedIceInstallRoute({
      action,
      currentStateVersion: stateVersion,
      currentCorpCredits: own.credits,
      currentCorpClicks: own.clicks,
      currentCorpAgendaPoints: own.agendaPoints,
      visibleCorpHand: own.gripOrHq,
      currentServer: hq,
      runnerRig: opponent.rig!,
      runnerCredits: cash,
      projectedInstallCredits: 0,
      projectedInstallClicks: 1,
      need: {
        needId: "test-hq",
        parentProjectId: "test",
        targetServerId: "hq",
        observedAtStateVersion: stateVersion,
        baseline,
        scoreReserve,
        objective: {
          kind: "funded_remote_access_risk",
          maximumRunnerAccessSuccessProbability: threshold,
          policySource: "test",
        },
      },
    });
    expect(route).toMatchObject({
      knowledge: "known",
      effect,
      after: {
        totalSelectedRezCost: rez,
        protection: { protectsScore: effect === "satisfied" },
      },
    });
    const placed = play(
      active,
      getLegalActions(active, "corp").find(
        (candidate) => candidate.actionId === action.actionId,
      )!,
    );
    expect(placed.corp.credits).toBe(own.credits);
    expect(placed.corp.servers.find((site) => site.id === "hq")!.ice).toContain(
      action.source,
    );
    verifyReplay(opening, placed);
    const window = play(
      placed,
      getLegalActions(placed, "corp").find((a) => a.type === "end_turn")!,
    );
    const run = play(
      window,
      getLegalActions(window, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!,
    );
    for (const bot of ["Oldboy", "Maestro"] as const) {
      releaseAiMatchRuntime(run.matchId);
      const view = buildAiDecisionInput(run, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
        profileId:
          bot === "Oldboy" ? "corp-ai-v0.9-hard" : "corp-maestro-v0.1-hard",
      });
      expect(assertAiInputIsSideSafe(view)).toBe(true);
      const decision = chooseAiAction(
        view,
        simulationEngineRuntimeOptions(run, "corp"),
      );
      releaseAiMatchRuntime(run.matchId);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const chosen = getLegalActions(run, "corp").find(
        (a) => a.actionId === decision.actionId,
      )!;
      const next = play(run, chosen);
      expect(chosen.type).toBe(rez ? "rez_ice" : "decline_rez");
      expect(next.corp.credits).toBe(run.corp.credits - rez);
      verifyReplay(opening, next);
    }
  },
);

it.each([233, 141])(
  "D checks native Tesseract activation and real paid/free breaker tax (%i)",
  (breaker) => {
    const opposing =
      breaker === 233
        ? standardSnapshot("standard_runner_rd_express", 233)
        : runner;
    let state = createGameAfterSetup({
      matchId: `meister-D-upgrade-${breaker}`,
      seed: `meister-D-upgrade-${breaker}`,
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(corp),
      runnerDeck: buildEngineDeck(opposing),
    });
    state = play(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(424)
      .withCorpCardInHq(582)
      .withCorpCredits(6)
      .withCorpIceOnServer("hq", 449)
      .withRunnerProgramInstalled(breaker)
      .withRunnerCredits(5);
    state.corp.clicks = 1;
    const assess = (s: GameState) => {
      const runnerWindow = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      verifyReplay(s, runnerWindow);
      const input = buildAiDecisionInput(runnerWindow, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
      });
      return assessCorpAgendaProtectionWindow(
        input,
        input.playerView,
        "hq",
        { creditBreakdown: [], hardClickReserve: 0 },
        { numerator: 0, denominator: 1 },
        0,
      );
    };
    const initial = assess(state);
    const install = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "root" &&
        a.payload?.serverId === "hq" &&
        state.cardInstances[a.source]?.definitionId === 582,
    )!;
    const installed = play(state, install);
    expect(installed.corp.credits).toBe(6);
    const rez = getLegalActions(installed, "corp").find(
      (a) => a.type === "rez_card" && a.source === install.source,
    )!;
    expect(rez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(2);
    const active = play(installed, rez);
    expect(active.corp.credits).toBe(4);
    expect(active.cardInstances[install.source]?.rezzed).toBe(true);
    const after = assess(active);
    expect(initial.knowledge).toBe("known");
    expect(after.knowledge).toBe("known");
    if (initial.knowledge !== "known" || after.knowledge !== "known")
      throw Error("Native protection comparison unknown");
    const input = buildAiDecisionInput(active, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
    const postRez = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .effectivePostRezRunQuote;
    if (!postRez?.complete) throw Error("Missing exact native post-rez quote");
    const nativeQuote = postRez.effectiveRunQuote;
    expect(
      nativeQuote.subroutines.some((s) => s.sourceDefinitionId === 582),
    ).toBe(true);
    const beforeCost =
      initial.protection.runnerCreditsRemainingOnBestAccessPath;
    const afterCost = after.protection.runnerCreditsRemainingOnBestAccessPath;
    // Mirror the same three basic preparation actions as the forecast.
    const actualRun = (s: GameState) => {
      let next = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      for (let click = 0; click < 3; click++)
        next = play(
          next,
          getLegalActions(next, "runner").find(
            (a) => a.type === "gain_credit",
          )!,
        );
      expect(next.runner.clicks).toBe(1);
      expect(next.runner.credits).toBe(8);
      const startCredits = next.runner.credits;
      const corpStart = next.corp.credits;
      next = play(
        next,
        getLegalActions(next, "runner").find(
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        )!,
      );
      const iceRez = getLegalActions(next, "corp").find(
        (a) => a.type === "rez_ice",
      )!;
      expect(iceRez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
        1,
      );
      next = play(next, iceRez);
      next = enterEncounterFromMovementWindow(
        passCorpApproachRezWindowIfOpen(next),
      );
      for (let i = 0; i < 3 && next.run?.phase !== "encounter_ice"; i++) {
        const move = getLegalActions(next, "runner").find(
          (a) => a.type === "continue_run",
        );
        if (!move) break;
        next = enterEncounterFromMovementWindow(
          passCorpApproachRezWindowIfOpen(play(next, move)),
        );
      }
      expect(next.run?.phase).toBe("encounter_ice");
      for (let i = 0; i < 2; i++) {
        const offered = getLegalActions(next, "runner").find(
          (a) =>
            a.type === "break_subroutine" &&
            next.cardInstances[a.source]?.definitionId === breaker &&
            a.payload?.subroutineIndex === i,
        );
        if (!offered) break;
        next = play(next, offered);
      }
      const finish = getLegalActions(next, "runner").find(
        (a) =>
          a.type === "continue_run" && a.payload?.encounterWillEndRun === false,
      )!;
      expect(finish).toBeDefined();
      next = enterEncounterFromMovementWindow(play(next, finish));
      verifyReplay(s, next);
      return {
        runnerCost: startCredits - next.runner.credits,
        corpCost: corpStart - next.corp.credits,
      };
    };
    const without = actualRun(state),
      withUpgrade = actualRun(active);
    expect(withUpgrade.runnerCost - without.runnerCost).toBe(
      breaker === 233 ? 1 : 0,
    );
    expect(without.corpCost).toBe(1);
    expect(withUpgrade.corpCost + 2).toBe(3);
    expect(beforeCost).toBe(8 - without.runnerCost);
    expect(afterCost).toBe(8 - withUpgrade.runnerCost);

    // Independent two-run window. No saving clicks, same native wall quote.
    const wall = input.playerView.servers.find((site) => site.id === "hq")!
      .ice[0]!;
    const assessRun = (cash: number, ledger?: CorpAccessPathLedger) =>
      assessCorpScoreProtection(
        {
          serverIce: [
            { ...wall, rezzed: true, effectiveRunQuote: nativeQuote },
          ],
          runnerRig: input.playerView.opponent.rig!,
          runnerCredits: cash,
          runnerActionsAfterRunStart: 1,
          maximumRunnerAccessSuccessProbability: {
            numerator: 0,
            denominator: 1,
          },
        },
        ledger,
      );
    expect(assessRun(1)).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: {
        numerator: breaker === 233 ? 0 : 1,
        denominator: 1,
      },
    });
    const ledger: CorpAccessPathLedger = new WeakMap();
    const route = assessRun(2, ledger);
    if (route.knowledge !== "known") throw Error(route.unknownReason);
    expect(route.runnerAccessSuccessProbability.numerator).toBe(1);
    expect(route.runnerCreditsRemainingOnBestAccessPath).toBe(
      2 - withUpgrade.runnerCost,
    );
    const paths = ledger.get(route);
    if (!paths || typeof paths === "string")
      throw Error("Missing priced access paths");
    const attack = (access: string, cost: number): AccessAttack => ({
      route: {
        entry: access,
        access,
        clicks: 1,
        count: 1,
        exposure: { expectedPoints: 1, maximumPoints: 1 },
      },
      cost,
      pointExposure: 1,
      consumed: [],
    });
    const attacks = paths.map((path) => {
      if (!path.pay) throw Error("Expected a repricable payment");
      return { ...attack("hq", 0), pay: path.pay, consumed: path.consumed };
    });
    // The second known route needs one credit, in either visit order.
    const points = (cash: number, clicks: number) =>
      boundAgendaAccess(
        [...attacks, attack("rd", 1)],
        clicks,
        cash,
        input.playerView.opponent.rig!,
      );
    expect(points(2, 2)).toMatchObject({ maximum: breaker === 233 ? 1 : 2 });
    expect(points(3, 2)).toMatchObject({ maximum: 2 });
    expect(points(3, 1)).toMatchObject({ maximum: 1 });
    if (process.env.MEISTER_AUDIT)
      appendFileSync(
        process.env.MEISTER_AUDIT,
        JSON.stringify({
          kind: "D_tesseract_native",
          breaker,
          without,
          withUpgrade,
          activationCost: 2,
          jointRezCost: 3,
          staticRemainingBefore: beforeCost,
          staticRemainingAfter: afterCost,
        }) + "\n",
      );
    const control = diagnose(state, "Maestro", corp, true, false);
    const options =
      control.summary.probe.search?.strategicChoice?.options ?? [];
    const placement = options.find(
      (o) =>
        o.defense?.phase === "install_defense_support" &&
        o.installation === null,
    );
    if (placement) expect(placement.forecast.values.defense).toBeUndefined();
    verifyReplay(state, active);
  },
);

it("D native delegated funding values two actual payouts once each, not the same readiness rank twice", () => {
  const opening = meisterDStartingPosition("early_fort");
  const wall = getLegalActions(opening, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "hq" &&
      opening.cardInstances[a.source]?.definitionId === 457,
  )!;
  const initial = play(opening, wall);
  const choice = diagnose(initial, "Maestro", corp, true, false);
  const heads = choice.summary.probe.search?.heads ?? [];
  const funding = heads.find(
    (h) => h.fundingOrder?.kind === "defense" && h.fundingOrder.gain === 4,
  );
  expect(funding?.economyLine?.steps).toHaveLength(2);
  expect(funding?.economyLine?.value).toBe(70);
  const gain4 = getLegalActions(initial, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      initial.cardInstances[a.source]?.definitionId === 493,
  )!;
  const one = play(initial, gain4);
  const gain3 = getLegalActions(one, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      one.cardInstances[a.source]?.definitionId === 502,
  )!;
  const both = play(one, gain3);
  expect(one.corp.credits - initial.corp.credits).toBe(4);
  expect(both.corp.credits - one.corp.credits).toBe(3);
  verifyReplay(initial, both);
});

it("D early transfer remains the same with a different hidden R&D order", () => {
  const initial = meisterDStartingPosition("early_fort"),
    twin = structuredClone(initial);
  twin.corp.rd.reverse();
  const view = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(view(initial).playerView).toEqual(view(twin).playerView);
  expect(view(initial).legalActions).toEqual(view(twin).legalActions);
  const a = diagnose(initial, "Maestro", corp, true, false),
    b = diagnose(twin, "Maestro", corp, true, false);
  expect(a.summary.choice).toBe(b.summary.choice);
  expect(a.summary.probe.search?.strategicChoice?.competition?.rows).toEqual(
    b.summary.probe.search?.strategicChoice?.competition?.rows,
  );
  verifyReplay(initial, a.state);
  verifyReplay(twin, b.state);
});
