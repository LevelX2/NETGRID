import {
  ensureSpecialZones,
  removeFromAllZones,
} from "../../../engine/src/game/state/zone-mutation";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
} from "../corp/defense/corp-agenda-window-risk";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { exportAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { appendFileSync } from "node:fs";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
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
import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import type { GameState } from "@netgrid/shared";
import { expect } from "vitest";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { AI_HINTS_BY_CARD } from "../ai-hints";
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
import { type Price } from "./corp-plan-ranking";
import {
  completedSiblings,
  positionFirstAssessment,
} from "../plans/corp-position-search";
import { play, read, verifyReplay } from "./corp-fort.test-support";

import {
  isRestrictedInstallWindowPass,
  readCorpRestrictedInstallStop,
} from "../actions/restricted-install-window";

const cardsById = createRuntimeCardsById();

export function standardSnapshot(
  id: string,
  campaign = 523,
  agendaSwap?: { from: number; to: number },
  expectedVersion = "1.1.0",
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
  expect(deck.version).toBe(expectedVersion);
  return createDeckSnapshot(
    editable,
    { cardsById, profile },
    {
      snapshotId: `meister_${id}_${deck.version}${campaign === 523 ? "" : "_" + campaign}${agendaSwap ? "_agenda_" + agendaSwap.to : ""}`,
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}

export const corp = standardSnapshot("standard_corp_ivory_bastion");

export const runner = standardSnapshot("standard_runner_rd_express");

export const positions = [
  { id: "A", credits: 9, clicks: 2, advanced: false },
  { id: "B", credits: 10, clicks: 1, advanced: false },
  { id: "C", credits: 11, clicks: 3, advanced: true },
  { id: "D", credits: 12, clicks: 2, advanced: true },
  { id: "E", credits: 13, clicks: 1, advanced: true },
] as const;

export type Position = (typeof positions)[number];

// Only the standard deck and campaign share a template per position.
const standardPositions = new WeakMap<Position, GameState>();
export function fixture(position: Position, campaign = 523, snapshot = corp) {
  if (campaign !== 523 || snapshot !== corp)
    return buildPosition(position, campaign, snapshot);
  const template =
    standardPositions.get(position) ??
    buildPosition(position, campaign, snapshot);
  standardPositions.set(position, template);
  return structuredClone(template);
}
function buildPosition(
  position: Position,
  campaign: number,
  snapshot: typeof corp,
) {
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

let opening: GameState | undefined;
export function campaignOpening(opposing = runner) {
  if (opposing !== runner) return buildCampaignOpening(opposing);
  return structuredClone((opening ??= buildCampaignOpening(runner)));
}
function buildCampaignOpening(opposing: typeof runner) {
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

export function diagnose(
  state: GameState,
  bot: "Oldboy" | "Maestro",
  snapshot = corp,
  expanded = true,
  carryMemory = false,
  reverseOffers = false,
  scheduledLateWindow = false,
  compareSecondPayout?: (price: Price) => void,
  searchMethod?: import("../plans/corp-strategy-choice").CorpSearchMethod,
  trial?: import("../runtime/maestro").MaestroTrial,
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
  const checkpoint = carryMemory
    ? exportAiRuntimeCheckpoint(input, snapshot.deckSnapshotId)
    : undefined;
  const previous = checkpoint?.residentPlanPortfolio;
  const options = simulationEngineRuntimeOptions(state, "corp");
  const quote = createMaestroQuote(state, input, snapshot, searchMethod);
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
          trial,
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
    const handFacts =
      process.env.MEISTER_AUDIT &&
      input.playerView.own.gripOrHq.map((c) => {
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
        // Passing priority and relinquishing a grant are owner-bound
        // exits as well. A rejected exit must have no direct executor.
        const action = input.legalActions.find(
          (a) => a.actionId === row.action,
        )!;
        if (
          action.type === "end_turn" ||
          isRestrictedInstallWindowPass(action) ||
          readCorpRestrictedInstallStop(action)
        ) {
          for (const index of row.slots)
            expect(comparison.options[index]!.provider).not.toBe("action");
          continue;
        }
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
    return { input, checkpoint, decision, summary, state: r.state };
  } finally {
    if (!carryMemory) releaseAiMatchRuntime(state.matchId);
  }
}

export function retainHandStock(state: GameState, keep: string[]) {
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

/** D: controlled synthetic starts; all selected and continuation actions are
 * native. The actual opening stock is kept, and no hidden identity is used. */
// Midgame, after the opening window. A wall breaker can reach R&D.
// The same code gate could either secure R&D or shelter an agenda.
export type MidgameSetup = {
  matchId?: string;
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

// The engine setup and mandatory draw are identical across the midgame
// variants. Only the private template is reused. Each case mutates a clone.
let midgame: GameState | undefined;
function midgameOpening(matchId?: string) {
  if (!matchId && midgame) return midgame;
  const initial = createGameAfterSetup({
    matchId: matchId ?? "meister-E-midgame",
    seed: "meister-E",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(corp),
    runnerDeck: buildEngineDeck(runner),
  });
  initial.traceRulesProfile = "modern_open";
  const state = play(
    initial,
    getLegalActions(initial, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state.turnSerial = 8;
  state.corpDevelopment.turnSerial = 8;
  if (!matchId) midgame = state;
  return state;
}
export function meisterEMidgame({
  matchId,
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
  const state = structuredClone(midgameOpening(matchId));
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
export function offensiveMidgame(
  multiAccess: boolean,
  options: Pick<
    MidgameSetup,
    "cash" | "breaker" | "cards" | "runnerCredits"
  > = {},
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

// Mirror decision 24 with the Corridor in place of Crystal Palace Station
// Grid. The forced draw supplies no ICE and is hidden until the draw step.
export function pairedIce(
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
export function singleRunPair(cash = 13) {
  return pairedIce(cash, false, false, 5);
}

export function collectContract(state: GameState) {
  const action = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      state.cardInstances[a.source]?.definitionId === 390,
  )!;
  return play(state, action);
}

export function saveToEleven(state: GameState) {
  expect(state.runner.credits).toBe(5);
  state = collectContract(collectContract(state));
  for (let i = 0; i < 2; i++)
    state = play(state, read(state, "runner", "gain_credit"));
  expect(state.runner.credits).toBe(11);
  return state;
}

export function lethalRdPair(start: GameState) {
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

export function projectedWindowRisk(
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

export function projectedRdRisk(board: GameState, onlyRd = false) {
  const { risk, ledger } = projectedWindowRisk(board, onlyRd);
  if (risk.knowledge !== "known") throw Error(risk.reason);
  const rd = risk.servers.find((s) => s.serverId === "rd")!;
  return { rd, risk, ledger };
}

export function breakRdLayer(state: GameState, breaker: number, pumps: number) {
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
export function scannerDecision({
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

export function playNextCorpTurn(state: GameState) {
  state = passRunnerAndDraw(state);
  for (let i = 0; i < 3; i++)
    state = diagnose(state, "Maestro", corp, true, true).state;
  return play(state, read(state, "corp", "end_turn"));
}

export function finishPreparedScore(state: GameState, agenda: string) {
  state = passRunnerAndDraw(state);
  for (let i = 0; i < 4; i++)
    state = diagnose(state, "Maestro", corp, true, true).state;
  expect(state.corp.scoreArea).toContain(agenda);
  return state;
}

export function breakRdWall(state: GameState) {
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

export function chooseRunDefense(
  state: GameState,
  bot: "Oldboy" | "Maestro" = "Maestro",
) {
  const view = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
    profileId: bot === "Oldboy" ? "corp-ai-v0.9-hard" : "corp-maestro-v0.1-hard",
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

export function defendRun(state: GameState, ice: string, activate = true) {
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

// F isolates a timing issue from the independent need to defend R&D.
// The singleton code gate is already active there. Corrosion leaves the
// Data Wall exposed. Only the Runner's optional pass below is scripted.
export function developmentPosition({
  multiAccess = true,
  cards = [424, 493, 582, 567],
  ...params
}: MidgameSetup = {}) {
  return meisterEMidgame({ ...params, multiAccess, installedRd: 442, cards });
}

// H isolates the last click. There is a Data Wall in r1, with no
// installed wall breaker unless the test explicitly supplies one.
export function finalChoice(cards: number[], cash = 13, corrosion = false) {
  return developmentPosition({ cards, cash, clicks: 1, corrosion });
}

// Same two-project fork for native continuations and worker measurements.
export function twoProjectFork(cash = 13) {
  const opening = developmentPosition({
    matchId: "meister-E-two-projects",
    cash,
    clicks: 2,
    cards: [424, 405, 567, 529, 451],
  });
  opening.turnSerial = opening.corpDevelopment.turnSerial = 12;
  return opening;
}

export function passRunnerAndDraw(state: GameState) {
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
