import { readFileSync } from "node:fs";
import { expect } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

export function position(index: number) {
  const capture: {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
    stateVersion: number;
  } = JSON.parse(
    readFileSync(
      new URL(`./fixtures/fortdruck/d${index}.json`, import.meta.url),
      "utf8",
    ),
  );
  assertReplayFacts(capture.validation);
  const { input, runtime } = capture;
  expect(input.matchId).toBe("match_466b8fa03ef2800e");
  expect(input.playerView.stateVersion).toBe(capture.stateVersion);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return {
    input,
    choose(root: string) {
      const decision = chooseAiAction(input);
      return {
        decision,
        ...expectCurrentPlanBinding(input, decision, { root, executor: root }),
      };
    },
  };
}
