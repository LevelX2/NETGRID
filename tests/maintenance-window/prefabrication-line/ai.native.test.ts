import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { getLegalActions } from "../../../packages/engine/src/index";
import { fixture, advance, apply, nativeInput, AGENDA, BANK } from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [AGENDA, "corp.score_agenda"],
  [BANK, "corp.economy"],
  [560, "corp.ambush_and_bluff"],
] as const)(
  "resolves each actual Engine payment for target %i through %s",
  (targetId, owner) => {
    const f = fixture(2, targetId);
    let state = advance(f.state, f.target);
    let executorId: string | undefined;
    while (state.pendingChoice) {
      const input = nativeInput(state, "corp");
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = getLegalActions(state, "corp").find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.type).toBe("resolve_choice");
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.moduleId).toBe(owner);
      if (executorId) expect(executor.instanceId).toBe(executorId);
      executorId = executor.instanceId;
      expect(executor.moduleState).toMatchObject({
        signal: {
          normalAdvanceChoice: {
            actionId: action.actionId,
            choiceId: state.pendingChoice.choiceId,
            stateVersion: state.stateVersion,
            targetCardId: f.target,
            selectedOptionId: "pay",
          },
        },
      });
      state = apply(state, action, decision.selectedChoices);
    }
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(3);
    expect(state.corp.credits).toBe(7);
  },
);
it("binds an explicit decline when the Engine cannot fund the bonus", () => {
  const f = fixture(1);
  f.state.corp.credits = 1;
  const state = advance(f.state, f.target);
  const input = nativeInput(state, "corp");
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const result = apply(state, action, decision.selectedChoices);
  expect(result.pendingChoice).toBeUndefined();
  expect(result.cardInstances[f.target]!.advancementCounters).toBe(1);
  expect(result.corp.credits).toBe(0);
  expect(decision.selectedChoices).toMatchObject({
    selectedOptionIds: ["decline"],
  });
});
