import {
  printedGain,
  printedPlay,
} from "../test-fixtures/printed-card.test-support";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  CARD,
  fixture,
  play,
  runnerDeck,
} from "../../../../tests/maintenance-window/just-a-small-favor/fixture";
import { moveRunnerCardToGrip } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

beforeEach(resetResidentPlanPortfolioMemory);

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `small-favor-${state.stateVersion}`,
    profileId: "small-favor",
    ownDeckSnapshot: {
      deckSnapshotId: "small-favor",
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  expect(JSON.stringify(input)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.stateVersion).toBe(state.stateVersion);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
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
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { state: result.state, input, decision, action };
}

it("plays the zero-credit economy/draw Prep through its native development owner", () => {
  const { state } = fixture();
  state.normalMaintenanceThisTurn = {
    turnSerial: state.turnSerial!,
    controllers: ["runner"],
  };
  state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  moveRunnerCardToGrip(state, 226);
  moveRunnerCardToGrip(state, 228);
  const result = decide(state);
  expect(result.action.type).toBe("play_event");
  expect(state.cardInstances[result.action.source]!.definitionId).toBe(CARD);
  expect(result.decision.reasonCode).toBe(
    "plan_first.runner.develop_board_and_hand",
  );
  expect(
    result.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  expect(result.state.runner.credits).toBe(
    state.runner.credits - printedPlay(CARD) + printedGain(CARD),
  );
  expect(result.state.runner.clicks).toBe(state.runner.clicks - 1);
  expect(result.state.runner.grip).toHaveLength(state.runner.grip.length);
});

it("resolves the actual draw-tax Choice natively with the credits just gained", () => {
  const { state, sources } = fixture({ drawTax: true, clicks: 1 });
  const pending = play(state, sources[0]!);
  expect(pending.pendingChoice?.presentationKey).toBe("runner_draw_tax");
  const result = decide(pending);
  expect(result.action.type).toBe("resolve_choice");
  expect(result.decision.reasonCode).toBe("plan_first.engine_window");
  expect(result.decision.decisionDebug?.planFirstDecision).toMatchObject({
    leafExecutorInstanceId: "rules.window_resolution",
    engineWindowAction: {
      actionId: result.action.actionId,
      actionType: "resolve_choice",
    },
  });
  expect(result.decision.selectedChoices).toMatchObject({
    choiceId: pending.pendingChoice!.choiceId,
    selectedOptionIds: ["pay_credit"],
  });
  expect(result.state.runner.credits).toBe(
    state.runner.credits - printedPlay(CARD) + printedGain(CARD) - 1,
  );
  expect(result.state.runner.tags).toBe(0);
  expect(result.state.runner.grip).toHaveLength(state.runner.grip.length);
  expect(result.state.pendingChoice).toBeUndefined();
  expect(result.state.runnerDrawSequence).toBeUndefined();
});
