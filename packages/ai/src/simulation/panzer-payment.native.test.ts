import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { prefix30 } from "./panzer-30.test-support";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it.each([7, 8])(
  "separates the reserve for each legal payment of the same breaker at %i credits",
  (credits) => {
    const state = panzerPosition(prefix30, 249, "4d8baf54");
    state.runner.credits = credits;
    const { input, plan, action, after } = panzerDecision(state, "runner");
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 285,
    )!.instanceId;
    const payments = input.legalActions.filter(
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    );
    expect(
      payments.map((a) => a.payload?.runnerInstallPaymentHostedCredits).sort(),
    ).toEqual([0, 1, 2]);
    for (const a of payments) {
      const reason = plan.dispositions?.find((d) => d.actionId === a.actionId);
      if (credits === 7 && a.payload?.runnerInstallPaymentHostedCredits === 0) {
        expect(reason).toMatchObject({
          ownerModuleId: "runner.rig_and_coverage",
          evidenceCode: "runner_coverage_install_below_credit_reserve",
        });
      } else expect(reason).toBeUndefined();
    }
    expect(creditSource(after)).toEqual(creditSource(state));
    expect(action.type).toBe("draw_card");
    expect(plan.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
    expect(after.runner.credits).toBe(credits);
    expect(after.runner.grip).toHaveLength(state.runner.grip.length + 1);
  },
);

function creditSource(state: ReturnType<typeof panzerPosition>) {
  return state.cardInstances[
    state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 287,
    )!
  ]!.counters;
}
