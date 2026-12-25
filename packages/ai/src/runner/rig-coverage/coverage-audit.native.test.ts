import { expect, it } from "vitest";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import {
  nativeRunnerAuditFrame,
  nativeRunnerAuditState,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { createRunnerCoverageModule } from "./coverage-plan-module";
function gap(): RunnerCoverageGapSignal {
  return {
    gapId: "audit-missing-sentry",
    requiredRole: "breaker_sentry",
    priorityClass: "P5",
    evidenceCode: "controlled_visible_sentry_need",
    deckHasAnswer: true,
    answerInHand: true,
    handAnswerDefinitionId: 266,
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
}
it("does not inspect acquisition facts after the exact native coverage installation is ready", () => {
  const f = nativeRunnerAuditFrame(),
    g = gap();
  const install = f.actionCandidates.find(
    (c) =>
      c.sourceDefinitionId === 266 && c.semanticActionType === "install.card",
  )!;
  expect(install).toBeDefined();
  g.installActionIds = [install.actionId];
  Object.defineProperty(g, "answerInstallCost", {
    get() {
      throw Error("unnecessary acquisition search");
    },
  });
  const r = auditMaterialization(
    createRunnerCoverageModule(rolesForDeckDoctrineCard),
    runnerAuditContext(f, { coverageGaps: [g] }),
  );
  expect(r.instance.phase).toBe("install_answer");
  expect(r.materialized.candidates.map((c) => c.candidate.actionId)).toContain(
    install.actionId,
  );
  const applied = applyNativeAuditAction(
    f.state,
    f.input.legalActions.find((a) => a.actionId === install.actionId)!,
  );
  expect(applied.runner.rig.programs).toContain(install.sourceCardInstanceId);
});
it.each(["guaranteed", "conditional"] as const)(
  "admits only guaranteed immediate native coverage funding (%s)",
  (reliability) => {
    const state = nativeRunnerAuditState();
    state.runner.credits = 0;
    const f = nativeRunnerAuditFrame(state),
      g = gap();
    const credit = f.actionCandidates.find(
      (c) => c.actionType === "gain_credit",
    )!;
    g.fundingGap = 3;
    g.fundingActionIds = [credit.actionId];
    g.installActionIds = [];
    credit.economyProjection = { ...credit.economyProjection!, reliability };
    const r = auditMaterialization(
      createRunnerCoverageModule(rolesForDeckDoctrineCard),
      runnerAuditContext(f, { coverageGaps: [g] }),
    );
    expect(r.materialized.candidates.map((entry) => entry.candidate.actionId)).toEqual(
      reliability === "guaranteed" ? [credit.actionId] : [],
    );
  },
);
