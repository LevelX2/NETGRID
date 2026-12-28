import { afterEach, expect, it } from "vitest";
import { applyAction, createGameAfterSetup } from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function deck(id: string, side: DeckDefinition["side"]): DeckDefinition {
  const entry = catalog.decks.find(
    (candidate) => candidate.standardDeckId === id,
  );
  if (!entry || entry.side !== side) throw new Error("Missing deck " + id);
  return {
    id,
    side,
    name: entry.name,
    identity: entry.identityCardId,
    cards: entry.cards.map(({ cardId, quantity }) => ({
      id: cardId,
      quantity,
    })),
  };
}

const runnerDeck = deck("standard_runner_inside_forgery_loop", "runner");
const corpDeck = deck("standard_corp_mp6g9eku", "corp");
const ownDeckSnapshot = {
  deckSnapshotId: runnerDeck.id,
  side: "runner" as const,
  cards: runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};
const inputFor = (state: GameState) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot,
  });
const decide = (input: ReturnType<typeof inputFor>) =>
  chooseAiAction(input, { persistTacticalPlanMemory: true });

afterEach(resetResidentPlanPortfolioMemory);

function position(credits = 7): GameState {
  const state = createGameAfterSetup({
    seed: "terminal-single-ice-search",
    agendaPointsToWin: 7,
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(credits)
    .withRunnerClicks(2)
    .withCorpCredits(5)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(347)
    .withRunnerCardInGrip(345)
    .withRunnerCardInGrip(240)
    .withRunnerCardInGrip(320)
    .withRunnerCardInGrip(357)
    .withRunnerCardInGrip(311)
    .withRunnerCardInGrip(307)
    .withRunnerProgramInstalled(228)
    .withCorpRemoteRoot("r1", 420, 2)
    .withRezzedCorpIceOnServer("r1", 491);
  for (const definitionId of [432, 415]) {
    const id = [...state.corp.hq, ...state.corp.rd].find(
      (candidate) =>
        state.cardInstances[candidate]?.definitionId === definitionId,
    )!;
    state.corp.hq = state.corp.hq.filter((candidate) => candidate !== id);
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "scoreArea" },
    });
  }
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  return state;
}

function apply(
  state: GameState,
  decision: ReturnType<typeof decide>,
): GameState {
  if (!decision.actionId) throw new Error("Missing current legal action");
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    clientKnownStateVersion: state.stateVersion,
    actionId: decision.actionId,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  return applied.state;
}

it("binds the legal search, its own Stack option and the fresh Remote bypass in the two-action scoring window", () => {
  let state = position();
  const initial = inputFor(state);
  const search = initial.legalActions.find(
    (action) =>
      action.payload?.cardImplementationAbilityKey ===
      "abilities_on_play_search_stack_to_grip",
  )!;
  expect(initial.playerView.opponent.agendaPoints).toBe(5);
  const searchDecision = decide(initial);
  expect(searchDecision).toMatchObject({
    actionId: search.actionId,
    fallbackUsed: false,
    decisionDebug: {
      planFirstDecision: {
        selectedPlan: { moduleId: "runner.contest_remote" },
      },
    },
  });
  state = apply(state, searchDecision);
  const selection = inputFor(state);
  const choice = selection.playerView.pendingChoice!;
  const resolve = decide(selection);
  expect(resolve.selectedChoices?.choiceId).toBe(choice.choiceId);
  const afterPlay = {
    credits: state.runner.credits,
    clicks: state.runner.clicks,
  };
  const selectedOptionId = (
    resolve.selectedChoices?.selectedOptionIds as string[]
  )[0];
  expect(
    choice.options.find((option) => option.id === selectedOptionId)?.card
      ?.definitionId,
  ).toBe(306);
  state = apply(state, resolve);
  const afterSearch = inputFor(state);
  expect(state.runner).toMatchObject(afterPlay);
  const run = decide(afterSearch);
  expect(
    afterSearch.legalActions.find((action) => action.actionId === run.actionId),
  ).toMatchObject({
    type: "play_event",
    payload: { serverId: "r1", bypassFirstIce: true },
  });
  expect(afterSearch.playerView.own.clicks).toBe(1);
  state = apply(state, run);
  expect(state.run?.attackedServerId).toBe("r1");
  expect(state.runner.credits).toBe(2);
});

it.each([
  "one credit short",
  "second ice",
  "all copies out of the stack",
] as const)("does not attach the bounded search with %s", (boundary) => {
  const state = position(boundary === "one credit short" ? 4 : 7);
  if (boundary === "second ice") {
    RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
      "r1",
      449,
    );
  }
  if (boundary === "all copies out of the stack") {
    const exhausted = state.runner.stack.filter(
      (id) => state.cardInstances[id]?.definitionId === 306,
    );
    state.runner.stack = state.runner.stack.filter(
      (id) => !exhausted.includes(id),
    );
    for (const id of exhausted) {
      state.runner.heap.push(id);
      Object.assign(state.cardInstances[id]!, {
        faceup: true,
        zone: { side: "runner", zone: "heap" },
      });
    }
  }
  const input = inputFor(state);
  const decision = decide(input);
  const action = input.legalActions.find(
    (entry) => entry.actionId === decision.actionId,
  );
  expect(action).toBeDefined();
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    action?.payload?.cardImplementationAbilityKey ===
      "abilities_on_play_search_stack_to_grip" &&
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId ===
        "runner.contest_remote",
  ).toBe(false);
});
