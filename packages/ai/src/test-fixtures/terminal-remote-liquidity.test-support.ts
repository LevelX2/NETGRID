import type { AiDecision, AiDecisionInput } from "@netgrid/shared";
import { expect } from "vitest";
import type { RunnerRunTargetEvaluation } from "../runner-run-target-evaluation";
import type { EconomyState } from "../runner/economy/economy-types";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";

/** Assert the current bounded cash preparation, not a fictional hidden ICE price.
 * The caller obtains the target from today's shared evaluator. */
export function expectBoundTerminalCashPreparation(
  input: AiDecisionInput,
  decision: AiDecision,
  target: RunnerRunTargetEvaluation,
) {
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(target).toMatchObject({
    pathPassability: "reachable",
    fundingNeed: { reason: "none", routeFundingGap: 0, postRunFloorGap: 0 },
    routeQuote: { reachability: "conditional_access" },
    prerunReserveQuote: {
      riskTolerance: "terminal_remote_last_chance",
      requiredCredits: 0,
      creditGap: 0,
    },
  });
  expect(target.routeQuote!.unknownIceCount).toBeGreaterThan(0);
  expect(input.playerView.own.clicks).toBeGreaterThan(1);
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  );
  expect(action).toMatchObject({
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  if (action!.type !== "gain_credit") {
    expect(action).toMatchObject({
      type: "activated_card_ability",
      runnerDrawTaxQuote: {
        complete: true,
        creditsBeforeAction: input.playerView.own.credits,
        projectedTagsAdded: 0,
      },
    });
    const quote = action!.runnerDrawTaxQuote!;
    if (!quote.complete) throw Error("Missing exact current income quote");
    expect(quote.creditsAfterResourceEffectsAndTaxes).toBeGreaterThan(
      input.playerView.own.credits,
    );
  }
  expect(action!.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(
    1,
  );
  expect(
    action!.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
  ).toBe(0);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find(
    (instance) => instance.instanceId === plan.rootPlanInstanceId,
  )!;
  const executor = portfolio.instances.find(
    (instance) => instance.instanceId === plan.leafExecutorInstanceId,
  )!;
  expect(root).toMatchObject({
    moduleId: "runner.contest_remote",
    target: { kind: "server", id: target.targetServerId },
  });
  expect(executor).toMatchObject({
    moduleId: "runner.economy",
    parentInstanceId: root.instanceId,
  });
  const state = executor.moduleState as EconomyState;
  if (state.kind !== "economy" || state.need.kind !== "parent_plan_support")
    throw Error("Missing the bound current terminal cash-preparation need");
  const need = state.need;
  expect(need).toMatchObject({
    parentPlanInstanceId: root.instanceId,
    driver: {
      kind: "contest",
      targetId: target.targetServerId,
      reasonCode: "terminal_remote_uncertain_path_liquidity",
    },
    currentCreditsAtRevalidation: input.playerView.own.credits,
    revalidation: {
      stateVersion: input.playerView.stateVersion,
      status: "material_parent_open",
    },
    routeAssessment: {
      firstStepActionId: action!.actionId,
      status: "covered_guaranteed",
      projectedGap: 0,
    },
  });
  expect(need.gap).toBeGreaterThan(0);
  expect(need.gap).toBe(need.targetCredits - input.playerView.own.credits);
  expect(need.targetCredits).toBeLessThanOrEqual(
    input.playerView.own.credits + input.playerView.own.clicks - 1,
  );
  expect(need.routeAssessment!.totalClickCost).toBeLessThanOrEqual(
    input.playerView.own.clicks - 1,
  );
  expect(plan.route).toMatchObject({
    actionId: action!.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: executor.instanceId,
    stepId: plan.selectedStep!.stepId,
  });
  return { action: action!, root, executor, need };
}
