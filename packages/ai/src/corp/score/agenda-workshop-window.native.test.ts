import { expect, test } from "vitest";
import {
  createGameAfterSetup,
  validateGameState,
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  quoteCorpActionRisk,
} from "@netgrid/engine";
import {
  createDeckSnapshot,
  classicFormatProfile,
  buildEngineDeck,
} from "@netgrid/decks";
import { createRuntimeCardsById } from "@netgrid/catalog";
import type {
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { RealEngineFixtureBuilder as B } from "../../evaluation/real-engine-fixture-builder";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput, buildCorpReview } from "../../runtime/ai-decision-input";
import { maestroDecisionOptions } from "../../runtime/maestro";
import { createMaestroQuote } from "../../runtime/maestro-forecast";
import { simulationEngineRuntimeOptions } from "../../simulation/engine-selection";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";
import {
  beginCorpObservation,
  type ObservedCorpProbe,
} from "../../plans/corp-decision-observation";
import {
  assessCorpAgendaProtectionWindow,
  readCorpAgendaInstallRiskProjection,
} from "../defense/agenda-install-risk-projection";
import {
  corpRunnerWindowProjectionIsBound,
  readCorpActionRiskProjection,
} from "../defense/corp-action-risk-projection";
import { sanitizeLegalAction } from "../../input-dto/player-view";

const deck = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/decks/standard-deck-catalog-1.0.0.json",
      import.meta.url,
    ),
    "utf8",
  ),
).decks.find(
  (d: { standardDeckId: string }) =>
    d.standardDeckId === "standard_corp_ivory_bastion",
);
const profile = classicFormatProfile("unlimited");
const corp = createDeckSnapshot(
  {
    ...deck,
    deckId: deck.standardDeckId,
    deckVersion: deck.version,
    formatProfileId: profile.profileId,
    formatProfileVersion: profile.version,
    createdAt: "2026-12-28T00:00:00Z",
    updatedAt: "2026-12-28T00:00:00Z",
  },
  { cardsById: createRuntimeCardsById(), profile },
  {
    snapshotId: "native-workshop-corp",
    rulesBaselineId: profile.rulesBaselineIds[0]!,
  },
);

function take(
  s: GameState,
  side: Side,
  predicate: LegalAction["type"] | ((action: LegalAction) => boolean),
) {
  const action = getLegalActions(s, side).find((a) =>
    typeof predicate === "string" ? a.type === predicate : predicate(a),
  );
  if (!action) throw Error("missing_fixture_action:" + s.timingPoint);
  const choice = s.pendingChoice;
  const r = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(choice
      ? {
          selectedChoices: {
            choiceId: choice.choiceId,
            selectedOptionIds: choice.options
              .slice(0, choice.minSelections)
              .map((o) => o.id),
          },
        }
      : {}),
  });
  if (!r.ok) throw Error(r.error.code);
  return r.state;
}

type FixtureOptions = {
  cash?: number;
  credits?: number;
  cards?: number[];
  clicks?: number;
  breaker?: boolean;
  hidden?: boolean;
  wall?: number;
};
/** Synthetic position: deck/hand/board/resources are controlled; the spare
 * preparation and the installed hardware are actual native actions. */
