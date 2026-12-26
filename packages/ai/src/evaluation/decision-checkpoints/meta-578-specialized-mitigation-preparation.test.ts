import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { byCurrentRun, currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);
function checkpoint(name: string) {
  const cp = currentStoredAiInputs(
    JSON.parse(
      readFileSync(
        new URL(
          `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta578-r2-g6-${name}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  assertReplayFacts(cp.validation);
  return cp;
}
function decide(name: string) {
  const { input, runtime } = checkpoint(name);
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input),
    result = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId)
      ?.expiresAtStateVersion,
  ).toBe(input.playerView.stateVersion);
  return { input, result };
}
it("prepares the native cheaper full mitigation route instead of calling Codecracker functionally dead", () => {
  const { input, result } = decide("codecracker");
  const original = evaluateRunnerRunTargets({ input }).find(
    byCurrentRun(input, "rd"),
  )!;
  expect(original).toMatchObject({
    pathCost: 18,
    pathPassability: "blocked_by_visible_damage_hand_buffer",
  });
  const chosen = input.legalActions.find((a) => a.actionId === result.actionId);
  expect(chosen?.type).toBe("install_card");
  expect(input.playerView.own.gripOrHq.find((c) => c.instanceId === chosen?.source)?.definitionId).toBe(226);
  expect(result).toMatchObject({
    decisionDebug: {
      planFirstDecision: {
        selectedPlan: {
          moduleId: "runner.rig_and_coverage",
        },
        route: {
          actionType: "install_card",
          stateVersion: input.playerView.stateVersion,
        },
      },
    },
  });
  expectCurrentPlanBinding(input, result, {
    root: "runner.pressure_central",
    executor: "runner.rig_and_coverage",
    target: { kind: "server", id: "rd" },
  });
  const selected = result.decisionDebug!.planFirstDecision!;
  expect(selected.leafExecutorInstanceId).toBe(
    selected.selectedPlan!.instanceId,
  );
});
it("retains the hand buffer while funding before the currently unsafe installation", () => {
  const { input, result } = decide("before-buffer");
  expect(input.playerView.own.gripOrHq).toHaveLength(4);
  expect(
    evaluateRunnerRunTargets({ input }).find((t) => t.targetServerId === "r1")!
      .fundingNeed.postRunFloorGap,
  ).toBeGreaterThan(0);
  expect(
    input.playerView.own.gripOrHq.some((c) => c.definitionId === 226),
  ).toBe(true);
  expect(
    evaluateRunnerRunTargets({ input }).find((t) => t.targetServerId === "rd"),
  ).toMatchObject({
    pathPassability: "blocked_by_visible_damage_hand_buffer",
  });
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId),
  ).toMatchObject({
    type: "gain_credit",
    source: "basic_action",
    payload: { gainCreditsAmount: 1 },
  });
  expectCurrentPlanBinding(input, result, {
    root: "runner.economy",
    executor: "runner.economy",
  });
});
it("does not install a same-turn preparation after the native final click", () => {
  const { input, result } = decide("last-click");
  expect(result.actionId).toBe(currentOffer(input, "gain_credit").actionId);
});
