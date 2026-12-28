import { chooseAiAction } from "../../index";
import { expect, it } from "vitest";
import { buildRunnerEconomyPosture } from "../../runner-run-target-evaluation";
import { buildRunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import {
  nativeRunnerAuditFrame,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { runnerRecurringEconomySignals } from "./recurring-economy-signals";
import { createRunnerRecurringEconomyModule } from "./recurring-economy-plan-module";
it("materializes and applies the exact bound native recurring installation", () => {
  const f = nativeRunnerAuditFrame();
  const economy = buildRunnerEconomyPosture({
    input: f.input,
    deckCapabilities: f.input.ownDeckCapabilities!,
    actionCandidates: f.actionCandidates,
  });
  const signals = runnerRecurringEconomySignals(
    f.input,
    f.actionCandidates,
    [],
    economy,
    [],
    buildRunnerStrategicIntentProfile({
      deckCapabilities: f.input.ownDeckCapabilities!,
    }),
    () => false,
    [],
  );
  const source = f.actionCandidates.find(
    (c) =>
      c.sourceDefinitionId === 396 && c.semanticActionType === "install.card",
  )!;
  const signal = signals.find(
    (s) => s.commitmentId === source.sourceCardInstanceId,
  )!;
  expect(signal.phase).toBe("install");
  const r = auditMaterialization(
    createRunnerRecurringEconomyModule(),
    runnerAuditContext(f, { recurringEconomy: [signal] }),
  );
  expect(r.materialized.step.target?.id).toBe(source.sourceCardInstanceId);
  expect(r.materialized.candidates).toHaveLength(1);
  expect(r.assessment.withinClassValue).toBe(signal.value);
  expect(r.materialized.candidates[0]!.candidate.actionId).toBe(
    source.actionId,
  );
  const applied = applyNativeAuditAction(
    f.state,
    f.input.legalActions.find((a) => a.actionId === source.actionId)!,
  );
  expect(applied.runner.rig.resources).toContain(source.sourceCardInstanceId);
});

it.each(["source", "version", "native source", "semantic version", "type"])(
  "does not reuse a recurring installation with a drifted %s",
  (fault) => {
    const f = nativeRunnerAuditFrame();
    const action = f.input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        f.state.cardInstances[a.source]?.definitionId === 396,
    )!;
    const source = f.actionCandidates.find(
      (c) => c.actionId === action.actionId,
    )!;
    const signal = {
      commitmentId: source.sourceCardInstanceId!,
      definitionId: 396,
      commitmentActive: false,
      phase: "install" as const,
      actionIds: [action.actionId],
      priorityClass: "P4" as const,
      value: 300,
      evidenceCodes: ["controlled_current_install"],
      investmentHorizon: {
        installCost: 1,
        earliestPayout: "start_of_runner_turn" as const,
        projectedHoldTurns: 1,
        invalidatingActionType: "start_run" as const,
        realizedPayoutCount: 0,
        realizedValue: 0,
        futureValueAtRisk: 2,
        bestVisibleRunPayoff: 0,
        decision: "install" as const,
      },
    };
    if (fault === "native source") action.source = "other-instance";
    if (fault === "semantic version")
      source.stateVersion = f.input.playerView.stateVersion - 1;
    if (fault === "type") source.actionType = "draw_card";
    if (fault === "source") signal.commitmentId = "foreign-source";
    if (fault === "version") action.expiresAtStateVersion--;
    const r = auditMaterialization(
      createRunnerRecurringEconomyModule(),
      runnerAuditContext(f, { recurringEconomy: [signal] }),
    );
    expect(r.assessment.readiness).toBe("blocked");
    expect(r.materialized.candidates).toHaveLength(0);
  },
);

it("offers the first payout on the last click beside live competitors", () => {
  const { state } = nativeRunnerAuditFrame();
  state.runner.clicks = 1;
  const { input } = nativeRunnerAuditFrame(state);
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      state.cardInstances[a.source]?.definitionId === 396,
  )!;
  const planner =
    chooseAiAction(input).decisionDebug!.planFirstDecision!.turnPlanning!;
  expect(planner.heads).toContainEqual(
    expect.objectContaining({
      actionId: action.actionId,
      moduleId: "runner.recurring_economy",
    }),
  );
  expect(
    planner.consideredLines!.some(
      (line) => line.firstActionId === action.actionId,
    ),
  ).toBe(true);
});