function make(loaded: boolean, opts: FixtureOptions = {}) {
  let s = createGameAfterSetup({
    matchId: "native-agenda-workshop-corp",
    seed: "standalone-ivory-workshop",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(corp),
    runnerDeck: {
      id: "synth-workshop",
      name: "Workshop",
      side: "runner",
      identity: 587,
      cards: [
        { id: 1242, quantity: 2 },
        { id: 668, quantity: 2 },
        { id: 346, quantity: 2 },
        { id: 595, quantity: 20 },
        ...(opts.breaker ? [{ id: 233, quantity: 1 }] : []),
        ...(opts.hidden ? [{ id: 203, quantity: 1 }] : []),
      ],
    },
  });
  s.traceRulesProfile = "modern_open";
  s = take(s, "corp", "mandatory_draw");
  s = take(s, "corp", "end_turn");
  if (s.pendingChoice?.source === "discard_phase")
    s = take(s, "corp", "resolve_choice");
  expect(s.activeSide).toBe("runner");
  B.forState(s).withRunnerGripSize(0).withRunnerCredits(18);
  const inst = (def: number) =>
    Object.entries(s.cardInstances)
      .filter(([, c]) => c.definitionId === def)
      .map(([id]) => id);
  const [a, b] = inst(668),
    [w] = inst(1242);
  if (!a || !b || !w) throw Error("fixture_spare_missing");
  const placements: [string, "grip" | "heap"][] = [
    [a, "grip"],
    [w, "grip"],
    [b, "heap"],
  ];
  if (opts.breaker) placements.push([inst(233)[0]!, "grip"]);
  if (opts.hidden) placements.push([inst(203)[0]!, "grip"]);
  for (const [id, z] of placements) {
    removeFromAllZones(s, id);
    s.runner[z].push(id);
    Object.assign(s.cardInstances[id]!, {
      faceup: z === "heap",
      rezzed: false,
      zone: { side: "runner", zone: z },
    });
  }
  for (const id of [
    a,
    w,
    ...(opts.breaker ? [inst(233)[0]!] : []),
    ...(opts.hidden ? [inst(203)[0]!] : []),
  ])
    s = take(
      s,
      "runner",
      (x) => x.type === "install_card" && x.payload?.cardId === id,
    );
  if (loaded)
    s = take(
      s,
      "runner",
      (x) =>
        x.source === w &&
        x.payload?.cardImplementationEffectKind ===
          "prepare_next_turn_reserve_trade" &&
        x.payload.targetCardId === b &&
        !x.payload.secondTargetCardId,
    );
  else s = take(s, "runner", "gain_credit");
  s = take(s, "runner", "end_turn");
  s = take(s, "corp", "mandatory_draw");
  const bd = B.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(opts.cash ?? 13)
    .withRunnerCredits(opts.credits ?? 7)
    .withRezzedCorpIceOnServer("hq", 457)
    .withRezzedCorpIceOnServer("rd", 477)
    .withRezzedCorpIceOnServer("r1", opts.wall ?? 449);
  for (const def of opts.cards ?? [424, 432]) bd.withCorpCardInHq(def);
  if (opts.breaker)
    s.cardInstances[a]!.counters = { ...s.cardInstances[a]!.counters, bit: 0 };
  s.corp.clicks = opts.clicks ?? 3;
  expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  return s;
}

function check(s: GameState, h: boolean) {
  releaseAiMatchRuntime(s.matchId);
  const before = hashState(s);
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    profileId: h ? "corp-maestro-v0.1-hard" : "corp-ai-v0.9-hard",
    ownDeckSnapshot: corp,
    actionNumber: s.stateVersion,
    decisionId: s.matchId + ":" + s.stateVersion + ":corp",
  });
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  const opts = simulationEngineRuntimeOptions(s, "corp");
  const quote = createMaestroQuote(s, input, corp);
  const mode = h
    ? maestroDecisionOptions(input, quote, (corpAgendaProbe) =>
        chooseAiAction(input, {
          ...opts,
          persistTacticalPlanMemory: false,
          corpAgendaProbe,
        }),
      )
    : undefined;
  const observation = beginCorpObservation(input);
  if (mode?.corpStrategyRequest)
    mode.corpStrategyRequest.observation = observation;
  const strategy: ObservedCorpProbe = {
    ...mode?.corpAgendaProbe?.strategy,
    ownerDecisions: [],
    compareReserves: true,
    draws: [],
  };
  const bot = chooseAiAction(input, {
    ...opts,
    ...mode,
    corpAgendaProbe: { ...mode?.corpAgendaProbe, strategy },
  });
  expect(bot.fallbackUsed || bot.timeoutUsed).toBeFalsy();
  expect(hashState(s)).toBe(before);
  const action = input.legalActions.find((a) => a.actionId === bot.actionId);
  if (!action) throw Error("fixture_bot_action_unbound");
  const rows = input.legalActions
    .filter((a) => a.payload?.corpAgendaInstallRiskProjectionJson)
    .map((a) => ({
      action: a,
      quote: readCorpAgendaInstallRiskProjection(input, a),
    }));
  return { input, strategy, action, bot, rows };
}

