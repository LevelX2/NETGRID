import standardDeckCatalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  allocateCorpCentralDefenseFromAiFacts,
  readCorpCentralAgendaExposure,
} from "./corp-central-defense-facts-adapter";

const tollkeeper = 704;
const securityPays = 690;
const nextBigContract = 688;
const onStandby = 656;
const panorama = 701;
const hqInterface = 341;
const fragmentCatcher = 733;

function deck(name: string, side: DeckDefinition["side"]): DeckDefinition {
  const entry = standardDeckCatalog.decks.find(
    (entry) => entry.name === name && entry.side === side,
  )!;
  return {
    id: entry.standardDeckId,
    name,
    side,
    identity: entry.identityCardId,
    cards: entry.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}

const corpDeck = deck("Auftragstakt", "corp");

function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function offered(
  state: GameState,
  predicate: (action: LegalAction) => boolean,
) {
  const action = getLegalActions(state, state.activeSide).find(predicate);
  if (!action) throw Error(`missing native action at ${state.timingPoint}`);
  return action;
}

function fromDefinition(
  state: GameState,
  action: LegalAction,
  definitionId: number,
) {
  return state.cardInstances[action.source]?.definitionId === definitionId;
}

function prepare(name: string, modifier?: number) {
  const runnerDeck = deck("Drei Karten tief auf Vorschuss", "runner");
  if (modifier === hqInterface)
    runnerDeck.cards = [...runnerDeck.cards, { id: hqInterface, quantity: 1 }];
  let state = createGameAfterSetup({
    matchId: name,
    seed: name,
    corpDeck,
    runnerDeck,
  });
  // Choose only the public opening ingredients. The human hand is not available.
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(tollkeeper)
    .withCorpCardInHq(securityPays)
    .withCorpCardInHq(nextBigContract)
    .withCorpCardInHq(695)
    .withRunnerGripSize(4)
    .withRunnerCardInGrip(modifier ?? fragmentCatcher);
  if (modifier !== undefined)
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(onStandby);
  // Keep the controlled mandatory draws on genuine non-Agenda operations.
  const rd = state.corp.rd;
  const ordinaryDraws = rd
    .filter(
      (id) =>
        state.cardInstances[id]!.definitionId ===
        (modifier === undefined ? 695 : securityPays),
    )
    .slice(0, 2);
  state.corp.rd = [
    ...ordinaryDraws,
    ...rd.filter((id) => !ordinaryDraws.includes(id)),
  ];
  state = apply(
    state,
    offered(state, (a) => a.type === "mandatory_draw"),
  );
  return state;
}

function corpInput(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

function decide(state: GameState) {
  const input = corpInput(state);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug?.planFirstDecision;
  return { input, action, decision, plan };
}

function isIceInstall(action: LegalAction) {
  return action.type === "install_card" && action.payload?.placement === "ice";
}

function assertDefense(
  decision: ReturnType<typeof decide>,
  expectedServer: string,
) {
  const { action, plan, input } = decision;
  expect(
    action,
    JSON.stringify({
      selected: plan?.selectedPlan,
      available: input.legalActions
        .filter(isIceInstall)
        .map((a) => [a.actionId, a.payload?.serverId]),
      dispositions: plan?.dispositions?.filter((x) =>
        input.legalActions.some(
          (a) => x.actionId === a.actionId && isIceInstall(a),
        ),
      ),
    }),
  ).toMatchObject({
    type: "install_card",
    payload: { placement: "ice", serverId: expectedServer },
  });
  expect(
    plan?.portfolio.find((p) => p.instanceId === plan.leafExecutorInstanceId)
      ?.moduleId,
  ).toBe("corp.defend_servers");
  expect(plan?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    stepId: plan?.selectedStep.stepId,
  });
  expect(decision.decision.fallbackUsed).toBe(false);
}

function finishStoppedRun(state: GameState) {
  for (let step = 0; state.run && step < 12; step++) {
    state = apply(
      state,
      offered(
        state,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  }
  expect(state.run).toBeUndefined();
  expect(state.runnerTurnFlags?.successfulRunThisTurn ?? false).toBe(false);
  expect(state.runner.scoreArea).toHaveLength(0);
  return state;
}

function assertReplay(from: GameState, to: GameState) {
  const replay = replayEvents(from, to.eventLog.slice(from.eventLog.length));
  expect(replay.ok, replay.errors?.join(" ")).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(to));
}
afterEach(resetResidentPlanPortfolioMemory);

it("uses the only first-turn ICE on a reachable scoring project before protecting a central", () => {
  let state = prepare("opening-defense-tollkeeper");
  const openingOffers = getLegalActions(state, "corp").filter(isIceInstall);
  expect(openingOffers.map((a) => a.payload?.serverId)).toEqual(
    expect.arrayContaining(["hq", "rd", "new_remote"]),
  );
  expect(new Set(openingOffers.map((a) => a.source)).size).toBe(1);

  const first = decide(state);
  if (first.action.type === "play_operation") {
    expect(fromDefinition(state, first.action, securityPays)).toBe(true);
    state = apply(state, first.action, first.decision.selectedChoices);
  }
  const install =
    first.action.type === "play_operation" ? decide(state) : first;
  assertDefense(install, "new_remote");
  expect(fromDefinition(state, install.action, tollkeeper)).toBe(true);
  state = apply(state, install.action, install.decision.selectedChoices);
  while (state.corp.clicks > 0) {
    const next = decide(state);
    state = apply(state, next.action, next.decision.selectedChoices);
  }
  expect(
    getPlayerView(state, "corp").servers.find((s) => s.id === "r1")?.root,
  ).toContainEqual(expect.objectContaining({ definitionId: nextBigContract }));
  const protectedAgenda = state.corp.servers.find((server) => server.id === "r1")!
    .root.find((id) => state.cardInstances[id]!.definitionId === nextBigContract);
  expect(protectedAgenda).toBeDefined();
  const beforeRun = state;
  state = apply(
    state,
    offered(state, (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(
      state,
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  const rez = decide(state);
  expect(rez.action).toMatchObject({
    type: "rez_ice",
    source: install.action.source,
  });
  state = apply(state, rez.action, rez.decision.selectedChoices);
  state = finishStoppedRun(state);
  expect(state.corp.servers.find((s) => s.id === "r1")?.root).toContain(protectedAgenda);
  state = apply(
    state,
    offered(state, (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(state, (a) => a.type === "mandatory_draw"),
  );
  const isScore = (action: LegalAction) =>
    action.type === "score_agenda" &&
    fromDefinition(state, action, nextBigContract);
  for (
    let advances = 0;
    advances < 3 && !getLegalActions(state, "corp").some(isScore);
    advances++
  ) {
    state = apply(
      state,
      offered(
        state,
        (a) =>
          a.type === "advance_card" &&
          fromDefinition(state, a, nextBigContract),
      ),
    );
  }
  state = apply(state, offered(state, isScore));
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(1);
  expect(state.corp.scoreArea).toContain(protectedAgenda);
  assertReplay(beforeRun, state);
});

it.each([hqInterface, panorama])(
  "protects the HQ Agenda against installed multiaccess source %i",
  (sourceId) => {
    let state = prepare(`opening-defense-multiaccess-${sourceId}`, sourceId);
    state = apply(
      state,
      offered(
        state,
        (a) =>
          a.type === "install_card" &&
          a.payload?.placement === "root" &&
          fromDefinition(state, a, nextBigContract),
      ),
    );
    for (let played = 0; played < 2; played++) {
      state = apply(
        state,
        offered(
          state,
          (a) =>
            a.type === "play_operation" &&
            fromDefinition(state, a, securityPays),
        ),
      );
    }
    state = apply(
      state,
      offered(state, (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(
        state,
        (a) => a.type === "install_card" && fromDefinition(state, a, sourceId),
      ),
    );
    state = apply(
      state,
      offered(state, (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, (a) => a.type === "mandatory_draw"),
    );
    state = apply(
      state,
      offered(
        state,
        (a) =>
          a.type === "play_operation" && fromDefinition(state, a, securityPays),
      ),
    );
    while (state.corp.clicks > 1)
      state = apply(
        state,
        offered(state, (a) => a.type === "gain_credit"),
      );
    const result = decide(state);
    const alternatives = result.input.legalActions.filter(isIceInstall);
    expect(alternatives.map((a) => a.payload?.serverId)).toEqual(
      expect.arrayContaining(["hq", "r1"]),
    );
    expect(new Set(alternatives.map((a) => a.source)).size).toBe(1);
    const allocation = allocateCorpCentralDefenseFromAiFacts({
      input: result.input,
    });
    expect(allocation.status).toBe("known");
    if (allocation.status !== "known") throw new Error(allocation.reason);
    expect(result.input.playerView.own.gripOrHq).toHaveLength(3);
    const proposedIce = alternatives.find(
      (a) => a.payload?.serverId === "hq",
    )!.source;
    expect(
      readCorpCentralAgendaExposure(result.input, "hq", proposedIce),
    ).toEqual({
      expectedPoints: 2,
      maximumPoints: 2,
    });
    assertDefense(result, "hq");
    expect(allocation.evidence.hq).toMatchObject({
      isMultiaccess: true,
      accessibleCardCount: sourceId === hqInterface ? 2 : 3,
    });
    state = apply(state, result.action, result.decision.selectedChoices);
    expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toEqual([
      result.action.source,
    ]);
    const protectedAgenda = state.corp.hq.find(
      (id) => state.cardInstances[id]!.definitionId === onStandby,
    );
    expect(protectedAgenda).toBeDefined();
    const beforeRun = state;
    state = apply(
      state,
      offered(state, (a) => a.type === "end_turn"),
    );
    const attack = offered(
      state,
      (a) =>
        a.payload?.serverId === "hq" &&
        (sourceId === hqInterface
          ? a.type === "start_run"
          : a.type === "activated_card_ability" &&
            fromDefinition(state, a, sourceId)),
    );
    state = apply(state, attack);
    expect(
      getPlayerView(state, "corp").corpCurrentCentralAccessQuote,
    ).toMatchObject({
      serverId: "hq",
      accessCount: sourceId === hqInterface ? 2 : 3,
    });
    const rez = offered(
      state,
      (a) => a.type === "rez_ice" && a.source === result.action.source,
    );
    state = finishStoppedRun(apply(state, rez));
    expect(state.corp.hq).toContain(protectedAgenda);
    assertReplay(beforeRun, state);
  },
);
