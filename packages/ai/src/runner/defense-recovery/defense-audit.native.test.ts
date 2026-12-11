import { expect, it } from "vitest";
import type { RunnerDefenseSignals } from "./defense-types";
import { createRunnerDefenseModule } from "./defense-plan-module";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditFrame,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
it.each(["guaranteed", "conditional"] as const)(
  "validates current tag-clear funding reliability (%s)",
  (reliability) => {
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
        parentPlanInstanceId: "p1gzjb6yfcv4zbzow512kexs33",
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
    expect(r.materialized.candidates).toHaveLength(
      reliability === "guaranteed" ? 1 : 0,
    );
    if (reliability === "guaranteed") {
      const applied = applyNativeAuditAction(
        state,
        f.input.legalActions.find((a) => a.actionId === credit.actionId)!,
      );
      expect(applied.runner.credits).toBe(1);
      expect(applied.runner.tags).toBe(1);
    }
  },
);
