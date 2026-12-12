import { planInstanceIdForProposal } from "../plans/plan-instance";
import { expect } from "vitest";
import type { AiDecision, AiDecisionInput } from "@netgrid/shared";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";

// Specify the expected owner independently of the production proposal.
export const expectedRunnerDefenseId = planInstanceIdForProposal({
  moduleId: "runner.defense_and_recovery",
  dedupeKey: "runner",
});

/** Assert the current execution's semantic owner and exact live bindings. */
export function expectCurrentPlanBinding(
  input: AiDecisionInput,
  decision: AiDecision,
  expected: {
    root: string;
    executor?: string;
    target?: { kind: string; id: string };
  },
) {
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const plan = decision.decisionDebug!.planFirstDecision!;
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === plan.rootPlanInstanceId,
  )!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === plan.leafExecutorInstanceId,
  )!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(root).toMatchObject({
    moduleId: expected.root,
    ...(expected.target ? { target: expected.target } : {}),
  });
  expect(executor).toBeDefined();
  if (expected.executor) expect(executor.moduleId).toBe(expected.executor);
  expect(action).toMatchObject({
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  expect(plan.selectedStep!.planInstanceId).toBe(executor.instanceId);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: executor.instanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const ancestry = new Set<string>();
  let ancestor = executor;
  while (ancestor.instanceId !== root.instanceId) {
    if (ancestry.has(ancestor.instanceId))
      throw Error("Current plan ancestry contains a cycle");
    ancestry.add(ancestor.instanceId);
    expect(ancestor.parentInstanceId).toBeDefined();
    const parent = portfolio.instances.find(
      (p) => p.instanceId === ancestor.parentInstanceId,
    );
    expect(parent).toBeDefined();
    ancestor = parent!;
  }
  return { root, executor, action, plan, portfolio };
}
