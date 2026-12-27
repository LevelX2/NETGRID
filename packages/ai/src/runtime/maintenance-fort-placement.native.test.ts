import { runnerArchivesSpeculativeProbeDisposition } from "./runner-archives-score";
import { buildAiDecisionInputDto } from "../input-dto";
import { prepareDiscardAgendaExposure } from "../corp/defense/discard-agenda-exposure";
import { corpFortSupportRezPreparationSignals } from "../corp/defense/fort-support-rez-preparation";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpIceReservePreparationSignal } from "../corp/defense/ice-reserve";
import { corpGenericDefensePriorityClass } from "../plans/corp-defense-funding-contract";
import { afterEach, expect, it } from "vitest";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import {
  applyAction,
  getPlayerView,
  getLegalActions,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  apply,
  applyChoice,
  putCorpCardOnTopOfRd,
  moveCorpCardCopyToHq,
  moveRunnerCardToGrip,
  moveCorpCardToArchives,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  installMarket,
  prepareTrade,
} from "../../../engine/src/test-fixtures/reserve-trade-fixture";
import { readCorpAgendaInstallRiskProjection } from "../corp/defense/agenda-install-risk-projection";
import { approachIceReserve } from "../../../engine/src/test-fixtures/ice-reserve-fixture";
import {
  finishRun,
  toSuccess,
} from "../../../../tests/maintenance-window/identification-please/fixture";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  standardDeck,
  deckDefinition,
} from "../simulation/last-call-at-rd.test-support";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import type { GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../engine/src/card-definitions";

afterEach(resetResidentPlanPortfolioMemory);

type FixtureCards = { cardId: number; quantity: number }[];

// Controlled overflow positions require four small contracts or three
// concessions and a specific draw. Bind the same recipe to state and AI.
const reserveOverflow: FixtureCards = [
  { cardId: 656, quantity: 3 },
  { cardId: 688, quantity: 4 },
  { cardId: 690, quantity: 5 },
  { cardId: 691, quantity: 3 },
  { cardId: 697, quantity: 1 },
  { cardId: 703, quantity: 3 },
  { cardId: 704, quantity: 3 },
  { cardId: 705, quantity: 2 },
  { cardId: 635, quantity: 1 },
  { cardId: 1223, quantity: 2 },
  { cardId: 1227, quantity: 2 },
  { cardId: 1229, quantity: 3 },
  { cardId: 1230, quantity: 1 },
  { cardId: 1233, quantity: 1 },
  { cardId: 1235, quantity: 1 },
  { cardId: 1243, quantity: 3 },
  { cardId: 1245, quantity: 3 },
  { cardId: 1253, quantity: 2 },
  { cardId: 1254, quantity: 2 },
];
const tollOverflow: FixtureCards = [
  { cardId: 638, quantity: 3 },
  { cardId: 642, quantity: 1 },
  { cardId: 658, quantity: 3 },
  { cardId: 690, quantity: 2 },
  { cardId: 703, quantity: 2 },
  { cardId: 704, quantity: 3 },
  { cardId: 723, quantity: 2 },
  { cardId: 724, quantity: 3 },
  { cardId: 725, quantity: 3 },
  { cardId: 726, quantity: 2 },
  { cardId: 727, quantity: 4 },
  { cardId: 728, quantity: 3 },
  { cardId: 729, quantity: 3 },
  { cardId: 1218, quantity: 3 },
  { cardId: 1234, quantity: 1 },
  { cardId: 1239, quantity: 2 },
  { cardId: 1241, quantity: 3 },
  { cardId: 1252, quantity: 2 },
];

function snapshot(id: string, fixtureCards?: FixtureCards) {
  const d = standardDeckCatalogData.decks.find((d) => d.standardDeckId === id)!;
  const profile = classicFormatProfile("revised_constructed");
  return createDeckSnapshot(
    {
      ...d,
      cards: fixtureCards ?? d.cards,
      deckId: d.standardDeckId,
      deckVersion: d.version,
      createdAt: "2026-12-12",
      updatedAt: "2026-12-12",
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
    } as EditableDeck,
    { profile, cardsById: RUNTIME_CARDS },
    {
      snapshotId: "simulation-test",
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}

const tollDeck = "standard_corp_zoll_oder_zunder";
const reserveDeck = "standard_corp_noch_eine_tuer";
const reservePreparationCredits =
  CARD_DEFINITIONS_BY_ID[1229]!.rezCost! +
  CARD_DEFINITIONS_BY_ID[703]!.rezCost!;
const reserveScoreCredits = 4;

function fixture(
  deck = tollDeck,
  fixtureCards?: FixtureCards,
  withMarket = false,
) {
  const sourceDeck = standardDeck(deck);
  const runner = standardDeck("standard_runner_restwert_express");
  const state = apply(
    createGameAfterSetup({
      seed: "fort-placement",
      rulesFormatId: "revised_constructed",
      corpDeck: deckDefinition({
        ...sourceDeck,
        cards: fixtureCards ?? sourceDeck.cards,
      }),
      runnerDeck: deckDefinition(
        withMarket
          ? {
              ...runner,
              cards: runner.cards.map((entry) =>
                entry.cardId === 1326 ? { cardId: 1238, quantity: 1 } : entry,
              ),
            }
          : runner,
      ),
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.clicks = 1;
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(12);
  return { state, builder };
}
function choose(
  state: GameState,
  deck = tollDeck,
  fixtureCards?: FixtureCards,
) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: snapshot(deck, fixtureCards),
  });
  const decision = chooseAiAction(input);

  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return { action, next: result.state, decision, input };
}

it.each([
  [1241, 12, "r1"],
  [723, 12, "r1"],
  [723, 4, "r1"],
  [723, 3, "rd"],
  [723, 2, "rd"],
] as const)(
  "places a toll with receiver %i and %i credits on %s",
  (receiver, credits, serverId) => {
    const { state, builder } = fixture();
    builder
      .withCorpCardInHq(725)
      .withCorpRemoteRoot("r1", receiver)
      .withCorpCredits(credits);
    const { action, input } = choose(state);
    expect(
      input.legalActions
        .filter((a) => a.type === "install_card")
        .map((a) => a.payload?.serverId),
    ).toEqual(expect.arrayContaining(["rd", "r1"]));
    expect(action).toMatchObject({
      type: "install_card",
      payload: { serverId },
    });
  },
);

it.each([
  ["acute", 1, "material", "hq"],
  ["material", 0, "acute", "rd"],
  ["terminal", 0, "acute", "hq"],
  ["acute", 1, "terminal", "rd"],
] as const)(
  "directs the same funded toll to a decisive or recently breached central (%s, %i, %s)",
  (hq, successful, rd, expected) => {
    const { state, builder } = fixture();
    builder
      .withCorpCardInHq(725)
      .withCorpCardInHq(1241)
      .withCorpRemoteRoot("r1", 723);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot(tollDeck),
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    });
    const evidence = (
      threat: "material" | "acute" | "terminal",
      recent: number,
    ) => ({
      threat,
      installedIceCount: 0,
      expectedAgendaLoss: { numerator: 1, denominator: 2 },
      expectedTrashableLoss: { numerator: 0, denominator: 1 },
      accessibleCardCount: 1,
      isMultiaccess: false,
      recentRunOrAccessEvents: recent,
      recentSuccessfulAccessRunnerTurns: recent,
      serverBoundEffectIds: [],
    });
    const targets = corpFortSupportRezPreparationSignals(
      input,
      candidates,
      [],
      {
        status: "known",
        selectedServerId: expected === "hq" ? "rd" : "hq",
        canonicalNearTieCandidateServerIds: [],
        hqHold: { status: "ineligible" },
        evidence: {
          hq: evidence(hq, successful),
          rd: evidence(rd, rd === "acute" ? 1 : 0),
        },
      },
    );
    expect(targets.map((s) => s.serverId)).toEqual([expected]);
  },
);

it.each([true, false])(
  "pairs the delivery only with an active toll (rezzed=%s)",
  (rezzed) => {
    const { state, builder } = fixture();
    builder
      .withCorpCardInHq(723)
      .withCorpRemoteRoot("r1", 725, 0, { rezzed, faceup: rezzed });
    const { action, next } = choose(state);
    expect(action).toMatchObject({
      type: "install_card",
      payload: { serverId: rezzed ? "r1" : "new_remote" },
    });
    if (!rezzed) return;
    const toll = toSuccess(
      apply(
        toRunnerTurnFromCorpMain(next),
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    const paid = applyChoice(toll, "runner", "pay");
    const first = apply(paid, "runner", (a) => a.type === "access_card");
    expect(first.run?.accessedCardId).toBe(
      state.corp.servers.find((s) => s.id === "r1")!.root[0],
    );
    const remaining = apply(first, "runner", (a) => a.type === "decline_trash");
    const access = apply(remaining, "runner", (a) => a.type === "access_card");
    const payment = choose(access);
    expect(payment.decision.selectedChoices?.selectedOptionIds).toEqual([
      "pay",
    ]);
    expect(payment.next.runner.grip).toHaveLength(
      access.runner.grip.length - 3,
    );
    const replay = replayEvents(
      state,
      payment.next.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(payment.next));
  },
);

it("spreads idle bays on overflow without claiming stocked ICE", () => {
  const { state, builder } = fixture(reserveDeck, reserveOverflow);
  builder.withCorpRemoteRoot("hq", 1229);
  const spare = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 1229,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(spare), 1);
  state.corp.hq.push(spare);
  state.cardInstances[spare]!.zone = { side: "corp", zone: "hq" };
  for (const id of [688, 688, 688, 688, 1243]) moveCorpCardCopyToHq(state, id);
  expect(state.corp.hq).toHaveLength(6);
  const { action } = choose(state, reserveDeck, reserveOverflow);
  expect(action).toMatchObject({
    type: "install_card",
    payload: { serverId: "rd" },
  });
});

it.each([-1, 0])(
  "compares the funded reserve with searching for ICE at a %i-credit funding offset",
  (fundingOffset) => {
    const credits =
      reservePreparationCredits + reserveScoreCredits + fundingOffset;
    const { state, builder } = fixture(reserveDeck);
    state.corp.clicks = 2;
    builder
      .withCorpCredits(credits)
      .withCorpCardInHq(1229)
      .withCorpRemoteRoot("r1", 1243);
    const target = moveCorpCardToArchives(state, 703, false);
    const { action, input, decision, next } = choose(state, reserveDeck);
    expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.defend_servers" },
      route: { actionId: action.actionId, stateVersion: state.stateVersion },
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    });
    const placements = candidates.flatMap(
      (c) => corpIceReservePreparationSignal(input, c, [], undefined) ?? [],
    );
    const remote = placements.find((p) => p.serverId === "r1")!;
    expect(remote.installedAccessReceiver).toBe("agenda");
    for (const id of ["hq", "rd"]) {
      const central = placements.find((p) => p.serverId === id)!;
      expect(corpGenericDefensePriorityClass([remote])).toBe(
        corpGenericDefensePriorityClass([central]),
      );
      expect(remote.value).toBeGreaterThan(central.value);
    }
    // The same preparation is legal in both cases. Its current source/ICE rez
    // prices must fit alongside the four credits retained for the score project.
    if (fundingOffset < 0) {
      expect(action.type).toBe("draw_card");
      expect(next.corp.hq).toHaveLength(2);
      return;
    }
    expect(action).toMatchObject({
      type: "install_card",
      payload: { serverId: "r1" },
    });
    const rez = choose(next, reserveDeck);
    expect(rez.action).toMatchObject({
      type: "rez_card",
      source: action.source,
    });
    const stock = choose(rez.next, reserveDeck);
    expect(stock.action).toMatchObject({
      type: "trigger_ability",
      source: action.source,
      payload: { targetCardId: target },
    });
    expect(stock.next.corp.clicks).toBe(0);
    expect(stock.next.cardInstances[target]!.iceReserve).toEqual({
      sourceCardId: action.source,
    });
    // Controlled Runner attack. All Corp decisions use the full legal offer.
    const window = approachIceReserve(stock.next, "r1");
    const deploy = choose(window, reserveDeck);
    expect(deploy.action.type).toBe("resolve_choice");
    expect(deploy.next.corp.servers.find((s) => s.id === "r1")!.ice[0]).toBe(
      target,
    );
    const active = choose(deploy.next, reserveDeck);
    expect(active.action).toMatchObject({ type: "rez_ice", source: target });
    expect(active.next.corp.credits).toBe(reserveScoreCredits);
    const encounter = toSuccess(active.next);
    expect(encounter.pendingChoice?.sourceCardInstanceId).toBe(target);
    const boost = choose(encounter, reserveDeck);
    expect(boost.action.type).toBe("resolve_choice");
    const stopped = toSuccess(boost.next);
    expect(stopped.run).toBeUndefined();
    expect(stopped.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      state.corp.servers.find((s) => s.id === "r1")!.root[0],
    );
    const replay = replayEvents(
      state,
      stopped.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(stopped));
  },
);

