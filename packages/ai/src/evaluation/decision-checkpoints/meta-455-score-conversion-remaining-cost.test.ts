import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r10-g6-d190.json";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";

it("finishes the cheaper installed agenda before the prospective equal-point sibling", () => {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const runtime = structuredClone(
    checkpoint.runtime,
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
  const paths = corpSameTurnScoreConversionPaths(input);
  const installed = input.playerView.servers.find(s => s.id === "r1")!.root.find(c => c.definitionId === 415)!;
  const held = input.playerView.own.gripOrHq.find(c => c.definitionId === 415)!;
  expect(
    paths.map((p) => [
      p.agendaCardId,
      p.creditsRequired,
      p.clicksRequired,
      p.clicksGenerated,
    ]),
  ).toEqual([
    [installed.instanceId, 3, 3, 0],
    // The visible rezzed support is discarded in Archives, so this sibling
    // still requires the real extra-action operation and its full costs.
    [held.instanceId, 7, 5, 2],
  ]);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("advance_card");
  expect(action.source).toBe(installed.instanceId);
  const parent =
    expectedPlanId("corp.score_agenda", `agenda:${installed.instanceId}:r1`);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan?.rootPlanInstanceId).toBe(parent);
  expect(plan?.leafExecutorInstanceId).toBe(parent);
  expect(plan?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan?.route?.stepId).toContain(parent);
  expect(decision.fallbackUsed).toBe(false);
  const other = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) =>
      p.dedupeKey === `agenda:${held.instanceId}:new_remote`,
  )!;
  expect(other.moduleState).toMatchObject({
    signal: {
      sameTurnCloseout: true,
      conversion: { remainingAdvancementClicks: 3, remainingScoreCredits: 3 },
    },
  });
});
