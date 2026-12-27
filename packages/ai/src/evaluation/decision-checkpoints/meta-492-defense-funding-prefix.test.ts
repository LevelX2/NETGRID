import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";
it("preserves the financing threshold while known central reserve protection suspends the original staging route", () => {
  const cp = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-492-r6-g13-d83.json",
      import.meta.url,
    ),
  );
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  expect(cp.input.playerView.own.credits).toBe(5);
  expect(cp.input.playerView.own.clicks).toBe(2);
  const accountCard = cp.input.playerView.own.gripOrHq.find(c => c.definitionId === 493)!;
  const account = cp.input.legalActions.find(
      (a) => a.type === "play_operation" && a.source === accountCard.instanceId,
    )!,
    before = JSON.stringify(cp.input),
    decision = chooseAiAction(cp.input);
  expect(decision.actionId).toBe(account.actionId);
  expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    expectedPlanId("corp.economy", `economy-immediate-operation:${account.source}`),
  );
  const plan = decision.decisionDebug!.planFirstDecision!;
  const ice = cp.input.playerView.own.gripOrHq.find(c => c.definitionId === 445)!;
  const hqInstall = cp.input.legalActions.find(a => a.type === "install_card" && a.source === ice.instanceId && a.payload?.serverId === "hq")!;
  expect(
    plan.dispositions.some(
      (disposition) =>
        disposition.actionId === hqInstall.actionId &&
        disposition.disposition === "explicitly_nonproductive" &&
        disposition.ownerModuleId === "corp.defend_servers",
    ),
  ).toBe(true);
  expect(
    plan.portfolio.find(
      (instance) => instance.moduleId === "corp.defend_servers",
    )?.openNeedIds,
  ).toEqual([]);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.economy");
  expect(decision.fallbackUsed).toBe(false);
  expect(JSON.stringify(cp.input)).toBe(before);
});
