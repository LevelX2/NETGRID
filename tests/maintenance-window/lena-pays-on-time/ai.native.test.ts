import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { selectedRunnerStartOfTurnOrderChoiceOptionId } from "../../../packages/ai/src/runtime/runner-start-of-turn-order-choice";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { CARD, CLIENTS, paidTurn, runnerDeck, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [CARD, CLIENTS],
])("natively resolves the offered Runner income order for %j", (...ids) => {
  const f = paidTurn(ids);
  const state = f.state;
  expect(state.pendingChoice?.source).toMatch(/^runner_start.order:/);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: "lena-income-order",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const unchanged = structuredClone(input);
  const decision = chooseAiAction(input);
  expect(input).toEqual(unchanged);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("resolve_choice");
  const choice = input.playerView.pendingChoice!;
  expect(
    selectedRunnerStartOfTurnOrderChoiceOptionId(
      input,
      action,
      { ...choice, stateVersion: choice.stateVersion - 1 },
      choice.options,
    ),
  ).toBeUndefined();
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedStep.planInstanceId).toBe("rules.window_resolution");
  expect(plan.leafExecutorInstanceId).toBe("rules.window_resolution");
  expect(plan.selectedStep.stepId).toBe(
    state.timingPoint + ":" + state.stateVersion,
  );
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  expect(plan.executionOrigin).toMatchObject({
    leafPlanInstanceId: plan.leafExecutorInstanceId,
    side: "runner",
    stateVersion: state.stateVersion,
  });
  expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
  const selectedIds = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(selectedIds) || selectedIds.length !== 1)
    throw Error("Expected one native option");
  expect(choice.options.map((o) => o.id)).toContain(selectedIds[0]);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(result.state.pendingChoice).toBeUndefined();
  expect(result.state.runner.credits).toBe(state.runner.credits + 2);
  assertReplay(f.before, result.state);
  expect(AI_HINTS_BY_CARD.get(CARD)).toMatchObject({
    aiSupportStatus: "ai_supported",
    effects: expect.arrayContaining([
      expect.objectContaining({
        kind: "counter_economy",
        economyMode: "bank_cashout",
        resource: "credits",
        timing: "start_of_turn",
        amount: 1,
      }),
    ]),
    conditions: expect.arrayContaining([
      { kind: "requires_start_of_turn" },
      { kind: "requires_credit_pool" },
    ]),
  });
});
