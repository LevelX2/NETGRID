import { afterEach, expect, it } from "vitest";
import {
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  apply,
  fixture,
  runnerDeck,
  resolveEncounter,
  assertReplay,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the native Run-Window plan to break the barrier with the last credit and applies the offered action", () => {
  const f = fixture(1, true);
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    decisionId: "tollkeeper-run-window",
    actionNumber: f.state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  const inputBefore = structuredClone(input);
  const stateHash = hashState(f.state);
  const decision = chooseAiAction(input);
  expect(input).toEqual(inputBefore);
  expect(hashState(f.state)).toBe(stateHash);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("break_subroutine");
  expect(action.payload?.subroutineIndex).toBe(1);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const broken = apply(f.state, action, decision.selectedChoices);
  expect(broken.run?.brokenSubroutineIndexes).toEqual([1]);
  expect(broken.runner.credits).toBe(0);
  const state = resolveEncounter(broken);
  expect(state.run).toBeDefined();
  expect(state.runner.credits).toBe(0);
  expect(validateGameState(state).ok).toBe(true);
  assertReplay(f.before, state);
});
