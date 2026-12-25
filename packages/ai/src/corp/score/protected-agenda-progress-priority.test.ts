import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it("funds terminal HQ protection before ordinary progress on an already protected agenda", () => {
  const cp = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-473-g13-d531.json",
      import.meta.url,
    ),
  );
  const input: AiDecisionInputWithDeckCapabilities = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(input.playerView.own.credits).toBe(3);
  expect(input.playerView.own.clicks).toBe(3);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const funding = input.legalActions.find((a) => a.type === "gain_credit")!;
  const progress = input.legalActions.find((action) =>
    action.type === "advance_card" && input.playerView.servers.some((server) =>
      server.root.some((card) => card.instanceId === action.source && card.type === "agenda")));
  expect(progress).toBeDefined();
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  expect(result.actionId).toBe(funding.actionId);
  const plan = result.decisionDebug?.planFirstDecision;
  expect(
    plan?.portfolio.find(
      (instance) => instance.instanceId === plan?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.defend_servers");
  expect(
    plan?.portfolio.find(
      (instance) => instance.instanceId === plan?.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.economy");
  expect(plan?.route).toMatchObject({
    actionId: funding.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan?.selectedStep?.stepId).toBeDefined();
  expect(plan?.route?.stepId).toBe(plan?.selectedStep?.stepId);
});
