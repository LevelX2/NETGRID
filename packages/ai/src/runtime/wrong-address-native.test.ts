import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  WRONG_ADDRESS,
  wrongAddressRunnerWindow,
} from "../../../engine/src/test-fixtures/wrong-address-fixture";
import {
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardToGrip,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

beforeEach(resetResidentPlanPortfolioMemory);

it("uses the existing native Runner plan to play the fully funded transfer and applies it", () => {
  const state = wrongAddressRunnerWindow(2);
  // Known breaker development and a paid run lock need credits; five cards
  // preserve the normal hand buffer when the Prep is consumed.
  state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  moveRunnerCardToGrip(state, 226);
  moveRunnerCardToGrip(state, 228);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: "wrong-address-native",
    profileId: "wrong-address",
    ownDeckSnapshot: {
      deckSnapshotId: "wrong-address",
      side: "runner",
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards,
        { id: WRONG_ADDRESS, quantity: 3 },
      ].map((card) => ({ cardId: card.id, quantity: card.quantity })),
    },
  });
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("play_event");
  expect(state.cardInstances[action.source]!.definitionId).toBe(WRONG_ADDRESS);
  expect(decision.fallbackUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input);
  expect(
    portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  expect(decision.reasonCode).toBe("plan_first.runner.develop_board_and_hand");
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    capabilityId: "develop_693",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  expect(JSON.stringify(input)).toBe(before);
  expect(JSON.stringify(input)).not.toContain("Boreas");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  expect([result.state.corp.credits, result.state.runner.credits]).toEqual([
    0, 2,
  ]);
  expect(result.state.pendingChoice).toBeUndefined();
  expect(
    getLegalActions(result.state, "runner").some(
      (a) => a.type === "play_event",
    ),
  ).toBe(false);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});
