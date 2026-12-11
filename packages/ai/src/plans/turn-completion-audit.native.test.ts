import { expect, it } from "vitest";
import { createTurnCompletionPlanModule } from "./turn-completion-plan-module";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditFrame,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../test-fixtures/runner-plan-audit.test-support";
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
