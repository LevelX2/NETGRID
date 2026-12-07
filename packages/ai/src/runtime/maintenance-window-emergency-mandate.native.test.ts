import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { input } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  fixture,
  receiveTag,
  apply,
  replay,
} from "../../../../tests/maintenance-window/emergency-mandate/fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("uses the native plan-owned prevention choice and successfully resumes the tag source", () => {
  const before = fixture(2, true);
  let state = receiveTag(before);
  for (let step = 0; state.pendingChoice && step < 3; step++) {
    const i = input(state);
    const decision = chooseAiAction(i);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.engineWindowAction).toBeDefined();
    expect(debug.engineWindowAction?.actionId).toBe(decision.actionId);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice.choiceId,
    });
    expect(decision.selectedChoices?.selectedOptionIds).not.toContain("pass");
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    state = apply(state, action, decision.selectedChoices);
  }
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingTagDamageReactions).toBeUndefined();
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 3);
  expect(state.runner.credits).toBe(25);
  replay(before, state);
});
