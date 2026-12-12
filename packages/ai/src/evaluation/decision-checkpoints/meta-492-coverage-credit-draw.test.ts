import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

it("uses the current hybrid draw route under the original missing-Codegate Coverage parent", () => {
  const c = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-492-r1-g7-d168.json",
      import.meta.url,
    ),
  );
  c.input = currentRunnerResourceModel(c.input);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    c.input,
    c.input.ownDeckSnapshot!.deckSnapshotId,
    c.runtime,
  );
  const hybrid = c.input.legalActions.find(
    (a) =>
      a.type === "activated_card_ability" &&
      referencesDefaultDeckCard(a.source, 391),
  )!;
  expect(hybrid).toBeDefined();
  const before = JSON.stringify(c.input);
  const decision = chooseAiAction(c.input);
  expect(decision.actionId).toBe(hybrid.actionId);
  expect(JSON.stringify(c.input)).toBe(before);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.rig_and_coverage");
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.phase).toBe(
    "draw_for_answer",
  );
});
