import { chooseAiAction, releaseAiMatchRuntime } from "../index";
import { expect, it } from "vitest";
import { createTurnCompletionPlanModule } from "./turn-completion-plan-module";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditFrame,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../test-fixtures/runner-plan-audit.test-support";
it("closes unused clicks before projecting the exact mandatory Runner discard", () => {
  const state = nativeRunnerAuditState();
  state.runner.clicks = 2;
  for (const id of state.runner.stack.splice(0, 2)) {
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  expect(state.runner.grip).toHaveLength(6);
  for (const id of state.corp.rd.splice(0)) {
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  try {
    let current = state;
    for (const type of ["end_turn", "resolve_choice"] as const) {
      const { input } = nativeRunnerAuditFrame(current);
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.type).toBe(type);
      const planning = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
      const line = planning.consideredLines!.find(
        (l) => l.lineId === planning.selectedLine.lineId,
      )!;
      const next = applyNativeAuditAction(
        current,
        action,
        decision.selectedChoices,
      );
      expect(line.projectedEndState).toMatchObject({
        unrestrictedActionMinimum: 0,
        unrestrictedActionMaximum: 0,
        handMinimum: next.runner.grip.length,
        handMaximum: next.runner.grip.length,
      });
      expect(line.evidenceCodes).toContain(
        "runner_cleanup_projection:required_discards:" +
          (type === "end_turn" ? 1 : 0),
      );
      current = next;
    }
    expect(current.activeSide).toBe("corp");
    expect(current.runner.grip).toHaveLength(5);
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});

function frame() {
  const state = nativeRunnerAuditState();
  state.runner.clicks = 0;
  return nativeRunnerAuditFrame(state);
}
it("completes the actual exhausted Runner turn through its current native end-turn offer", () => {
  const f = frame(),
    r = auditMaterialization(
      createTurnCompletionPlanModule("runner"),
      runnerAuditContext(f, {}),
    );
  expect(r.assessment.readiness).toBe("executable_now");
  expect(r.materialized.candidates).toHaveLength(1);
  const applied = applyNativeAuditAction(
    f.state,
    f.input.legalActions.find(
      (a) => a.actionId === r.materialized.candidates[0]!.candidate.actionId,
    )!,
  );
  expect(applied.activeSide).toBe("corp");
});
it("does not return a cached completion after the native offers are replaced", () => {
  const f = frame(),
    context = runnerAuditContext(f, {}),
    module = createTurnCompletionPlanModule("runner");
  expect(module.discover(context)).toHaveLength(1);
  f.input.legalActions = f.input.legalActions.map((action) => ({
    ...action,
    expiresAtStateVersion: action.expiresAtStateVersion - 1,
  }));
  expect(module.discover(context)).toEqual([]);
});
it("does not discover a completion for the opposite side", () => {
  expect(
    createTurnCompletionPlanModule("corp").discover(
      runnerAuditContext(frame(), {}),
    ),
  ).toEqual([]);
});
it("keeps normal Runner capacity open before the last click is spent", () => {
  expect(
    createTurnCompletionPlanModule("runner").discover(
      runnerAuditContext(nativeRunnerAuditFrame(), {}),
    ),
  ).toEqual([]);
});
