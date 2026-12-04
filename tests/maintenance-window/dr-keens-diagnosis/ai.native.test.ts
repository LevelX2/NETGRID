import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { hashState } from "../../../packages/engine/src/index";
import { apply, assertReplay, fixture, runnerDeck } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the continuously boosted strength in a real native run-window decision and applies it", () => {
  const f = fixture({ strain: 1 });
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const before = hashState(f.state);
  const decision = chooseAiAction(input);
  expect(hashState(f.state)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({ type: "break_subroutine", source: f.breaker });
  expect(action.subroutineIndexes).toEqual([0, 1]);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.selectedPlan?.instanceId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const after = apply(f.state, action, decision.selectedChoices);
  expect(after.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  expect(after.runner.credits).toBe(f.state.runner.credits - 1);
  assertReplay(f.before, after);
});
