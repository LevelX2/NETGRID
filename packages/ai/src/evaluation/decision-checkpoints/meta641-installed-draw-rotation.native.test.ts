import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

const checkpoint = JSON.parse(
  readFileSync(
    new URL("./fixtures/meta641-d175-draw-rotation.json", import.meta.url),
    "utf8",
  ),
) as {
  validation: Record<string, boolean>;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

afterEach(resetResidentPlanPortfolioMemory);

it("uses an installed single-card draw for the native full-hand rotation", () => {
  assertReplayFacts(checkpoint.validation);
  const input = currentRunnerResourceModel(checkpoint.input);
  expect(input.playerView.own.gripOrHq).toHaveLength(5);
  expect(input.playerView.own.maxHandSize).toBe(5);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    structuredClone(checkpoint.runtime),
  );
  const before = JSON.stringify(input.playerView);
  const action = input.legalActions.find((a) =>
    a.type === "activated_card_ability" && a.payload?.drawCardsAmount === 1 &&
    input.playerView.own.rig?.some((card) => card.instanceId === a.source && card.definitionId === 391),
  );
  expect(action).toBeDefined();
  const decision = chooseAiAction(input);
  expectCurrentPlanBinding(input, decision, {
    root: "runner.develop_board_and_hand",
    executor: "runner.develop_board_and_hand",
  });
  expect(JSON.stringify(input.playerView)).toBe(before);
  expect(decision).toMatchObject({
    actionId: action!.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
    decisionDebug: {
      planFirstDecision: {
        route: { actionId: action!.actionId, stateVersion: input.playerView.stateVersion },
      },
    },
  });
});
