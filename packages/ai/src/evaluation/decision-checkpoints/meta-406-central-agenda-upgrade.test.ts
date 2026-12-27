import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

const checkpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-406-central-agenda-upgrade-d101.json",
    import.meta.url,
  ),
);

it("SP-297 does not spend seven credits on a central agenda discount to clear HQ overflow", () => {
  const { input, runtime } = structuredClone(checkpoint);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const grid = input.playerView.own.gripOrHq.find(c => c.definitionId === 586)!;
  const hqInstall = input.legalActions.find(a => a.type === "install_card" && a.source === grid.instanceId && a.payload?.serverId === "hq")!;
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(currentOffer(input, "gain_credit").actionId);
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    rootPlanInstanceId:
      expectedPlanId("corp.economy", `economy-residual-capacity:corp:${input.playerView.turnSerial}`),
    leafExecutorInstanceId:
      expectedPlanId("corp.economy", `economy-residual-capacity:corp:${input.playerView.turnSerial}`),
    route: {
      actionId: decision.actionId,
      stateVersion: input.playerView.stateVersion,
    },
    dispositions: expect.arrayContaining([
      expect.objectContaining({
        actionId: hqInstall.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "corp.defend_servers",
      }),
    ]),
  });
});
