import { printedRez } from "../../test-fixtures/printed-card.test-support";
import standardDeckCatalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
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

function deck(id: string): DeckDefinition {
  const entry = standardDeckCatalog.decks.find(
    (entry) => entry.standardDeckId === id,
  )!;
  return {
    id,
    name: entry.name,
    side: entry.side as "runner" | "corp",
    identity: entry.identityCardId,
    cards: entry.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}
function step(state: GameState, matches: (action: LegalAction) => boolean) {
  const action = getLegalActions(state, state.activeSide).find(matches);
  if (!action)
    throw new Error(`missing_boreas_native_action:${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.state;
}

afterEach(resetResidentPlanPortfolioMemory);

it("binds Boreas' first-layer install and actual outermost rez to Defense", () => {
  const corpDeck = deck("standard_proteus_corp_hidden_node_control_2026_05_25");
  corpDeck.id = "boreas-native-corp";
  corpDeck.cards = [...corpDeck.cards, { id: 622, quantity: 1 }];
  const runnerDeck = deck("standard_runner_rd_express_v2");
  runnerDeck.id = "boreas-native-runner";
  runnerDeck.cards = [...runnerDeck.cards, { id: 248, quantity: 1 }];
  const agenda = corpDeck.cards.find(
    (card) => planningCardFactsByDefinitionId(card.id)?.type === "agenda",
  )!;
  let state = createGameAfterSetup({
    matchId: "boreas-native",
    seed: "boreas-native",
    corpDeck,
    runnerDeck,
  });
  state = step(state, (action) => action.type === "mandatory_draw");
  while (state.corp.clicks > 1)
    state = step(state, (action) => action.type === "gain_credit");
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(622)
    .withCorpCardInHq(agenda.id)
    .withCorpCredits(printedRez(622))
    .withRunnerCredits(1)
    .withRunnerProgramInstalled(248);
  state.runner.memoryUsed = 1;
  const ownDeckSnapshot = {
    deckSnapshotId: corpDeck.id,
    side: "corp" as const,
    cards: corpDeck.cards.map((card) => ({
      cardId: card.id,
      quantity: card.quantity,
    })),
  };
  const input = (current: GameState) =>
    buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot,
    });
  const start = structuredClone(state);
  const decisionInput = input(state);
  const decision = chooseAiAction(decisionInput);
  const selected = decisionInput.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(selected.type).toBe("install_card");
  expect(state.cardInstances[selected.source]!.definitionId).toBe(622);
  expect(["hq", "rd"]).toContain(selected.payload?.serverId);
  const assertOwner = (
    currentInput: typeof decisionInput,
    result: typeof decision,
  ) => {
    const plan = result.decisionDebug!.planFirstDecision!;
    expect(
      plan.portfolio.find(
        (entry) => entry.instanceId === plan.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: result.actionId,
      stateVersion: currentInput.playerView.stateVersion,
      stepId: expect.any(String),
    });
    expect(plan.selectedStep.stepId).toBe(plan.route!.stepId);
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
  };
  assertOwner(decisionInput, decision);
  state = step(state, (action) => action.actionId === decision.actionId);
  const fortified = state.corp.servers.find((fort) => fort.id === selected.payload?.serverId)!;
  expect(fortified.ice).toEqual([selected.source]);
  expect(state.cardInstances[selected.source]!.rezzed).toBe(false);
  state = step(state, (action) => action.type === "end_turn");
  state = step(
    state,
    (action) =>
      action.type === "start_run" &&
      action.payload?.serverId === selected.payload?.serverId,
  );
  const rezInput = input(state);
  const rezDecision = chooseAiAction(rezInput);
  const rez = rezInput.legalActions.find(
    (action) => action.actionId === rezDecision.actionId,
  )!;
  expect(rez).toMatchObject({ type: "rez_ice", source: selected.source });
  assertOwner(rezInput, rezDecision);
  const beforeRezCredits = state.corp.credits;
  state = step(state, (action) => action.actionId === rez.actionId);
  expect(state.cardInstances[selected.source]!.rezzed).toBe(true);
  expect(state.corp.credits).toBe(beforeRezCredits - printedRez(622));
  const iceRef = state.cardInstances[selected.source]!.publicInstallation;
  expect(iceRef).toBeDefined();
  expect(iceRef).not.toBe(selected.source);
  const actual = getPlayerView(state, "runner")
    .servers.find((server) => server.id === fortified.id)
    ?.ice.find((ice) => ice.instanceId === iceRef);
  expect(actual).toMatchObject({ instanceId: iceRef, definitionId: 622, rezzed: true });
  if (!actual) throw Error("Missing visible Boreas on the fortified server");
  expect(actual.effectiveRunQuote?.effectiveStrength).toBe(4);
  expect(actual.effectiveRunQuote?.subroutines).toContainEqual(
    expect.objectContaining({ type: "end_the_run" }),
  );
  // Jackhammer starts at strength zero and costs one credit per strength;
  // the actual single credit cannot reach this outermost four-strength wall.
  expect(state.runner.credits).toBe(1);
  expect(getLegalActions(state, "runner").some(
    (action) => action.type === "break_subroutine",
  )).toBe(false);
  const stopped = step(state, (action) => action.type === "continue_run");
  expect(stopped.run).toBeUndefined();
  expect(stopped.runner.credits).toBe(0);
  const replay = replayEvents(start, stopped.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(stopped));
});
