import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import type { LegalAction, VisibleCard } from "@netgrid/shared";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
  aiLiveRuntimeDependencies,
  chooseAiAction,
} from "../../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { cardRolesForId } from "../../runtime/card-role-lookup";
import { createRunnerProgramInstallTrashContext } from "../../runtime/runner-program-install-trash-context";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

function fixture(name: string) {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta557-memory-" +
          name +
          ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}

const context = createRunnerProgramInstallTrashContext({
  ...aiLiveRuntimeDependencies,
  rolesForCardId: (id) => cardRolesForId(id, AI_HINTS_BY_CARD),
});

beforeEach(resetResidentPlanPortfolioMemory);

describe("pairing 557 memory sacrifice values only the current deficit", () => {
  it("binds the lower-loss sufficient sacrifice before installation", () => {
    const cp = fixture("install");
    const continuation = fixture("choice").input.playerView.pendingChoice.continuation;
    const action = cp.input.legalActions.find(
      (a: LegalAction) => a.actionId === continuation.originActionId && a.source === continuation.sourceCardInstanceId,
    );
    expect(action).toBeDefined();
    const assessment = context.runnerProgramInstallTrashAssessmentForAction(
      cp.input,
      action,
    );
    expect(assessment).toMatchObject({
      requiredMemoryToFree: 1,
      canFreeRequiredMemory: true,
      memoryFreedBySelectedCandidates: 1,
    });
    expect(assessment?.selectedCandidates[0]?.card?.definitionId).toBe(
      287,
    );
  });

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])("preserves exact Choice ownership DTO=%s resident=%s", (dto, resident) => {
    const install = fixture("install");
    const cp = fixture("choice");
    assertReplayFacts(cp.validation);
    if (dto) {
      install.input = {
        ...install.input,
        ...buildAiDecisionInputDto(install.input),
      };
      cp.input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
      install.input.planningStateIdentity = buildPlanningStateIdentity(
        install.input,
      );
      cp.input.planningStateIdentity = buildPlanningStateIdentity(cp.input);
    }
    if (resident)
      restoreAiRuntimeCheckpoint(
        install.input,
        install.input.ownDeckSnapshot.deckSnapshotId,
        install.runtime,
      );
    const selectedInstall = chooseAiAction(install.input);
    expect(selectedInstall.actionId).toBe(
      cp.input.playerView.pendingChoice.continuation.originActionId,
    );
    const installPlan = selectedInstall.decisionDebug!.planFirstDecision!;
    expect(installPlan.turnPlanning?.coverage).toMatchObject({
      status: "pass",
      coveragePercent: 100,
    });
    const before = JSON.stringify(cp.input);
    const result = chooseAiAction(cp.input);
    const pf = result.decisionDebug!.planFirstDecision!;
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
    expect(result.actionId).toBe(currentOffer(cp.input, "resolve_choice").actionId);
    const choice = cp.input.playerView.pendingChoice;
    const target = cp.input.playerView.own.rig.find((card: VisibleCard) => card.definitionId === 287);
    expect(result.selectedChoices).toEqual({
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options.find((option: {value: string}) => option.value === target.instanceId).id],
    });
    expect(pf.executionOrigin).toMatchObject({
      rootPlanInstanceId: installPlan.rootPlanInstanceId,
      leafPlanInstanceId: installPlan.leafExecutorInstanceId,
      windowId: cp.input.playerView.pendingChoice.choiceId,
      stateVersion: cp.stateVersion,
    });
    expect(pf.selectedStep).toMatchObject({
      planInstanceId: installPlan.leafExecutorInstanceId,
      stepId: cp.input.playerView.pendingChoice.choiceId,
    });
    expect(JSON.stringify(cp.input)).toBe(before);
  });

  it("honors an already committed historical sacrifice instead of reopening it", () => {
    const cp = fixture("choice");
    restoreAiRuntimeCheckpoint(
      cp.input,
      cp.input.ownDeckSnapshot.deckSnapshotId,
      cp.runtime,
    );
    const choice = cp.input.playerView.pendingChoice;
    const committed = cp.runtime.residentPlanPortfolio.selectedActionOrigin.selectedCards;
    expect(chooseAiAction(cp.input).selectedChoices).toEqual({
      choiceId: choice.choiceId,
      selectedOptionIds: committed.map((card: {cardInstanceId: string}) => choice.options.find((option: {value: string}) => option.value === card.cardInstanceId).id),
    });
  });

  it("fails closed without the originating install plan", () => {
    expect(() => chooseAiAction(fixture("choice").input)).toThrow(
      "window_origin_missing",
    );
  });
});