it.each([710, 712])(
  "rechecks the Runner's visible breaker %i on the next turn before replacing the search",
  (breaker) => {
    const { state, builder } = fixture(reserveDeck);
    state.corp.clicks = 3;
    state.runner.credits = 0;
    builder
      .withCorpCredits(reservePreparationCredits + reserveScoreCredits)
      .withCorpCardInHq(1229)
      .withCorpRemoteRoot("r1", 1243)
      .withRunnerProgramInstalled(breaker);
    const target = moveCorpCardToArchives(state, 703, false);
    const first = choose(state, reserveDeck);
    expect(
      first.input.legalActions.some(
        (a) => a.type === "install_card" && a.payload?.serverId === "r1",
      ),
    ).toBe(true);
    expect(first.input.legalActions.some((a) => a.type === "draw_card")).toBe(
      true,
    );
    if (breaker === 710) {
      expect(first.action.type).toBe("draw_card");
      expect(
        first.decision.decisionDebug?.planFirstDecision?.selectedPlan
          ?.evidenceCodes,
      ).toContainEqual(
        expect.stringContaining("score_plan_requires_effective_ice_draw"),
      );
      return;
    }
    expect(first.action).toMatchObject({
      type: "install_card",
      payload: { serverId: "r1" },
    });
    const rez = choose(first.next, reserveDeck);
    expect(rez.action).toMatchObject({
      type: "rez_card",
      source: first.action.source,
    });
    const prepared = choose(rez.next, reserveDeck);
    expect(prepared.action).toMatchObject({
      type: "trigger_ability",
      payload: { targetCardId: target },
    });
    expect(prepared.next.corp.clicks).toBe(1);
  },
);