function executeAndReplay(s: GameState, result: ReturnType<typeof check>) {
  const action = getLegalActions(s, "corp").find(
    (a) => a.actionId === result.action.actionId,
  );
  if (!action) throw Error("fixture_action_no_longer_legal");
  const r = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(result.bot.selectedChoices
      ? { selectedChoices: result.bot.selectedChoices }
      : {}),
  });
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state)).toMatchObject({ ok: true });
  const replay = replayEvents(s, r.state.eventLog.slice(s.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(r.state));
  return r.state;
}

test.each([3, 2, 1])(
  "compares protected native agenda offers with and without Workshop spare (%i clicks)",
  (clicks) => {
    for (const h of [true, false]) {
      const unloaded = make(false, { clicks });
      const control = check(unloaded, h);
      const loaded = make(true, { clicks });
      const actual = check(loaded, h);
      for (const [state, result] of [
        [unloaded, control],
        [loaded, actual],
      ] as const) {
        expect(
          result.rows
            .map(({ action }) => `${action.source}:${action.payload?.serverId}`)
            .sort(),
        ).toEqual(
          state.corp.hq
            .flatMap((source) => [`${source}:r1`, `${source}:new_remote`])
            .sort(),
        );
      }
      expect(
        actual.strategy.discovered?.filter((p) => p.feasible).length,
      ).toBeGreaterThan(0);
      expect(
        actual.strategy.discovered
          ?.filter((p) => p.feasible)
          .every((p) => p.fort === "r1"),
      ).toBe(true);
      if (h) {
        const bound = actual.strategy.search?.strategicChoice?.bindings?.map(
          (b) => b.action,
        );
        const installed = actual.rows
          .filter((r) => r.action.payload?.serverId === "r1")
          .map((r) => r.action.actionId);
        expect(installed.every((id) => bound?.includes(id))).toBe(true);
      }
      const selected = actual.action;
      expect(selected.type).toBe("install_card");
      expect(selected.payload?.serverId).toBe("r1");
      const after = executeAndReplay(loaded, actual);
      expect(after.corp.servers.find((s) => s.id === "r1")?.root).toContain(
        selected.source,
      );
      expect(control.action.type).toBe("install_card");
      executeAndReplay(unloaded, control);
    }
  },
);

test("scores a fully advanced agenda immediately despite the public spare or its absence", () => {
  for (const loaded of [false, true])
    for (const h of [true, false]) {
      const s = make(loaded, { clicks: 1, cards: [] });
      B.forState(s).withCorpRemoteRoot("r1", 432, 4);
      const result = check(s, h);
      expect(result.action.type).toBe("score_agenda");
      const after = executeAndReplay(s, result);
      expect(after.corp.scoreArea).toContain(result.action.source);
    }
});

test("the actual spare install can change access risk; no opponent branch is chosen", () => {
  const s = make(true, { credits: 0, breaker: true, wall: 490 });
  const result = check(s, true);
  const offer = result.rows.find((r) => r.action.payload?.serverId === "r1");
  if (!offer || !offer.quote.complete) throw Error("fixture_risk_missing");
  const quote = offer.quote;
  const review = buildCorpReview(s, {
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
    difficulty: "hard",
  }).input;
  const same = review.legalActions.find((a) => a.actionId === offer.action.actionId)!;
  // Both public options and their source must survive a private review.
  expect(readCorpAgendaInstallRiskProjection(review, same)).toStrictEqual(quote);
  const window = quote.runnerWindow;
  if (window.complete) throw Error("fixture_risk_missing");
  const alternatives = window.publicReserveTrade?.alternatives;
  if (!alternatives) throw Error("fixture_alternatives_missing");
  const risks = alternatives.map((branch) =>
    assessCorpAgendaProtectionWindow(
      result.input,
      branch.projectedView,
      quote.projectedServerId,
      { creditBreakdown: [], hardClickReserve: 0 },
      { numerator: 0, denominator: 1 },
      2,
    ),
  );
  expect(risks.every((risk) => risk.knowledge === "known")).toBe(true);
  expect(risks[0]?.fundedProtection).toBe(true);
  expect(risks[1]?.fundedProtection).toBe(false);
  expect(
    result.strategy.discovered
      ?.filter((p) => p.fort === "r1")
      .every((p) => p.installStatus === "unknown"),
  ).toBe(true);
});

