import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
function fixture(game: number, decision: number) {
  return readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta567-denial-g" +
        game +
        "-d" +
        decision +
        ".json",
      import.meta.url,
    ),
  );
}
function offeredDenialSource(
  input: AiDecisionInputWithDeckCapabilities,
  actionId: string,
  definition: number,
) {
  const action = input.legalActions.find((offer) => offer.actionId === actionId);
  return (
    action !== undefined &&
    input.playerView.own.gripOrHq.some(
      (card) => card.instanceId === action.source && card.definitionId === definition,
    )
  );
}
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [2, 419, 317, 22],
  [35, 300, 296, 14],
] as const)(
  "does not give G%i D%i a profitable access value for a losing economic route",
  (game, decision, definition, pathCost) => {
    const { input, runtime } = fixture(game, decision);
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const before = JSON.stringify(input),
      targets = evaluateRunnerRunTargets({
        input,
        deckCapabilities: input.ownDeckCapabilities!,
      }),
      route = targets.find((t) =>
        offeredDenialSource(input, t.actionId, definition),
      )!;
    expect(route.pathCost).toBe(pathCost);
    expect(route.unknownUnrezzedIceCount).toBe(0);
    expect(route.score).toBeLessThanOrEqual(0);
    const result = chooseAiAction(input);
    expect(result.actionId).not.toBe(route.actionId);
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(input.legalActions.some((a) => a.actionId === result.actionId)).toBe(
      true,
    );
    expect(JSON.stringify(input)).toBe(before);
    expect(result.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: result.actionId,
      stateVersion: input.playerView.stateVersion,
    });
  },
);
it("preserves the genuinely useful zero-path-cost denial at G11 D311 under the same Central owner", () => {
  const { input, runtime } = fixture(11, 311);
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input),
    route = evaluateRunnerRunTargets({
      input,
      deckCapabilities: input.ownDeckCapabilities!,
    }).find((t) => offeredDenialSource(input, t.actionId, 317))!;
  expect(route.pathCost).toBe(0);
  expect(route.score).toBeGreaterThan(0);
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(route.actionId);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.pressure_central",
  );
  expect(JSON.stringify(input)).toBe(before);
});
