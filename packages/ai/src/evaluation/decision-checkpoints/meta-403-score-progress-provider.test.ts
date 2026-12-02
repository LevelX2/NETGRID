import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-score-progress-provider.json";
import currentControl from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta563-fire-defense-install-original.json";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it("keeps SP-194's incomplete historical protection offer closed", () => {
  const { input } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
  };
  const action = input.legalActions.find(
    (action) => action.actionId === "cc.c2q5.r1.c2q5.3",
  )!;
  expect(action).toBeDefined();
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
  const defense = "penw02zfrkklof54c2nuye5att";
  const actionId = currentControl.observedActionId;
  const score = residentPlanPortfolioSnapshot(input)!.instances.find(
    (instance) =>
      instance.instanceId ===
      decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
  )!;
  expect(score.moduleId).toBe("corp.score_agenda");
  expect(
    input.legalActions.some((action) => action.actionId === actionId),
  ).toBe(true);
  expect(decision).toMatchObject({
    actionId,
    fallbackUsed: false,
    timeoutUsed: false,
    decisionDebug: {
      planFirstDecision: {
        rootPlanInstanceId: score.instanceId,
        leafExecutorInstanceId: defense,
        selectedStep: {
          planInstanceId: defense,
          stepId: `${defense}:develop_score_protection`,
          parentInstanceId: score.instanceId,
          needId: "score-protection:agenda:c2jp:r1",
        },
        route: {
          actionId,
          stateVersion: input.playerView.stateVersion,
          planInstanceId: defense,
          capabilityId: "develop_score_protection",
        },
        turnPlanning: {
          coverage: {
            status: "pass",
            coveragePercent: 100,
            progressRoots: expect.arrayContaining([
              expect.objectContaining({
                planInstanceId: score.instanceId,
                blocked: true,
                blockerCode: "corp_score_protection_required:r1",
                moduleId: "corp.score_agenda",
                needId: "score-protection:agenda:c2jp:r1",
                witnessKind: "support_head",
                providerInstanceId: defense,
                providerActionId: actionId,
              }),
            ]),
          },
        },
      },
    },
  });
});
