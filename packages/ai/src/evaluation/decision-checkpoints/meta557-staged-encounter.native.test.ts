import assert from "node:assert/strict";
import { afterEach, describe, expect, it } from "vitest";
import { hashGameState } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { paidBreakPrecedesHarmlessResolution } from "../../runner/run-window/run-window-harmless-resolution";
import { completeEncounterBreakerPayment } from "../../runner/run-window/run-window-encounter-payment";
import {
  applyMeta557Step,
  expectMeta557Replay,
  meta557Window,
  releaseMeta557Windows,
  restoreMeta557Window,
} from "./meta557-current-window.test-support";

function current() {
  return meta557Window("staged-encounter");
}
afterEach(releaseMeta557Windows);

describe("pairing557 staged harmless encounter resolution", () => {
  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])("requotes real next group through DTO=%s restored=%s", (dto, restored) => {
    const f = current();
    let state = f.state;
    const initial = structuredClone(state),
      initialHash = hashGameState(state);
    let root: string | undefined;
    for (let step = 0; step < 2; step++) {
      let input = f.inputFor(state);
      if (dto) input = { ...input, ...buildAiDecisionInputDto(input) };
      const warm =
        restored && step === 0 ? restoreMeta557Window(input) : undefined;
      const before = JSON.stringify(input),
        decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(JSON.stringify(input)).toBe(before);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      );
      assert.ok(action);
      expect(action.type).toBe("continue_run");
      expect(action.costs).toEqual(step === 0 ? [] : [{ credits: 1 }]);
      const trace = decision.decisionDebug?.planFirstDecision;
      assert.ok(trace);
      expect(trace.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(trace.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: state.stateVersion,
      });
      expect(trace.executionOrigin).toMatchObject({
        leafPlanInstanceId: trace.leafExecutorInstanceId,
        stateVersion: state.stateVersion,
        timingPoint: state.timingPoint,
      });
      if (root === undefined) root = trace.rootPlanInstanceId;
      else expect(trace.rootPlanInstanceId).toBe(root);
      if (warm) {
        expect(decision.actionId).toBe(warm.actionId);
        expect(trace.rootPlanInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        );
        expect(trace.leafExecutorInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
        );
        expect(trace.route?.stepId).toBe(
          warm.decisionDebug?.planFirstDecision?.route?.stepId,
        );
      }
      state = applyMeta557Step(state, action, decision.selectedChoices);
    }
    expect(initial.runner.credits - state.runner.credits).toBe(1);
    expect(state.runner.coreDamage).toBe(initial.runner.coreDamage);
    expect(state.runner.grip).toEqual(initial.runner.grip);
    expect(state.randomCounter).toBe(initial.randomCounter);
    expect(state.run?.phase).toBe("movement");
    expect(state.run?.runId).toBe(initial.run?.runId);
    expect(hashGameState(initial)).toBe(initialHash);
    expectMeta557Replay(initial, state);
  });
  it("keeps a complete break quote separate from the current harmless resolution", () => {
    const f = current();
    const action = f.input.legalActions.find(
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 2,
    );
    assert.ok(action);
    expect(paidBreakPrecedesHarmlessResolution(f.input, action)).toBe(true);
    expect(completeEncounterBreakerPayment(f.input, action)).toMatchObject({
      cost: 4,
      cashCost: 4,
    });
    const decision = chooseAiAction(f.input);
    const free = f.input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    assert.ok(free);
    expect(free).toMatchObject({ type: "continue_run", costs: [] });
    const next = applyMeta557Step(f.state, free, decision.selectedChoices);
    const input = f.inputFor(next);
    const later = input.legalActions.find(
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 2,
    );
    assert.ok(later);
    expect(paidBreakPrecedesHarmlessResolution(input, later)).toBe(false);
    expect(completeEncounterBreakerPayment(input, later)).toMatchObject({
      cost: 2,
      cashCost: 2,
    });
    expectMeta557Replay(f.state, next);
  });
  it.each([
    "certificate",
    "full-break",
    "paid-continue",
    "ends-run",
    "stale-certificate",
  ])("preserves other obligations: %s", (kind) => {
    const { input } = current();
    const action = input.legalActions.find(
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 2,
    );
    const continuation = input.legalActions.find(
      (a) => a.type === "continue_run",
    );
    assert.ok(action);
    assert.ok(continuation?.payload);
    expect(paidBreakPrecedesHarmlessResolution(input, action)).toBe(true);
    if (kind === "certificate")
      for (const offer of input.legalActions)
        delete offer.payload?.breakSubroutinePurpose;
    if (kind === "stale-certificate")
      for (const offer of input.legalActions)
        if (
          offer.payload?.breakSubroutinePurpose ===
          "zero_damage_no_secondary_effect"
        )
          offer.expiresAtStateVersion--;
    if (kind === "full-break")
      continuation.payload.encounterFullBreakDamage = 1;
    if (kind === "paid-continue") continuation.costs = [{ credits: 1 }];
    if (kind === "ends-run") continuation.payload.encounterWillEndRun = true;
    expect(paidBreakPrecedesHarmlessResolution(input, action)).toBe(false);
  });
});
