import { readFileSync } from "node:fs";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { prepareCorpDefenseDiscovery } from "../../corp/defense/defense-discovery";
import { corpFundedDefenseContinuationWindow } from "../../corp/defense/corp-funded-continuation-window";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { AiRuntimeCheckpointV1 } from "./runtime-checkpoint";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
function native() {
  const f = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta576-department-partial-defense-funding.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(f.validation)).toEqual(Array(9).fill(true));
  f.input = corpVisibleBoardCompanion(f.input, {
    missingVisibility: "standard_installation",
  }).input;
  return f;
}
function windowParams(
  input: AiDecisionInputWithDeckCapabilities,
  previous: AiRuntimeCheckpointV1["residentPlanPortfolio"],
) {
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const { centralDefenseAllocation } = prepareCorpDefenseDiscovery({
    input,
    previous,
    candidates,
  });
  return {
    input,
    candidates,
    centralAllocation: centralDefenseAllocation,
    remoteProjects: [],
    scoreProjects: [],
  };
}
function wallInstall(input: AiDecisionInputWithDeckCapabilities, serverId: string) {
  const wall = input.playerView.own.gripOrHq.find(c => c.definitionId === 490)!;
  return input.legalActions.find(a => a.type === "install_card" && a.source === wall.instanceId && a.payload?.serverId === serverId)!;
}
beforeEach(resetResidentPlanPortfolioMemory);
it("keeps a profitable quoted bank cycle while the old composed Defense route is uncertified", () => {
  const f = native(),
    input = f.input;
  expect(input.playerView.own).toMatchObject({ credits: 7, clicks: 2 });
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    f.runtime.residentPlanPortfolio!,
  );
  const before = JSON.stringify(input),
    d = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(action.payload?.hostedCreditAddAmount).toBe(3);
  expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  const p = d.decisionDebug!.planFirstDecision!;
  expect(p.selectedPlan?.moduleId).toBe("corp.economy");
  expect(p.rootPlanInstanceId).toBe(p.leafExecutorInstanceId);
  expect(p.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(p.selectedPlan?.dedupeKey).toContain("economy-hosted-bank-investment");
  expect(p.selectedPlan?.parentNeedId).toBeUndefined();
});
it("does not turn an uncertified composed installation into a window by adding credits", () => {
  const f = native();
  const params = (credits: number) =>
    windowParams(
      corpVisibleBoardCompanion(f.input, {
        missingVisibility: "standard_installation",
        modify: (state) => {
          state.corp.credits = credits;
        },
      }).input,
      f.runtime.residentPlanPortfolio,
    );
  const lowParams = params(8);
  const low = corpFundedDefenseContinuationWindow({
    ...lowParams,
    available: { credits: 8, clicks: 1, corpCreditGainDebt: 0 },
  });
  expect(low.actionIds).toEqual([]);
  expect(low.unknown).toContain(
    `${wallInstall(lowParams.input, "hq").actionId}:corp_ice_install_assessment_unknown:post_install_rez_composition_not_certified`,
  );
  const fundedParams = params(32);
  const funded = corpFundedDefenseContinuationWindow({
    ...fundedParams,
    available: { credits: 32, clicks: 1, corpCreditGainDebt: 0 },
  });
  expect(funded.actionIds).not.toContain(wallInstall(fundedParams.input, "hq").actionId);
  expect(funded.actionIds).toContain(wallInstall(fundedParams.input, "rd").actionId);
  expect(funded.unknown).toContain(
    `${wallInstall(fundedParams.input, "hq").actionId}:corp_ice_install_assessment_unknown:post_install_rez_composition_not_certified`,
  );
});
it("retains a veto when the current Engine post-install quote is missing", () => {
  const f = native(),
    input = structuredClone(f.input),
    action = wallInstall(input, "hq");
  delete action.payload!.postInstallRezQuoteComplete;
  const params = windowParams(input, f.runtime.residentPlanPortfolio);
  expect(
    corpFundedDefenseContinuationWindow({
      ...params,
      available: { credits: 8, clicks: 1, corpCreditGainDebt: 0 },
    }).unknown,
  ).toContain(action.actionId + ":current_post_install_rez_quote_unknown");
});
