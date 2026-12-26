import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-471-r3-g5-d135.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreResidentPlanPortfolioMemorySnapshot } from "../../plans/resident-plan-portfolio-memory";
import { restoreStrategicIntentMemorySnapshot } from "../../strategic-intent-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { StrategicIntentMemorySnapshot } from "../../strategic-intent-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { selectedBoundRunnerCoverageMultiSearchChoiceOptionIds } from "../../runner/rig-coverage/coverage-multi-search-choice";
import type { CoverageSearchBinding } from "../../runner/rig-coverage/coverage-types";

function restoredInput(incompleteBinding?: keyof CoverageSearchBinding) {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  restoreStrategicIntentMemorySnapshot(
    input,
    checkpoint.runtime
      .strategicIntent as unknown as StrategicIntentMemorySnapshot,
    input.ownDeckSnapshot!.deckSnapshotId,
  );
  const portfolio = structuredClone(
    checkpoint.runtime.residentPlanPortfolio,
  ) as unknown as ResidentPlanPortfolio;
  if (incompleteBinding) {
    const executor = portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )!;
    const state = executor.moduleState as Partial<CoverageSearchBinding>;
    delete state[incompleteBinding];
  }
  restoreResidentPlanPortfolioMemorySnapshot(input, portfolio);
  return input;
}

it("keeps the exact coverage target and fills the grip search with complementary definitions", () => {
  const input = restoredInput();
  const decision = chooseAiAction(input);
  const choice = input.playerView.pendingChoice!;
  const payload = decision.selectedChoices as {
    choiceId: string;
    selectedOptionIds: string[];
  };
  const definitions = payload.selectedOptionIds.map(
    (id) => choice.options.find((o) => o.id === id)!.card!.definitionId,
  );
  expect(decision.actionId).toBe(currentOffer(input, "resolve_choice").actionId);
  expect(payload.choiceId).toBe(choice.choiceId);
  expect(payload.selectedOptionIds).toHaveLength(5);
  expect(definitions).toContain(34);
  expect(new Set(definitions).size).toBe(5);
  expect(definitions).toContain(31);
  expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    expectedPlanId("runner.rig_and_coverage", "coverage:breaker_code_gate"),
  );
  expect(
    decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  ).toBe(expectedPlanId("runner.rig_and_coverage", "coverage:breaker_code_gate"));
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
});

it("preserves the complete offered set while excluding a disabled option", () => {
  const input = restoredInput();
  const choice = input.playerView.pendingChoice!;
  const disabled = choice.options.find(
    (option) => option.card?.definitionId === 31,
  )!;
  disabled.selectable = false;
  const decision = chooseAiAction(input);
  const payload = decision.selectedChoices as {
    choiceId: string;
    selectedOptionIds: string[];
  };

  expect(decision.actionId).toBe(currentOffer(input, "resolve_choice").actionId);
  expect(payload.choiceId).toBe(choice.choiceId);
  expect(new Set(payload.selectedOptionIds).size).toBe(5);
  expect(payload.selectedOptionIds).toHaveLength(5);
  const selectableIds = new Set(choice.options.filter(option => option.selectable !== false).map(option => option.id));
  expect(payload.selectedOptionIds.every(id => selectableIds.has(id))).toBe(true);
});

it("keeps legal duplicates when the exact engine selection count requires them", () => {
  const input = restoredInput();
  const choice = input.playerView.pendingChoice!;
  choice.options = choice.options.filter(
    (o) => o.card?.definitionId === 34,
  );
  choice.minSelections = choice.maxSelections = 3;
  const requirement = input.legalActions[0]!.choiceRequirements![0]!;
  requirement.optionIds = choice.options.map((o) => o.id);
  requirement.minSelections = requirement.maxSelections = 3;
  const decision = chooseAiAction(input);
  const payload = decision.selectedChoices as { selectedOptionIds: string[] };
  expect([...payload.selectedOptionIds].sort()).toEqual([...requirement.optionIds].sort());
  expect(decision.fallbackUsed).toBe(false);
});

it.each(["selectedSearchActionId", "selectedSearchStateVersion"] as const)(
  "rejects a multi-search origin with missing %s",
  (missingField) => {
    expect(() => chooseAiAction(restoredInput(missingField))).toThrow(
      /window_origin_missing/,
    );
  },
);

it("fails closed when the search observation no longer belongs to the selected source", () => {
  const input = restoredInput();
  input.playerView.pendingChoice!.sourceCardInstanceId =
    "different_search_source";
  expect(() => chooseAiAction(input)).toThrow();
});

it("does not replace a vanished exact target with an unrelated search pick", () => {
  const input = restoredInput();
  const choice = input.playerView.pendingChoice!;
  choice.options = choice.options.filter(
    (o) => o.card?.definitionId !== 34,
  );
  input.legalActions[0]!.choiceRequirements![0]!.optionIds = choice.options.map(
    (o) => o.id,
  );
  expect(() => chooseAiAction(input)).toThrow();
});

it("rejects a changed Engine option set instead of re-ranking in the resolver", () => {
  const input = restoredInput();
  chooseAiAction(input);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  input.playerView.pendingChoice!.options.pop();
  expect(() =>
    selectedBoundRunnerCoverageMultiSearchChoiceOptionIds(
      input,
      input.legalActions[0]!,
      portfolio,
    ),
  ).toThrow();
});
