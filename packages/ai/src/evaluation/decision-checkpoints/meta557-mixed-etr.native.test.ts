import assert from "node:assert/strict";
import { afterEach, describe, expect, it } from "vitest";
import { hashGameState } from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { pureEndRunEncounterPayment } from "../../runner/run-window/run-window-pure-etr-economics";
import { completeCurrentEncounterEconomics } from "../../runner/run-window/run-window-encounter-payment";
import {
  applyMeta557Step,
  expectMeta557Replay,
  meta557Window,
  releaseMeta557Windows,
  restoreMeta557Window,
} from "./meta557-current-window.test-support";

function current() {
  return meta557Window("mixed-etr");
}
afterEach(releaseMeta557Windows);

describe("pairing557 mixed pay and hard-ETR scope (SP-664)", () => {
  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])(
    "pays the cheap current tax and breaks only the later hard stop through DTO=%s restored=%s",
    (dto, resident) => {
      const f = current();
      let state = f.state;
      const initial = structuredClone(state),
        initialHash = hashGameState(state);
      const encounter = state.run!.encounteredIceId;
      const actions: LegalAction[] = [];
      let root: string | undefined;
      let warmed: ReturnType<typeof chooseAiAction> | undefined;
      for (
        let step = 0;
        step < 12 &&
        state.run?.phase === "encounter_ice" &&
        state.run.encounteredIceId === encounter;
        step++
      ) {
        let input = f.inputFor(state);
        if (dto) input = { ...input, ...buildAiDecisionInputDto(input) };
        if (resident && step === 0) warmed = restoreMeta557Window(input);
        const beforeInput = JSON.stringify(input),
          decision = chooseAiAction(input);
        expect(JSON.stringify(input)).toBe(beforeInput);
        expect(decision).toMatchObject({
          fallbackUsed: false,
          timeoutUsed: false,
        });
        const action = input.legalActions.find(
          (a) => a.actionId === decision.actionId,
        );
        assert.ok(action);
        if (warmed && step === 0)
          expect(decision.actionId).toBe(warmed.actionId);
        const trace = decision.decisionDebug?.planFirstDecision;
        assert.ok(trace);
        if (warmed && step === 0) {
          expect(trace.rootPlanInstanceId).toBe(
            warmed.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
          );
          expect(trace.leafExecutorInstanceId).toBe(
            warmed.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
          );
          expect(trace.route?.stepId).toBe(
            warmed.decisionDebug?.planFirstDecision?.route?.stepId,
          );
        }
        if (trace.lane === "engine_window") {
          expect(input.legalActions).toHaveLength(1);
          expect(trace.executionOrigin).toMatchObject({
            rootPlanInstanceId: `run:${state.run.runId}`,
            leafPlanInstanceId: "rules.window_resolution",
            stateVersion: state.stateVersion,
            timingPoint: state.timingPoint,
          });
        } else {
          expect(trace.selectedPlan?.moduleId).toBe(
            "runner.convert_run_window",
          );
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
        }
        actions.push(action);
        state = applyMeta557Step(state, action, decision.selectedChoices);
      }
      assert.ok(root);
      expect(state.run?.phase).toBe("movement");
      expect(state.run?.lastPassedIceId).toBe(encounter);
      const pumps = actions.filter((a) => a.type === "pump_breaker");
      const breaks = actions.filter((a) => a.type === "break_subroutine");
      const taxes = actions.filter(
        (a) =>
          a.type === "continue_run" &&
          Number(a.payload?.payOrEndRunSubroutinePayment) > 0,
      );
      expect(taxes.map((a) => a.payload?.payOrEndRunSubroutinePayment)).toEqual(
        [1],
      );
      expect(breaks.map((a) => a.payload?.subroutineIndex)).toEqual([1]);
      expect(pumps.map((a) => a.payload?.pumpStrengthAmount)).toEqual([
        1, 1, 1,
      ]);
      expect(initial.runner.credits - state.runner.credits).toBe(6);
      expect(state.randomCounter).toBe(initial.randomCounter);
      expect(state.runner.grip).toEqual(initial.runner.grip);
      expect(hashGameState(initial)).toBe(initialHash);
      expectMeta557Replay(initial, state);
    },
  );
  it("quotes the fixed first payment plus the remaining hard stop, not an all-break route", () => {
    const f = current();
    const pay = f.input.legalActions.find(
      (a: any) =>
        a.type === "continue_run" &&
        a.payload?.payOrEndRunSubroutinePayment === 1,
    );
    assert.ok(pay);
    const pump = f.input.legalActions.find(
      (a: any) =>
        a.type === "pump_breaker" &&
        visibleSourceDefinitionsByInstanceId(f.input.playerView)[a.source] ===
          266,
    );
    assert.ok(pump);
    expect(pureEndRunEncounterPayment(f.input, pay)).toMatchObject({
      cost: 6,
      cashCost: 6,
      liquidCreditsAfterPayment: 3,
      carriesStrengthAcrossIce: false,
    });
    expect(pump.costs).toEqual([{ credits: 1 }]);
    expect(pay.costs).toEqual([{ credits: 1 }]);
    // Paying one pump first still leaves two pumps, the two-credit hard
    // break and the one-credit tax: six in total, rather than breaking
    // that cheaper tax as well. The native D153 continuations execute the
    // same mixed-payment pricing through actual access.
    expect(pureEndRunEncounterPayment(f.input, pump)).toMatchObject({
      cost: 6,
      cashCost: 6,
      liquidCreditsAfterPayment: 3,
    });
    const p = pureEndRunEncounterPayment(f.input, pay)!;
    expect(completeCurrentEncounterEconomics(f.input, p)).toMatchObject({
      totalCost: 6,
      cashCost: 6,
    });
    expect(p.rig.find((c: any) => c.definitionId === 266)?.strength).toBe(1);
  });
  it("does not certify a full mixed response when only the first payment is funded", () => {
    const f = current();
    const control = f.input.legalActions.find(
      (a) =>
        a.type === "continue_run" &&
        a.payload?.payOrEndRunSubroutinePayment === 1,
    )!;
    expect(pureEndRunEncounterPayment(f.input, control)).toMatchObject({
      cost: 6,
    });
    f.state.runner.credits = 5;
    f.input = f.inputFor(f.state);
    const pay = f.input.legalActions.find(
      (a: any) =>
        a.type === "continue_run" &&
        a.payload?.payOrEndRunSubroutinePayment === 1,
    );
    assert.ok(pay);
    expect(pureEndRunEncounterPayment(f.input, pay)).toBeUndefined();
  });
  it("preserves the current actual break prohibition for the later hard stop", () => {
    const f = current();
    const control = f.input.legalActions.find(
      (a) =>
        a.type === "continue_run" &&
        a.payload?.payOrEndRunSubroutinePayment === 1,
    )!;
    expect(pureEndRunEncounterPayment(f.input, control)).toMatchObject({
      cost: 6,
    });
    f.state.run!.noBreakSubroutinesActive = true;
    f.input = f.inputFor(f.state);
    const pay = f.input.legalActions.find(
      (a: any) =>
        a.type === "continue_run" &&
        a.payload?.payOrEndRunSubroutinePayment === 1,
    );
    assert.ok(pay);
    expect(pureEndRunEncounterPayment(f.input, pay)).toBeUndefined();
  });
  it("does not substitute a stop head or a mismatching payment for the actual fixed payment", () => {
    const f = current();
    const stop = f.input.legalActions.find(
      (a: any) =>
        a.type === "continue_run" && a.payload?.encounterWillEndRun === true,
    );
    assert.ok(stop);
    expect(pureEndRunEncounterPayment(f.input, stop)).toBeUndefined();
    const pay = f.input.legalActions.find(
      (a: any) =>
        a.type === "continue_run" &&
        a.payload?.payOrEndRunSubroutinePayment === 1,
    );
    assert.ok(pay);
    expect(pureEndRunEncounterPayment(f.input, pay)).toMatchObject({ cost: 6 });
    assert.ok(pay.payload);
    pay.payload.payOrEndRunSubroutinePayment = 2;
    expect(pureEndRunEncounterPayment(f.input, pay)).toBeUndefined();
  });
});
