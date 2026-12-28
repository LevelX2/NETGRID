import { expectedRunnerDefenseId } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { RunnerDefenseSignals } from "./defense-types";
import { createRunnerDefenseModule } from "./defense-plan-module";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditFrame,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
it.each([
  ["guaranteed", true],
  ["conditional", true],
  ["guaranteed", false],
] as const)(
  "validates current tag-clear funding reliability (%s), bound parent (%s)",
  (reliability, boundParent) => {
    const state = nativeRunnerAuditState();
    state.runner.credits = 0;
    state.runner.tags = 1;
    const f = nativeRunnerAuditFrame(state),
      credit = f.actionCandidates.find((c) => c.actionType === "gain_credit")!;
    credit.economyProjection = { ...credit.economyProjection!, reliability };
    const defense: RunnerDefenseSignals = {
      activeTags: 1,
      visibleTagPunish: true,
      persistentHazardCounterRemovalAvailable: false,
      pendingDamage: 0,
      damagePreventionNeeded: false,
      handSize: 4,
      minimumHandBuffer: 0,
      drawAllowed: false,
      forgoUnsafeRunCapacity: false,
      handBufferPriorityClass: "P5",
      evidenceCodes: ["controlled_current_tag_clear_need"],
      tagClearFundingNeed: {
        needId: "runner-defense-tag-clear-funding",
        parentPlanInstanceId: boundParent
          ? expectedRunnerDefenseId
          : "other-plan",
        targetCredits: 2,
        currentCreditsAtRevalidation: 0,
        gap: 2,
        actionIds: [credit.actionId],
        revalidation: {
          stateVersion: state.stateVersion,
          status: "defense_parent_open",
        },
        evidenceCode: "controlled_current_tag_clear_need",
      },
    };
    const r = auditMaterialization(
      createRunnerDefenseModule(),
      runnerAuditContext(f, { defense }),
    );
    expect(r.materialized.candidates.map((entry) => entry.candidate.actionId)).toEqual(
      boundParent && reliability === "guaranteed" ? [credit.actionId] : [],
    );
    if (boundParent && reliability === "guaranteed") {
      const applied = applyNativeAuditAction(
        state,
        f.input.legalActions.find((a) => a.actionId === credit.actionId)!,
      );
      expect(applied.runner.credits).toBe(1);
      expect(applied.runner.tags).toBe(1);
    }
  },
);

it.each([0, 1])("reserves the removal click with %i starting credits", (credits) => {
  const state = nativeRunnerAuditState();
  state.runner.tags = 1;
  state.runner.clicks = 2;
  state.runner.credits = credits;
  const { input } = nativeRunnerAuditFrame(state);
  const gain = input.legalActions.find((a) => a.type === "gain_credit")!;
  const planner = chooseAiAction(input).decisionDebug!.planFirstDecision!.turnPlanning!;
  expect(planner.heads.some((head) =>
    head.moduleId === "runner.defense_and_recovery" && head.actionId === gain.actionId
  )).toBe(credits === 1);
});
