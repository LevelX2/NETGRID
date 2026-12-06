import assert from "node:assert/strict";
import { afterEach, describe, expect, it } from "vitest";
import { hashGameState, getLegalActions } from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { currentEncounterCompleteSubroutineIndexes } from "../../runtime/current-encounter";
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
  return meta557Window("staged-codebreaker");
}
afterEach(releaseMeta557Windows);

describe("pairing557 full staged pay-ETR scope (SP-664)", () => {
  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])(
    "compares one shared pump with both real payments through DTO=%s restored=%s",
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
      expect(taxes).toHaveLength(0);
      expect(breaks.map((a) => a.payload?.subroutineIndex).sort()).toEqual([
        0, 1,
      ]);
      expect(
        breaks.every((a) => a.costs.every((c) => (c.credits ?? 0) === 0)),
      ).toBe(true);
      expect(pumps.map((a) => a.payload?.pumpStrengthAmount)).toEqual([1]);
      expect(initial.runner.credits - state.runner.credits).toBe(1);
      expect(state.randomCounter).toBe(initial.randomCounter);
      expect(state.runner.grip).toEqual(initial.runner.grip);
      expect(hashGameState(initial)).toBe(initialHash);
      expectMeta557Replay(initial, state);
    },
  );
  it("quotes next payment and all remaining payments separately without changing action IDs or state", () => {
    const f = current(),
      co = f.input.legalActions.find(
        (a: any) => a.type === "continue_run" && a.costs.length,
      )!;
    assert.ok(co.payload);
    const before = hashGameState(f.state);
    expect(co.payload.unbrokenSubroutineCount).toBe(1);
    expect(co.payload.encounterRemainingSubroutineCount).toBe(2);
    const beforeActions = structuredClone(f.input.legalActions);
    expect(co.expiresAtStateVersion).toBe(f.state.stateVersion);
    expect(pureEndRunEncounterPayment(f.input, co)).toMatchObject({
      cost: 2,
      cashCost: 2,
    });
    expect(hashGameState(f.state)).toBe(before);
    expect(f.input.legalActions).toEqual(beforeActions);
    const next = applyMeta557Step(f.state, co);
    expectMeta557Replay(f.state, next);
    const after = getLegalActions(next, "runner").filter(
      (a) => a.type === "continue_run",
    );
    for (const a of after) {
      expect(a.payload?.encounterRemainingSubroutineCount).toBe(1);
      expect(a.encounterRemainingSubroutineIds).toEqual(
        a.encounterSubroutineIds,
      );
    }
  });
  it("does not invent an affordable full payment from one affordable first group", () => {
    const f = current();
    const control = f.input.legalActions.find(
      (a) => a.type === "continue_run" && a.costs.length,
    )!;
    expect(pureEndRunEncounterPayment(f.input, control)).toMatchObject({
      cost: 2,
    });
    f.state.runner.credits = 1;
    f.input = f.inputFor(f.state);
    const co = f.input.legalActions.find(
      (a: any) => a.type === "continue_run" && a.costs.length,
    )!;
    expect(pureEndRunEncounterPayment(f.input, co)).toBeUndefined();
    const pump = f.input.legalActions.find(
      (a: any) =>
        a.type === "pump_breaker" &&
        visibleSourceDefinitionsByInstanceId(f.input.playerView)[a.source] ===
          226,
    )!;
    expect(pureEndRunEncounterPayment(f.input, pump)).toMatchObject({
      cost: 1,
      cashCost: 1,
    });
  });
  it("leaves a partial group explicitly unavailable as a whole-encounter quote without the Engine scope", () => {
    const f = current();
    expect(currentEncounterCompleteSubroutineIndexes(f.input)?.size).toBe(2);
    for (const a of f.input.legalActions) {
      delete a.encounterRemainingSubroutineIds;
      delete a.payload?.encounterRemainingSubroutineCount;
    }
    expect(currentEncounterCompleteSubroutineIndexes(f.input)).toBeUndefined();
    const co = f.input.legalActions.find(
      (a: any) => a.type === "continue_run" && a.costs.length,
    )!;
    expect(pureEndRunEncounterPayment(f.input, co)).toBeUndefined();
  });
  it.each(["count", "duplicate", "unknown", "omit-next", "stale"])(
    "rejects inconsistent complete scope: %s",
    (kind) => {
      const f = current();
      expect(currentEncounterCompleteSubroutineIndexes(f.input)?.size).toBe(2);
      for (const a of f.input.legalActions.filter(
        (a: any) => a.type === "continue_run",
      )) {
        assert.ok(a.payload);
        assert.ok(a.encounterSubroutineIds);
        assert.ok(a.encounterRemainingSubroutineIds);
        if (kind === "count") a.payload.encounterRemainingSubroutineCount = 1;
        if (kind === "duplicate")
          a.encounterRemainingSubroutineIds = [
            ...a.encounterSubroutineIds,
            ...a.encounterSubroutineIds,
          ];
        if (kind === "unknown")
          a.encounterRemainingSubroutineIds = [
            ...a.encounterSubroutineIds,
            "foreign",
          ];
        if (kind === "omit-next") {
          const later = a.encounterRemainingSubroutineIds[1];
          assert.ok(later);
          a.encounterRemainingSubroutineIds = [later];
          a.payload.encounterRemainingSubroutineCount = 1;
        }
        if (kind === "stale") a.expiresAtStateVersion--;
      }
      expect(() => currentEncounterCompleteSubroutineIndexes(f.input)).toThrow(
        /missing_action_semantics/,
      );
    },
  );
  it("compares the proven current saving while preserving unknown inner ICE and strength boundaries", () => {
    const f = current();
    const rd = f.input.playerView.servers.find((s) => s.id === "rd");
    assert.ok(rd);
    expect(rd.ice.some((c) => !c.known || !c.rezzed)).toBe(true);
    const pump = f.input.legalActions.find(
      (a: any) =>
        a.type === "pump_breaker" &&
        visibleSourceDefinitionsByInstanceId(f.input.playerView)[a.source] ===
          226,
    );
    assert.ok(pump);
    const payment = pureEndRunEncounterPayment(f.input, pump)!;
    expect(completeCurrentEncounterEconomics(f.input, payment)).toMatchObject({
      totalCost: 1,
      cashCost: 1,
    });
    expect(
      completeCurrentEncounterEconomics(f.input, {
        ...payment,
        carriesStrengthAcrossIce: true,
      }),
    ).toBeUndefined();
    expect(
      completeCurrentEncounterEconomics(f.input, {
        ...payment,
        budget: { ...payment.budget, paymentSupportCreditsGained: 1 },
      }),
    ).toBeUndefined();
  });
});