test("an installed concealed resource leaves the hypothetical reserve transition unknown", () => {
  const s = make(true, { hidden: true });
  const end = getLegalActions(s, "corp").find((a) => a.type === "end_turn")!;
  const quote = quoteCorpActionRisk(s, end);
  expect(quote?.complete).toBe(false);
  expect(quote?.complete === false && quote.runnerWindow).toBeUndefined();
  const result = check(s, true);
  expect(
    result.rows.every(
      ({ quote }) =>
        !quote.complete ||
        (!quote.runnerWindow.complete &&
          !quote.runnerWindow.publicReserveTrade),
    ),
  ).toBe(true);
});

test("a forged installation ref cannot alias an already installed same-definition Aster", () => {
  const s = make(true);
  const result = check(s, true);
  const offer = result.rows.find((r) => r.action.payload?.serverId === "r1")!;
  const quote = structuredClone(offer.quote);
  if (
    !quote.complete ||
    "installation" in quote ||
    quote.runnerWindow.complete ||
    !quote.runnerWindow.publicReserveTrade
  )
    throw Error("fixture_quote_missing");
  const reserve = quote.runnerWindow.publicReserveTrade;
  const other = reserve.alternatives[0].projectedView.opponent.rig?.find(
    (c) => c.definitionId === 668,
  );
  if (!other) throw Error("fixture_existing_aster_missing");
  const forged = {
    ...quote,
    runnerWindow: {
      ...quote.runnerWindow,
      publicReserveTrade: { ...reserve, installedTargetId: other.instanceId },
    },
  };
  expect(
    corpRunnerWindowProjectionIsBound(
      forged.runnerWindow,
      quote.projectedView.stateVersion,
      quote.projectedView,
    ),
  ).toBe(false);
  const action = {
    ...offer.action,
    payload: {
      ...offer.action.payload,
      corpAgendaInstallRiskProjectionJson: JSON.stringify(forged),
    },
  };
  expect(() => sanitizeLegalAction(action)).toThrow();
  expect(() =>
    readCorpAgendaInstallRiskProjection(result.input, action),
  ).toThrow();

  const end = getLegalActions(s, "corp").find((a) => a.type === "end_turn")!;
  const direct = quoteCorpActionRisk(s, end);
  if (!direct || direct.complete || !direct.runnerWindow)
    throw Error("fixture_direct_public_alternatives_missing");
  const future =
    direct.runnerWindow.publicReserveTrade.alternatives[1].projectedView;
  const singleView = {
    complete: true,
    additionalActions: 1,
    projectedView: { ...future, stateVersion: direct.stateVersion + 1 },
  };
  // The generic ordinary-window binding accepts this shaped version; an unresolved
  // direct public choice must never accept it as its sole hypothetical successor.
  expect(
    corpRunnerWindowProjectionIsBound(
      singleView,
      direct.stateVersion,
      result.input.playerView,
    ),
  ).toBe(true);
  for (const runnerWindow of [
    singleView,
    { complete: false, reason: "pending_resolution" },
  ]) {
    const forgedEnd = {
      ...end,
      payload: {
        ...end.payload,
        corpActionRiskProjectionJson: JSON.stringify({
          ...direct,
          runnerWindow,
        }),
      },
    };
    expect(() => sanitizeLegalAction(forgedEnd)).toThrow();
    expect(() =>
      readCorpActionRiskProjection(result.input, forgedEnd),
    ).toThrow();
  }
});
