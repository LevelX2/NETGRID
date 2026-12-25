import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  buildAiDecisionInput,
  chooseAiAction,
  releaseAiMatchRuntime,
} from "../../index";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";

let matchId: string | undefined;
afterEach(() => {
  if (matchId) releaseAiMatchRuntime(matchId);
});

it("uses the native Run-window owner to remove a profitable Corp action economy with five credits", () => {
  const deck = (id: string) => {
    const source = catalog.decks.find((deck) => deck.standardDeckId === id)!;
    return {
      id,
      side: source.side as "runner" | "corp",
      name: source.name,
      identity: source.identityCardId,
      cards: source.cards.map((card) => ({
        id: card.cardId,
        quantity: card.quantity,
      })),
    };
  };
  const runnerDeck = deck("standard_runner_mobile_werkstatt");
  let state = createGameAfterSetup({
    seed: "native-action-economy-trash",
    runnerDeck,
    corpDeck: deck("standard_corp_geplanter_verschleiss"),
  });
  matchId = state.matchId;
  const step = (side: "corp" | "runner", actionId: string) => {
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    return result.event;
  };
  step(
    "corp",
    getLegalActions(state, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!.actionId,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(671)
    .withRunnerCredits(5);
  state.corp.clicks = 0;
  step(
    "corp",
    getLegalActions(state, "corp").find((action) => action.type === "end_turn")!
      .actionId,
  );
  step(
    "runner",
    getLegalActions(state, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    )!.actionId,
  );
  const access = getLegalActions(state, "runner").find(action => action.type === "access_card");
  if (!access) throw new Error(`Missing native access at ${state.timingPoint}`);
  step("runner", access.actionId);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  const trash = input.legalActions.find(
    (action) => action.type === "trash_accessed_card",
  )!;
  expect(input.playerView.own.credits).toBe(5);
  expect(trash.costs).toEqual(
    expect.arrayContaining([expect.objectContaining({ credits: 3 })]),
  );
  const before = hashState(state);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(trash.actionId);
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.convert_run_window" },
    route: { actionId: trash.actionId, stateVersion: state.stateVersion },
  });
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(hashState(state)).toBe(before);
  if (!decision.actionId)
    throw new Error("Expected a concrete native trash action");
  const prior = state;
  const accessed = prior.run?.accessedCardId;
  expect(accessed).toBeDefined();
  expect(prior.corp.hq).toEqual([accessed]);
  expect(prior.cardInstances[accessed!]!.definitionId).toBe(671);
  expect(trash.source).toBe("current-access");
  const breach = prior.run?.breach;
  expect(breach?.queue[breach.currentIndex]).toMatchObject({
    cardInstanceId: accessed, serverId: "hq", zone: "hq", status: "accessed",
  });
  const event = step("runner", decision.actionId);
  expect(state.runner.credits).toBe(2);
  expect(state.corp.hq).toEqual([]);
  expect(state.corp.archives).toContain(accessed);
  const replay = replayEvents(prior, [event]);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
