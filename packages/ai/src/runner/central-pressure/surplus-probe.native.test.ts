import { applyChoice } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  replayEvents,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function standardDeck(
  side: DeckDefinition["side"],
  id: string,
): DeckDefinition {
  const deck = catalog.decks.find((entry) => entry.standardDeckId === id);
  if (!deck) throw new Error("Missing standard deck " + id);
  return {
    id,
    side,
    name: deck.name,
    identity: deck.identityCardId,
    cards: deck.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}

const runnerDeck = standardDeck("runner", "standard_runner_restwert_express");
const corpDeck = standardDeck("corp", "standard_corp_zoll_oder_zunder");

function apply(state: GameState, action: LegalAction) {
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw new Error(applied.error.message);
  return applied;
}

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}

afterEach(resetResidentPlanPortfolioMemory);

function advance(state: GameState, type: LegalAction["type"]) {
  const action = getLegalActions(state, state.activeSide).find(
    (a) => a.type === type,
  );
  if (!action)
    throw Error(
      "Missing " +
        type +
        " at " +
        state.stateVersion +
        " " +
        state.pendingChoice?.kind,
    );
  return apply(state, action).state;
}

function position(credits: number, stalled = true) {
  let state = createGameAfterSetup({
    seed: "central-surplus",
    rulesFormatId: "revised_constructed",
    runnerDeck,
    corpDeck,
    agendaPointsToWin: 7,
  });
  state = advance(state, "mandatory_draw");
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(4);
  state = advance(state, "end_turn");
  // Controlled previous turn. Two draws distinguish an active hand
  // development turn from one spent entirely on basic credits.
  RealEngineFixtureBuilder.forState(state).withRunnerGripSize(3);
  for (let i = 0; i < 4; i++)
    state = advance(state, !stalled && i < 2 ? "draw_card" : "gain_credit");
  state = advance(
    advance(advance(state, "end_turn"), "mandatory_draw"),
    "end_turn",
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(710)
    .withRunnerProgramInstalled(712)
    .withRunnerProgramInstalled(1225)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(668)
    .withRunnerCardInGrip(1222)
    .withRunnerCardInGrip(1240)
    .withRunnerCardInGrip(1247)
    .withRunnerCardInGrip(1242)
    .withCorpCredits(24)
    .withRunnerCredits(credits)
    .withRezzedCorpIceOnServer("hq", 729)
    .withCorpIceOnServer("hq", 1218)
    .withRezzedCorpIceOnServer("rd", 703)
    .withCorpIceOnServer("rd", 704);
  state.runner.memoryUsed = 3;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}
function decide(state: GameState) {
  const input = inputFor(state);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  if (!action) throw Error("Missing chosen action");
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { action, plan: decision.decisionDebug?.planFirstDecision, decision };
}
it("spends surplus on a fresh central probe after a stalled turn", () => {
  const state = position(28);
  const { action, plan } = decide(state);
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "rd" },
  });
  expect(plan?.selectedPlan).toMatchObject({
    moduleId: "runner.pressure_central",
    evidenceCodes: expect.arrayContaining(["runner_central_surplus_probe"]),
  });
  const hq = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(plan?.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: hq.actionId,
      ownerModuleId: "runner.pressure_central",
    }),
  );
  expect(plan?.selectedStep?.planInstanceId).toBe(
    plan?.selectedPlan?.instanceId,
  );
  let current = apply(state, action).state;
  let access = false,
    paid = false;
  for (let n = 0; n < 24 && current.run && !access; n++) {
    if (current.activeSide === "corp") {
      current = current.pendingChoice
        ? applyChoice(current, "corp", "use")
        : advance(current, "decline_rez");
      continue;
    }
    const selected = decide(current);
    const before = current.runner.credits;
    const applied = applyAction(current, {
      matchId: current.matchId,
      side: "runner",
      actionId: selected.action.actionId,
      clientKnownStateVersion: current.stateVersion,
      ...(selected.decision.selectedChoices
        ? { selectedChoices: selected.decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    current = applied.state;
    if (selected.action.type === "break_subroutine") {
      expect(selected.plan?.selectedPlan?.moduleId).toBe(
        "runner.convert_run_window",
      );
      paid ||= current.runner.credits < before;
    }
    access = selected.action.type === "access_card";
  }
  expect({ paid, access }).toEqual({ paid: true, access: true });
  // In this fixture the Corp boosts the known ICE but declines the other rez.
  expect(current.runner.credits).toBe(state.runner.credits - 5);
  expect(validateGameState(current).ok).toBe(true);
  const replay = replayEvents(
    state,
    current.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(current));
});

it.each([
  [28, false],
  [16, true],
] as const)(
  "keeps ordinary probe limits with credits %i and stalled turn %s",
  (credits, stalled) => {
    const state = position(credits, stalled);
    const rd = getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!;
    expect(rd).toBeDefined();
    const { action, plan } = decide(state);
    expect(action.actionId).not.toBe(rd.actionId);
    expect(plan?.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: rd.actionId,
        ownerModuleId: "runner.pressure_central",
      }),
    );
  },
);
