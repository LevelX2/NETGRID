import { afterEach, expect, it } from "vitest";
import { PlanResolutionFailure } from "../../../packages/ai/src/plans/plan-resolution-failure";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { input } from "../repair-reactive-group/ai-fixture";
import {
  fixture,
  encounter,
  threaten,
  apply,
  offer,
  assertReplay,
} from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("rejects a missing source quote on the actual Engine prevention offer", () => {
  const f = fixture([712, 686]);
  const i = input(threaten(encounter(f), f.installed[686]![0]!));
  for (const option of i.playerView.pendingChoice!.options)
    if (option.metadata?.preventionSourceIndex !== undefined)
      delete option.metadata.preventionSourceIndex;
  expect(() => chooseAiAction(i)).toThrow(PlanResolutionFailure);
});
it.each(["pool", "hosted", "bank"] as const)(
  "resolves native source and target decisions in the same Run plan (payment: %s)",
  (payment) => {
    const f = fixture(
        payment === "bank"
          ? [712, 712, 686, 191]
          : payment === "hosted"
            ? [668, 712, 712, 686]
            : [712, 712, 686],
      ),
      target = f.installed[686]![0]!;
    if (payment !== "pool") f.state.runner.credits = 1;
    const before = structuredClone(f.state);
    let state = threaten(encounter(f), target);
    let plan: string | undefined;
    let source: string | undefined;
    for (let step = 0; step < 2; step++) {
      const i = input(state);
      const d = chooseAiAction(i);
      const debug = d.decisionDebug!.planFirstDecision!;
      expect(d.fallbackUsed).toBe(false);
      expect(d.timeoutUsed).toBe(false);
      expect(debug.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(debug.selectedStep?.stepId).toBeTruthy();
      expect(debug.route?.actionId).toBe(d.actionId);
      if (step === 0) {
        plan = debug.selectedPlan!.instanceId;
        const selectedOptionIds = d.selectedChoices?.selectedOptionIds;
        source = i.playerView.pendingChoice!.options.find(
          (option) =>
            Array.isArray(selectedOptionIds) &&
            option.id === selectedOptionIds[0],
        )?.metadata?.sourceCardInstanceId;
        expect(f.installed[712]).toContain(source);
      } else expect(debug.selectedPlan!.instanceId).toBe(plan);
      expect(d.selectedChoices).toBeDefined();
      state = apply(
        state,
        offer(
          state,
          "runner",
          "resolve_choice",
          (a) => a.actionId === d.actionId,
        ),
        d.selectedChoices,
      );
    }
    if (payment === "bank") {
      expect(state.runnerCostPenaltySupportWindow).toBeDefined();
      for (
        let step = 0;
        step < 3 && state.runnerCostPenaltySupportWindow;
        step++
      ) {
        const i = input(state),
          d = chooseAiAction(i);
        expect(d.fallbackUsed).toBe(false);
        expect(d.timeoutUsed).toBe(false);
        const action = i.legalActions.find((a) => a.actionId === d.actionId)!;
        expect(
          d.decisionDebug!.planFirstDecision!.executionOrigin
            .leafPlanInstanceId,
        ).toBe(plan);
        if (action.type === "resolve_choice")
          expect(d.selectedChoices).toMatchObject({
            selectedOptionIds: [target],
          });
        expect(
          d.decisionDebug!.planFirstDecision!.route?.actionId ??
            d.decisionDebug!.planFirstDecision!.engineWindowAction?.actionId,
        ).toBe(d.actionId);
        state = apply(state, action, d.selectedChoices);
      }
      expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    }
    expect(state.cardInstances[source!]!.maintenance).toBe(true);
    expect(state.runner.rig.programs).toContain(target);
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(before, state);
  },
);
