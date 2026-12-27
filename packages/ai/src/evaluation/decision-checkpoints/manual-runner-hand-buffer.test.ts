import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import fixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manual-20261108-runner-hand-buffer.json";
import { expect, it } from "vitest";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it("preserves a fourth hand card before the Corp response at D37", () => {
  const capture = currentStoredAiInputs(fixture) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  assertReplayFacts(capture.validation);
  expect(capture.input.playerView.opponent).not.toHaveProperty("gripOrHq");
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    capture.input,
    capture.input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const decision = chooseAiAction(capture.input);
  const selected = capture.input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(selected).toMatchObject({
    type: "draw_card",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { projectedNetHandDelta: 1 },
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
});
