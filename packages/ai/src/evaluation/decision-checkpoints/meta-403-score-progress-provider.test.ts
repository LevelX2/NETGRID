import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import currentControl from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta563-fire-defense-install-original.json";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-score-progress-provider.json",
    import.meta.url,
  ),
);

it("keeps SP-194's incomplete historical protection offer closed", () => {
  const { input } = structuredClone(checkpoint);
  const ice = input.playerView.own.gripOrHq.find((card) => card.definitionId === 441)!;
  const offers = input.legalActions.filter(
    (offer) => offer.source === ice.instanceId && offer.type === "install_card" &&
      offer.payload?.serverId === "r1" && offer.payload.placement === "ice",
  );
  expect(offers).toHaveLength(1);
  const action = offers[0]!;
  expect(action.costs).toEqual([{ clicks: 1, credits: 3 }]);
  expect(action.payload?.postInstallRezQuoteCardId).toBe(ice.instanceId);
  expect(action.payload).not.toHaveProperty("postInstallRezQuoteDomain");
  expect(action.payload).not.toHaveProperty(
    "postInstallSourceRezBranchesQuoteJson",
  );
});

it("binds a current Engine-certified Score protection provider through Defense, its step and coverage witness", () => {
  const { input: captured, runtime } = structuredClone(
    currentControl,
  ) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const { input } = corpVisibleBoardCompanion(captured, {
    missingVisibility: "standard_installation",
  });
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  const { root: score, executor, action, plan } = expectCurrentPlanBinding(input, decision, {
    root: "corp.score_agenda",
    executor: "corp.defend_servers",
  });
  const agenda = input.playerView.own.gripOrHq.find((card) => card.definitionId === 412)!;
  const project = (score.moduleState as ScoreState).signal;
  expect(project).toMatchObject({
    agendaInstanceId: agenda.instanceId,
    serverId: "r1",
    protectionNeed: { targetServerId: "r1", observedAtStateVersion: input.playerView.stateVersion },
  });
  const needId = project.protectionNeed!.needId;
  expect(score.openNeedIds).toContain(needId);
  expect(executor.parentNeedId).toBe(needId);
  const ice = input.playerView.own.gripOrHq.find((card) => card.definitionId === 457)!;
  expect(action).toMatchObject({
    type: "install_card",
    source: ice.instanceId,
    costs: [{ clicks: 1, credits: 2 }],
    payload: {
      serverId: "r1",
      placement: "ice",
      postInstallRezQuoteCardId: ice.instanceId,
      postInstallRezQuoteTargetServerId: "r1",
      postInstallRezQuoteDomain: "single_source_rez",
    },
  });
  expect(plan.selectedStep).toMatchObject({
    parentInstanceId: score.instanceId,
    needId,
    stepId: `${executor.instanceId}:develop_score_protection`,
  });
  expect(plan.route?.capabilityId).toBe("develop_score_protection");
  expect(plan.turnPlanning?.coverage).toMatchObject({
    status: "pass",
    coveragePercent: 100,
    progressRoots: expect.arrayContaining([
      expect.objectContaining({
        planInstanceId: score.instanceId,
        blocked: true,
        blockerCode: "corp_score_protection_required:r1",
        moduleId: "corp.score_agenda",
        needId,
        witnessKind: "support_head",
        providerInstanceId: executor.instanceId,
        providerActionId: action.actionId,
      }),
    ]),
  });
});
