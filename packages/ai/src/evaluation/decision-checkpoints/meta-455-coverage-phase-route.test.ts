import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r12-g34-d15.json";
import setupCheckpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r12-control-d8.json";
import { runnerHandPlanPosition } from "./runner-hand-plan-position.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it("leaves competing draw events with their development owner before search setup", () => {
  const input = currentRunnerResourceModel(
    structuredClone(
      setupCheckpoint.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities,
  );
  const runtime = structuredClone(
    setupCheckpoint.runtime,
  ) as unknown as AiRuntimeCheckpointV1;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    runtime.residentPlanPortfolio!,
  );
  const result = chooseAiAction(input);
  expect(
    input.legalActions.some((action) => action.actionId === result.actionId),
  ).toBe(true);
  expect(result.fallbackUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const draw = input.legalActions.find(action => action.type === "play_event" && action.source === "czt");
  expect(draw).toBeDefined();
  expect(portfolio.instances).toContainEqual(expect.objectContaining({
    moduleId: "runner.develop_board_and_hand",
    moduleState: expect.objectContaining({
      signal: expect.objectContaining({ actionIds: expect.arrayContaining([draw!.actionId]) }),
    }),
  }));
});

it("keeps the current Wall search on its exact search route when draw events compete", () => {
  const { state, input } = runnerHandPlanPosition(
    structuredClone(
      checkpoint.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities,
  );
  resetResidentPlanPortfolioMemory();
  const search = input.legalActions.find(
    (action) =>
      action.payload?.cardImplementationEffectKind === "search_stack_to_grip",
  )!;
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(search.actionId);
  expect(result.fallbackUsed).toBe(false);
  const plan = result.decisionDebug?.planFirstDecision;
  expect(plan?.route).toMatchObject({
    actionId: search.actionId,
    capabilityId: "search_answer_breaker_wall",
    stateVersion: input.playerView.stateVersion,
  });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (entry) => entry.instanceId === portfolio.executorInstanceId,
  )!;
  expect(executor.moduleId).toBe("runner.rig_and_coverage");
  const wallTargets = input.ownDeckCapabilities!.runner!.breakerInventory
    .filter(card => (card.coverage.includes("wall") || card.coverage.includes("universal")) &&
      state.runner.stack.some(id => state.cardInstances[id]?.definitionId === card.cardId))
    .map(card => card.cardId);
  const gap = (executor.moduleState as { gap: { directSearchChoiceBindings: Array<{ actionId: string; targetDefinitionId: number }> } }).gap;
  const boundTargets = gap.directSearchChoiceBindings.filter(binding => binding.actionId === search.actionId);
  expect(boundTargets.some(binding => wallTargets.includes(binding.targetDefinitionId))).toBe(true);
  expect(executor.moduleState).toMatchObject({
    phase: "search_answer",
    selectedSearchActionId: search.actionId,
    selectedSearchStateVersion: input.playerView.stateVersion,
    gap: {
      requiredRole: "breaker_wall",

    },
  });
});