it("does not commit the last click when the reserve still needs preparation", () => {
  const { state, builder } = fixture(reserveDeck);
  builder.withCorpCardInHq(1229).withCorpRemoteRoot("r1", 1243);
  moveCorpCardToArchives(state, 703, false);
  const { action, input } = choose(state, reserveDeck);
  expect(
    input.legalActions.some(
      (a) => a.type === "install_card" && a.payload?.serverId === "r1",
    ),
  ).toBe(true);
  expect(action.type).not.toBe("install_card");
});

it.each([
  { fort: "open", reverse: false, agenda: false },
  { fort: "open", reverse: true, agenda: false },
  { fort: "archives", reverse: false, agenda: true },
] as const)(
  "compares cleanup losses against $fort Archives (reverse $reverse)",
  ({ fort, reverse, agenda }) => {
    const { state, builder } = fixture(reserveDeck);
    builder.withCorpCredits(5);
    if (fort === "archives") builder.withRezzedCorpIceOnServer("archives", 704);
    const hand = [1223, 1223, 656, 688, 703, 688, 705];
    for (const id of reverse ? hand.reverse() : hand)
      moveCorpCardCopyToHq(state, id);
    state.corp.clicks = 0;
    const cleanup = apply(state, "corp", (a) => a.type === "end_turn");
    expect(cleanup.timingPoint).toBe("corp_discard.select_cards");
    const { action, decision, next } = choose(cleanup, reserveDeck);
    expect(decision.reasonCode).toBe(
      "plan_first.corp.hand_and_agenda_management",
    );
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan).toMatchObject({
      selectedPlan: {
        moduleId: "corp.hand_and_agenda_management",
        phase: "discard_window",
        executionState: "executor",
      },
      selectedStep: { planInstanceId: plan?.selectedPlan?.instanceId },
      route: { actionId: action.actionId, stateVersion: cleanup.stateVersion },
    });
    expect(action.type).toBe("resolve_choice");
    expect(decision.selectedChoices?.choiceId).toBe(
      cleanup.pendingChoice?.choiceId,
    );
    const discarded = next.corp.archives.map(
      (id) => next.cardInstances[id]!.definitionId,
    );
    expect(discarded).toHaveLength(2);
    expect(discarded.includes(688)).toBe(agenda);
    expect(discarded).not.toContain(656);
    expect(next.corp.hq).toHaveLength(5);
    const replay = replayEvents(
      cleanup,
      next.eventLog.slice(cleanup.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  },
);

it.each([false, true])(
  "weighs a breakable Archives run against a dense HQ (existing agenda %s)",
  (existing) => {
    const { state, builder } = fixture(reserveDeck, reserveOverflow);
    builder
      .withCorpCredits(5)
      .withCorpIceOnServer("archives", 705)
      .withRunnerProgramInstalled(1225)
      .withRunnerProgramInstalled(712)
      .withRunnerProgramInstalled(710)
      .withRunnerCredits(18);
    for (const id of [656, 688, 703, 1235, 688, 697])
      moveCorpCardCopyToHq(state, id);
    if (existing) {
      moveCorpCardCopyToHq(state, 688);
      moveCorpCardToArchives(state, 688, false);
    }
    state.corp.clicks = 0;
    const cleanup = apply(state, "corp", (a) => a.type === "end_turn");
    const { action, decision, next } = choose(
      cleanup,
      reserveDeck,
      reserveOverflow,
    );
    expect(action.type).toBe("resolve_choice");
    expect(decision.selectedChoices?.choiceId).toBe(
      cleanup.pendingChoice?.choiceId,
    );
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.evidenceCodes,
    ).toContain("corp_discard_compared_central_exposure");
    const moved = next.corp.archives.filter((id) =>
      cleanup.corp.hq.includes(id),
    );
    expect(moved).toHaveLength(1);
    // Both spare defenses have the same keep cost. The decision under test
    // is whether a second agenda can safely be exposed in Archives.
    const discarded = next.cardInstances[moved[0]!]!.definitionId;
    if (existing) expect([703, 1235]).toContain(discarded);
    else expect(discarded).toBe(688);
    expect(
      next.corp.hq.filter((id) => next.cardInstances[id]!.definitionId === 688),
    ).toHaveLength(existing ? 2 : 1);
    const replay = replayEvents(
      cleanup,
      next.eventLog.slice(cleanup.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  },
);

it.each([false, true])(
  "binds voluntary capacity relief to the actual post-install window (pending trade %s)",
  (pending) => {
    const runner = toRunnerTurnFromCorpMain(
      fixture(reserveDeck, reserveOverflow, true).state,
    );
    RealEngineFixtureBuilder.forState(runner)
      .withRunnerGripSize(0)
      .withRunnerCredits(20);
    const market = moveRunnerCardToGrip(runner, 1238);
    const spare = moveRunnerCardToGrip(runner, 668);
    const installed = installMarket(runner, market);
    const prepared = pending
      ? prepareTrade(installed, market, spare)
      : installed;
    const start = apply(prepared, "runner", (a) => a.type === "end_turn");
    const state = apply(start, "corp", (a) => a.type === "mandatory_draw");
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(7)
      .withRunnerCredits(17)
      .withRezzedCorpIceOnServer("r1", 703)
      .withRezzedCorpIceOnServer("r1", 691)
      .withRunnerProgramInstalled(710)
      .withRunnerProgramInstalled(712)
      .withRunnerProgramInstalled(1225);
    state.runner.memoryUsed = 3;
    for (const id of [656, 688, 688, 1235, 688, 697])
      moveCorpCardCopyToHq(state, id);
    expect(validateGameState(state).ok).toBe(true);
    const { action, decision, input, next } = choose(
      state,
      reserveDeck,
      reserveOverflow,
    );
    const plan = decision.decisionDebug!.planFirstDecision!;
    const offers = input.legalActions.filter(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "r1" &&
        state.cardInstances[a.source]!.definitionId === 688,
    );
    expect(offers).toHaveLength(3);
    const projection = readCorpAgendaInstallRiskProjection(input, offers[0]!);
    if (!projection.complete) throw Error(projection.reason);
    expect(projection.runnerWindow.complete).toBe(!pending);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
    expect(plan.selectedStep?.planInstanceId).toBe(
      plan.selectedPlan?.instanceId,
    );
    if (pending) {
      expect(projection.runnerWindow).toMatchObject({
        reason: "pending_resolution",
      });
      expect(
        plan.portfolio.filter(
          (p) =>
            p.viability === "ready" &&
            p.evidenceCodes.some((e) =>
              e.startsWith("corp_hq_capacity_score_conversion_attempt"),
            ),
        ),
      ).toHaveLength(0);
      // The upgrade can strengthen the fort without exposing an agenda.
      expect(state.cardInstances[action.source]!.definitionId).toBe(1235);
      expect(next.corp.servers.find((s) => s.id === "r1")!.root).toEqual([
        action.source,
      ]);
      expect([...next.corp.hq].sort()).toEqual(
        state.corp.hq.filter((id) => id !== action.source).sort(),
      );
    } else {
      expect(plan.selectedPlan).toMatchObject({
        moduleId: "corp.score_agenda",
        phase: "install_agenda",
      });
      expect(plan.selectedPlan?.evidenceCodes).toContain(
        "corp_hq_capacity_score_conversion_attempt:r1",
      );
      expect(next.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        action.source,
      );
    }
    const replay = replayEvents(
      state,
      next.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  },
);

it("clears HQ with a positional upgrade but keeps central ICE funding until its rez is affordable", () => {
  // This controlled 45-card list retains the precise defensive board under
  // test, including Composite Wall, independently of curated-deck revisions.
  const cards = reserveOverflow;
  const { state, builder } = fixture(reserveDeck, cards);
  const choosePosition = (current: GameState) =>
    choose(current, reserveDeck, cards);
  state.corp.clicks = 3;
  builder
    .withCorpCredits(7)
    .withRunnerCredits(17)
    .withRezzedCorpIceOnServer("hq", 704)
    .withCorpIceOnServer("hq", 703)
    .withCorpIceOnServer("rd", 635)
    .withRunnerProgramInstalled(710)
    .withRunnerProgramInstalled(712)
    .withRunnerProgramInstalled(1225);
  state.runner.memoryUsed = 3;
  for (const id of [656, 688, 688, 1235, 688, 697])
    moveCorpCardCopyToHq(state, id);
  expect(validateGameState(state).ok).toBe(true);
  const first = choosePosition(state);
  const plan = first.decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.evidenceCodes).toContain(
    "corp_positional_support_deferred_rez:hq",
  );
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.selectedPlan?.instanceId);
  expect(plan.route).toMatchObject({
    actionId: first.action.actionId,
    stateVersion: state.stateVersion,
  });
  expect(first.action).toMatchObject({
    type: "install_card",
    payload: { serverId: "hq" },
  });
  const id = first.action.source;
  expect(first.next.cardInstances[id]).toMatchObject({
    definitionId: 1235,
    rezzed: false,
  });
  expect(first.next.corp.hq).toHaveLength(5);
  expect(first.next.corp.credits).toBe(7);
  const hold = choosePosition(first.next);
  expect(
    hold.input.legalActions.some(
      (a) => a.type === "rez_card" && a.source === id,
    ),
  ).toBe(true);
  expect(hold.next.cardInstances[id]!.rezzed).toBe(false);
  const replay = replayEvents(
    state,
    hold.next.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(hold.next));
  resetResidentPlanPortfolioMemory();
  const funded = structuredClone(first.next);
  const centralRezReserve =
    CARD_DEFINITIONS_BY_ID[703]!.rezCost! +
    CARD_DEFINITIONS_BY_ID[635]!.rezCost!;
  const supportRezCost = CARD_DEFINITIONS_BY_ID[1235]!.rezCost!;
  funded.corp.credits = centralRezReserve + supportRezCost - 1;
  expect(choosePosition(funded).next.cardInstances[id]!.rezzed).toBe(false);
  resetResidentPlanPortfolioMemory();
  funded.corp.credits = centralRezReserve + supportRezCost;
  const rez = choosePosition(funded);
  expect(rez.action).toMatchObject({ type: "rez_card", source: id });
  expect(rez.next.corp.credits).toBe(centralRezReserve);
  expect(rez.next.cardInstances[id]!.rezzed).toBe(true);
  const paid = replayEvents(
    funded,
    rez.next.eventLog.slice(funded.eventLog.length),
  );
  expect(paid.ok).toBe(true);
  expect(paid.actualFinalStateHash).toBe(hashState(rez.next));
  resetResidentPlanPortfolioMemory();
  const noOverflow = structuredClone(state);
  RealEngineFixtureBuilder.forState(noOverflow).withCorpHqSize(5);
  expect(noOverflow.corp.hq).toContain(id);
  const control = choosePosition(noOverflow);
  expect(
    control.input.legalActions.some(
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "hq",
    ),
  ).toBe(true);
  expect(control.next.cardInstances[id]!.zone.zone).toBe("hq");
});

it.each([0, 1])(
  "checks central ICE placement before an overflow draw with %i credits",
  (credits) => {
    const { state, builder } = fixture(tollDeck, tollOverflow);
    state.corp.clicks = 3;
    builder
      .withCorpCredits(credits)
      .withRezzedCorpIceOnServer("hq", 703)
      .withRezzedCorpIceOnServer("hq", 729)
      .withRezzedCorpIceOnServer("rd", 1218)
      .withRunnerProgramInstalled(710)
      .withRunnerProgramInstalled(712)
      .withRunnerCredits(20);
    for (const id of [1241, 638, 1241, 1241, 704, 704])
      moveCorpCardCopyToHq(state, id);
    for (const id of [638, 724]) {
      const index = state.corp.rd.findIndex(
        (key) => state.cardInstances[key]?.definitionId === id,
      );
      expect(index).toBeGreaterThanOrEqual(0);
      const [instance] = state.corp.rd.splice(index, 1);
      state.runner.scoreArea.push(instance!);
      Object.assign(state.cardInstances[instance!]!, {
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
    }
    putCorpCardOnTopOfRd(state, 642);
    const { action, input, decision, next } = choose(
      state,
      tollDeck,
      tollOverflow,
    );
    expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
    expect(
      input.legalActions.some(
        (a) => a.type === "install_card" && a.payload?.serverId === "archives",
      ),
    ).toBe(true);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(input.playerView.opponent.agendaPoints).toBe(5);
    expect(action.type).toBe(credits ? "draw_card" : "gain_credit");
    expect(plan).toMatchObject({
      selectedPlan: {
        moduleId: credits ? "corp.defend_servers" : "corp.economy",
      },
      selectedStep: { planInstanceId: plan?.selectedPlan?.instanceId },
      route: { actionId: action.actionId, stateVersion: state.stateVersion },
    });
    if (credits)
      expect(plan?.selectedPlan?.evidenceCodes).toContain(
        "corp_missing_concrete_defense_draw:hq",
      );
    // Controlled continuation. One more credit lets both sides of the
    // boundary pay for placement. Only the funded case can draw first.
    const earned = apply(next, "corp", (a) => a.type === "gain_credit");
    expect(earned.corp.credits).toBe(2);
    const installed = apply(
      earned,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "hq" &&
        earned.cardInstances[a.source]?.definitionId === (credits ? 642 : 704),
    );
    expect(installed.corp.credits).toBe(0);
    expect(installed.corp.hq).toHaveLength(credits ? 6 : 5);
    const replay = replayEvents(
      state,
      installed.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(installed));
  },
);

it.each([2, 3])(
  "compares two central accesses with %i runner credits",
  (credits) => {
    const { state, builder } = fixture(tollDeck, tollOverflow);
    builder
      .withCorpCredits(3)
      .withRezzedCorpIceOnServer("hq", 703)
      .withRunnerProgramInstalled(710)
      .withRunnerCredits(credits);
    for (const id of [1241, 638, 1241, 1241, 704, 704])
      moveCorpCardCopyToHq(state, id);
    state.corp.clicks = 0;
    const cleanup = apply(state, "corp", (a) => a.type === "end_turn");
    const { decision, next, input, action } = choose(
      cleanup,
      tollDeck,
      tollOverflow,
    );
    const discarded = next.corp.archives.filter((id) =>
      cleanup.corp.hq.includes(id),
    );
    const affordable = credits === 3;
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan).toMatchObject({
      selectedPlan: {
        moduleId: "corp.hand_and_agenda_management",
        phase: "discard_window",
      },
      selectedStep: { planInstanceId: plan?.selectedPlan?.instanceId },
      route: { actionId: action.actionId, stateVersion: cleanup.stateVersion },
    });
    expect(decision.selectedChoices?.choiceId).toBe(
      cleanup.pendingChoice?.choiceId,
    );
    expect(discarded.map((id) => next.cardInstances[id]!.definitionId)).toEqual(
      [affordable ? 704 : 1241],
    );
    const quote = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .corpDiscardHqStrength!;
    expect(quote).toMatchObject({
      stateVersion: cleanup.stateVersion,
      serverId: "hq",
      quote: { encounterStrength: 6 },
    });
    expect(
      getPlayerView(cleanup, "runner").servers.find((s) => s.id === "hq")!
        .ice[0]!.corpDiscardHqStrength,
    ).toBeUndefined();
    expect(
      getPlayerView(next, "corp").servers.find((s) => s.id === "hq")!.ice[0]!
        .corpDiscardHqStrength,
    ).toBeUndefined();
    expect(
      plan?.selectedPlan?.evidenceCodes?.includes(
        "corp_discard_compared_archives_then_hq",
      ),
    ).toBe(affordable);
    const exposure = prepareDiscardAgendaExposure(input, 1, 5, 0)!;
    expect(exposure(1).archivesThenHq).toBe(affordable ? 1.8 : undefined);
    expect(exposure(0).archivesThenHq).toBe(affordable ? 1 : undefined);
    const singleClick = structuredClone(input);
    singleClick.playerView.runnerNextTurnBasicClicks = 1;
    singleClick.playerView.runnerNextTurnCreditClicks = 0;
    expect(
      prepareDiscardAgendaExposure(singleClick, 1, 5, 0)?.(1).archivesThenHq,
    ).toBeUndefined();
    const stale = structuredClone(input);
    stale.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .corpDiscardHqStrength!.stateVersion--;
    expect(() => buildAiDecisionInputDto(stale)).toThrow(
      "corp_discard_hq_strength_quote_invalid",
    );
    // Controlled continuation, including the optional strength response.
    let turn = next;
    for (let n = 0; n < 2; n++)
      turn = apply(turn, "runner", (a) => a.type === "gain_credit");
    turn = finishRun(
      apply(
        turn,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      ),
    );
    expect(turn.runner.scoreArea.length - next.runner.scoreArea.length).toBe(
      affordable ? 0 : 1,
    );
    turn = toSuccess(
      apply(
        turn,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    turn = applyChoice(turn, "corp", "use");
    for (let n = 0; n < 2; n++)
      turn = apply(turn, "runner", (a) => a.type === "pump_breaker");
    expect(
      getLegalActions(turn, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(affordable);
    if (affordable)
      turn = apply(turn, "runner", (a) => a.type === "break_subroutine");
    turn = toSuccess(turn);
    expect(!!turn.run?.breach).toBe(affordable);
    turn = finishRun(turn);
    expect(turn.runner.credits).toBe(0);
    const replay = replayEvents(
      cleanup,
      turn.eventLog.slice(cleanup.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(turn));
  },
);

it("keeps the same Archives probe across a Runner discard and a Corp turn without Archives changes", () => {
  const { state, builder } = fixture();
  builder
    .withRunnerCredits(18)
    .withRezzedCorpIceOnServer("hq", 703)
    .withRezzedCorpIceOnServer("rd", 704);
  moveCorpCardToArchives(state, 723);
  const hidden = moveCorpCardToArchives(state, 1241, false);
  const runnerInput = (turn: GameState) =>
    buildAiDecisionInput(turn, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot("standard_runner_restwert_express"),
    });
  const first = toRunnerTurnFromCorpMain(state);
  const probe = runnerArchivesSpeculativeProbeDisposition(runnerInput(first));
  expect(probe.admitted).toBe(true);
  // Controlled setup. Only the Runner discards before the next decision.
  const drawn = apply(first, "runner", (a) => a.type === "draw_card");
  const cleanup = apply(drawn, "runner", (a) => a.type === "end_turn");
  const discarded = applyChoice(
    cleanup,
    "runner",
    `card_${drawn.runner.grip[0]}`,
  );
  const corp = apply(discarded, "corp", (a) => a.type === "mandatory_draw");
  const turn = toRunnerTurnFromCorpMain(corp);
  const input = runnerInput(turn);
  expect(turn.corp.archives).toEqual(first.corp.archives);
  expect(turn.runner.heap).toHaveLength(first.runner.heap.length + 1);
  expect(runnerArchivesSpeculativeProbeDisposition(input)).toEqual(probe);
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const archive = input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "archives",
  )!;
  const pressure = plan?.portfolio.find(
    (p) => p.dedupeKey === "central:archives",
  );
  expect(pressure).toMatchObject({
    moduleId: "runner.pressure_central",
    viability: "ready",
  });
  expect(plan?.turnPlanning?.heads).toContainEqual(
    expect.objectContaining({
      rootPlanInstanceId: pressure?.instanceId,
      actionId: archive.actionId,
      witnessValid: true,
    }),
  );
  // Controlled continuation of this admitted candidate. Other plans may win.
  const started = apply(turn, "runner", (a) => a.actionId === archive.actionId);
  expect(started.run?.attackedServerId).toBe("archives");
  const finished = finishRun(started);
  expect(finished.runner.scoreArea).toContain(hidden);
  expect(finished.runner.credits).toBe(turn.runner.credits);
  expect(finished.runner.clicks).toBe(turn.runner.clicks - 1);
  const replay = replayEvents(
    first,
    finished.eventLog.slice(first.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(finished));
});
