import { afterEach, expect, it } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  fixture,
  declineProgramProtection,
  apply,
} from "./corp-access-installed-trash-choice.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { ice: 444, expected: 710, description: "Wall" },
  { ice: 464, expected: 711, description: "Code Gate" },
])(
  "trashes the sole affordable $description answer before a more expensive unrelated breaker",
  ({ ice, expected }) => {
    const f = fixture({ ice });
    const beforeHash = hashState(f.state);
    const decision = chooseAiAction(f.input);
    const target = f.installed.find((c) => c.definitionId === expected)!;
    const option = f.input.playerView.pendingChoice!.options.find(
      (o) => o.value === f.state.cardInstances[target.instanceId]!.publicInstallation,
    )!;
    expect(JSON.stringify(f.input)).not.toContain(target.instanceId);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: f.state.pendingChoice!.choiceId,
      selectedOptionIds: [option.id],
    });
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(hashState(f.state)).toBe(beforeHash);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    const action = f.input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const after = declineProgramProtection(
      apply(f.state, action, decision.selectedChoices),
    );
    expect(after.runner.heap).toContain(target.instanceId);
    const replay = replayEvents(
      f.before,
      after.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);

it.each([
  { backup: true, description: "another active copy preserves coverage" },
  { credits: 0, description: "the visible path is already unaffordable" },
])("retains ordinary target valuation when $description", (options) => {
  const f = fixture(options);
  const decision = chooseAiAction(f.input);
  const target = f.installed.find((c) => c.definitionId === 712)!;
  const option = f.input.playerView.pendingChoice!.options.find(
    (o) => o.value === f.state.cardInstances[target.instanceId]!.publicInstallation,
  )!;
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([option.id]);
});
