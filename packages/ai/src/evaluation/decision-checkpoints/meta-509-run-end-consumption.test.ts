import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState, LegalAction } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { applyDeterministicEngineStep } from "../current-engine-step.test-support";
import {
  pureEndRunEncounterPayment,
  pureEndRunEncounterEconomics,
} from "../../runner/run-window/run-window-pure-etr-economics";

function load(key: string) {
  return readCompactReplay(
    new URL(
      "./fixtures/meta-ten-repairs/509-" + key + ".json",
      import.meta.url,
    ),
  );
}
function loadRecord(key: string) {
  return JSON.parse(
    readFileSync(
      new URL(`./fixtures/meta-ten-repairs/509-${key}.json`, import.meta.url),
      "utf8",
    ),
  );
}
function engineInput(
  key: string,
  state = loadRecord(key + "-engine") as GameState,
) {
  const cp = load(key);
  const view = getPlayerView(state, "runner");
  const input = {
    ...cp.input,
    playerView: view,
    legalActions: view.legalActions,
  };
  return { cp, state, input: { ...input, ...buildAiDecisionInputDto(input) } };
}
function decide(key: string) {
  const { cp, state, input } = engineInput(key);
  expect(hashGameState(state)).toBe(cp.stateHash);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const result = chooseAiAction(input);
  assert.ok(result.actionId, "native decision must select an action");
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  const pf = result.decisionDebug!.planFirstDecision!;
  const { root, executor } = expectCurrentPlanBinding(input, result, {
    root: "runner.pressure_central",
    executor: "runner.convert_run_window",
  });
  expect(root.dedupeKey).toBe("central:rd");
  expect(executor.dedupeKey).toBe("run:" + state.run!.runId);
  expect(pf.selectedStep?.parentInstanceId).toBe(root.instanceId);
  expect(pf.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: cp.stateVersion,
    stepId: pf.selectedStep!.stepId,
    planInstanceId: pf.leafExecutorInstanceId,
  });
  expect(
    input.legalActions.find(
      (a: { actionId: string }) => a.actionId === result.actionId,
    )?.expiresAtStateVersion,
  ).toBe(cp.stateVersion);
  return { ...result, actionId: result.actionId, input, state };
}
function economics(input: AiDecisionInput, id: string) {
  const action = input.legalActions.find((a) => a.actionId === id)!;
  expect(action).toBeDefined();
  const payment = pureEndRunEncounterPayment(input, action);
  expect(payment).toBeDefined();
  const value = pureEndRunEncounterEconomics(input, payment!);
  expect(value).toBeDefined();
  return value!;
}
afterEach(resetResidentPlanPortfolioMemory);

it("retains the native unused universal source at equal complete current path cost", () => {
  const d = decide("g8d112");
  const early = d.input.playerView.own.rig!.find((c) => c.definitionId === 31)!;
  expect(
    d.input.legalActions.find((a) => a.actionId === d.actionId),
  ).toMatchObject({
    type: "pump_breaker",
    source: early.instanceId,
    costs: [{ credits: 2 }],
    payload: { iceId: publicInstallationOf(d.state, d.state.run!.encounteredIceId!) },
  });
  const selected = economics(d.input, d.actionId);
  const universal = d.input.playerView.own.rig!.find(
    (c) => c.definitionId === 35,
  )!;
  const alternative = d.input.legalActions.find(
    (a) =>
      a.type === "pump_breaker" &&
      a.source === universal.instanceId &&
      a.payload?.iceId === publicInstallationOf(d.state, d.state.run!.encounteredIceId!),
  )!;
  expect(alternative.costs).toEqual([{ credits: 1 }]);
  const rent = economics(d.input, alternative.actionId);
  expect(selected).toMatchObject({
    totalCost: 4,
    liquidCreditsAfterPath: 9,
    newRunEndTrashSourceCount: 0,
  });
  expect(rent).toMatchObject({
    totalCost: 4,
    liquidCreditsAfterPath: 9,
    newRunEndTrashSourceCount: 1,
  });
  expect(selected.value).toBeGreaterThan(rent.value);
});
it("pays the offered Pay-or-ETR credit instead of newly consuming Rent-I-Con at the same cash cost", () => {
  const d = decide("g13d22");
  const payment = d.input.legalActions.find(
    (a) => a.payload?.payOrEndRunSubroutinePayment === 1,
  )!;
  expect(d.actionId).toBe(payment.actionId);
  const rent = d.input.playerView.own.rig!.find((c) => c.definitionId === 35)!;
  const breaking = d.input.legalActions.find(
    (a: { type: string; source: string }) =>
      a.type === "break_subroutine" && a.source === rent.instanceId,
  )!;
  expect(economics(d.input, payment.actionId)).toMatchObject({
    totalCost: 1,
    liquidCreditsAfterPath: 3,
    newRunEndTrashSourceCount: 0,
  });
  expect(economics(d.input, breaking.actionId)).toMatchObject({
    totalCost: 1,
    liquidCreditsAfterPath: 3,
    newRunEndTrashSourceCount: 1,
  });
  expect(economics(d.input, payment.actionId).value).toBeGreaterThan(
    economics(d.input, breaking.actionId).value,
  );
  const consumed = applyAction(d.state, {
    matchId: d.state.matchId,
    side: "runner",
    actionId: breaking.actionId,
    clientKnownStateVersion: d.state.stateVersion,
  });
  if (!consumed.ok) throw Error(consumed.error.message);
  expect(
    getPlayerView(consumed.state, "runner").run
      ?.runEndTrashUsedBreakerIdsThisRun,
  ).toContain(rent.instanceId);
});
it.each(["g8d113", "g8d114", "g12d199"])(
  "keeps the actually cheaper native source after sunk payments or necessary gate coverage at %s",
  (key) => {
    const d = decide(key);
    const rent = d.input.playerView.own.rig!.find(
      (c) => c.definitionId === 35,
    )!;
    const action = d.input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(action).toMatchObject({
      type: key === "g8d113" ? "pump_breaker" : "break_subroutine",
      source: rent.instanceId,
      costs: [{ credits: 1 }],
      payload: { iceId: publicInstallationOf(d.state, d.state.run!.encounteredIceId!) },
    });
    if (key !== "g8d113") expect(action.payload?.subroutineIndex).toBe(0);
  },
);
it("counts an already bound source once, leaves it usable in the same run, and projects no private hand", () => {
  const selected = decide("g8d119");
  expect(
    economics(selected.input, selected.actionId).newRunEndTrashSourceCount,
  ).toBe(0);
  const { input, state, cp } = engineInput("g8d119");
  const rent = input.playerView.own.rig!.find((c) => c.definitionId === 35)!;
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(state, side);
    expect(view.opponent).not.toHaveProperty("gripOrHq");
    const expectedRef = side === "runner" ? rent.instanceId : publicInstallationOf(state, rent.instanceId);
    expect(view.run?.runEndTrashUsedBreakerIdsThisRun).toEqual([expectedRef]);
    expect(
      buildAiDecisionInputDto({
        ...cp.input,
        side,
        playerView: view,
        legalActions: view.legalActions,
      }).playerView.run?.runEndTrashUsedBreakerIdsThisRun,
    ).toEqual([expectedRef]);
  }
  const payment = input.legalActions.find(
    (a: { type: string; source: string }) =>
      a.type === "break_subroutine" && a.source === rent.instanceId,
  )!;
  expect(economics(input, payment.actionId).newRunEndTrashSourceCount).toBe(0);
  expect(
    input.playerView.own.rig!.some(
      (c: { instanceId: string }) => c.instanceId === rent.instanceId,
    ),
  ).toBe(true);
});
it("does not count preservation when actual visible inner Gate coverage still consumes the same source", () => {
  const state = loadRecord("g8d112-engine") as GameState;
  const hq = state.corp.servers.find((s) => s.id === "hq")!;
  const rd = state.corp.servers.find((s) => s.id === "rd")!;
  const gate = hq.ice[1]!,
    snow = rd.ice[0]!;
  expect(state.cardInstances[gate]!.definitionId).toBe(97);
  expect(state.cardInstances[snow]!.definitionId).toBe(96);
  hq.ice[1] = snow;
  rd.ice[0] = gate;
  state.cardInstances[snow]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  state.cardInstances[gate]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "rd",
  };
  state.cardInstances[gate]!.faceup = true;
  state.cardInstances[gate]!.rezzed = true;
  const { input } = engineInput("g8d112", state);
  const early = input.legalActions.find(
    (a: { type: string; source: string }) =>
      a.type === "pump_breaker" &&
      state.cardInstances[a.source]?.definitionId === 31,
  )!;
  const rent = input.legalActions.find(
    (a: { type: string; source: string }) =>
      a.type === "pump_breaker" &&
      state.cardInstances[a.source]?.definitionId === 35,
  )!;
  expect(economics(input, early.actionId).newRunEndTrashSourceCount).toBe(1);
  expect(economics(input, rent.actionId).newRunEndTrashSourceCount).toBe(1);
});
it.each([
  ["g8d112", "retained-rent-current-encounter-control", 9],
  ["g13d22", "pay-or-etr-retained-rent-control", 2],
] as const)(
  "keeps the actual current run/access/bank control at %s",
  (key, control, credits) => {
    let state = loadRecord(key + "-engine") as GameState;
    expect(hashGameState(state)).toBe(load(key).stateHash);
    for (const row of loadRecord(control).rows) {
      const historicalId = row.actionId ?? row.id;
      let id = historicalId;
      // These stored controls predate opaque public installation/access refs.
      // Migrate only the identified step and validate its physical encounter.
      if (key === "g8d112" && state.stateVersion === 111 &&
          historicalId === "rj.c6y.c6y.c6y.c2tq.41") {
        expect(state.run!.encounteredIceId).toBe("c2tq");
        id = historicalId.replace(".c2tq.", `.${publicInstallationOf(state, "c2tq")}.`);
      }
      if (key === "g8d112" && state.stateVersion === 112 &&
          historicalId === "r3.c6y.c6y.c6y.c2tq.0.0.40") {
        expect(state.run!.encounteredIceId).toBe("c2tq");
        id = historicalId.replace(".c2tq.", `.${publicInstallationOf(state, "c2tq")}.`);
      }
      if (key === "g8d112" && state.stateVersion === 117 &&
          historicalId === "r3.c6y.c6y.c6y.clj.0.0.40") {
        expect(state.run!.encounteredIceId).toBe("clj");
        id = historicalId.replace(".clj.", `.${publicInstallationOf(state, "clj")}.`);
      }
      if (key === "g13d22" && state.stateVersion === 24 &&
          historicalId === "rv.c3kn.1") {
        expect(state.run!.accessedCardId).toBe("c3kn");
        id = "rv.current-access.1";
      }
      expect(
        getLegalActions(state, state.activeSide).some(
          (a) =>
            a.actionId === id && a.expiresAtStateVersion === state.stateVersion,
        ),
        `control ${key}: state ${state.stateVersion} historical ${id} current ${getLegalActions(state,state.activeSide).map(a=>a.actionId).join(",")}`,
      ).toBe(true);
      const request = {
        matchId: state.matchId,
        side: state.activeSide,
        actionId: id,
        clientKnownStateVersion: state.stateVersion,
        ...(row.choices ? { selectedChoices: row.choices } : {}),
      };
      state = applyDeterministicEngineStep(state, request);
    }
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(credits);
    expect(
      getPlayerView(state, "runner").own.rig?.some(
        (c) => c.definitionId === 35,
      ),
    ).toBe(true);
  },
);
it("rejects malformed public used-source bindings and never binds pump-only use", () => {
  const { input } = engineInput("g8d113");
  expect(
    input.playerView.run?.runEndTrashUsedBreakerIdsThisRun,
  ).toBeUndefined();
  for (const ids of [["x", "x"], [""], [3], "x"]) {
    const bad = structuredClone(input);
    // @ts-expect-error Deliberately include non-string IDs and a scalar in the public DTO.
    bad.playerView.run!.runEndTrashUsedBreakerIdsThisRun = ids;
    expect(() => buildAiDecisionInputDto(bad)).toThrow(
      "Invalid Engine public run-end breaker usage.",
    );
  }
});
it("requires exact offered open continuation payment and rejects an unknown inner path", () => {
  const { input } = engineInput("g13d22");
  const action = input.legalActions.find(
    (a) =>
      a.type === "continue_run" &&
      a.payload?.payOrEndRunSubroutinePayment === 1 &&
      a.payload.encounterWillEndRun === false,
  )!;
  expect(action.payOrEndRunSubroutineIndexes).toEqual([0]);
  expect(pureEndRunEncounterPayment(input, action)).toBeDefined();
  for (const altered of [
    { ...action, payload: { ...action.payload, encounterWillEndRun: true } },
    {
      ...action,
      payload: { ...action.payload, payOrEndRunSubroutinePayment: 2 },
    },
    { ...action, payOrEndRunSubroutineIndexes: [1] },
  ]) {
    expect(pureEndRunEncounterPayment(input, altered)).toBeUndefined();
  }
  expect(() =>
    pureEndRunEncounterPayment(input, {
      ...action,
      payOrEndRunSubroutineIndexes: [0, NaN],
    }),
  ).toThrow("Invalid Engine subroutine indexes.");
  const state = loadRecord("g8d112-engine") as GameState;
  const snow = state.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(state.cardInstances[snow]!.definitionId).toBe(96);
  state.cardInstances[snow]!.rezzed = false;
  state.cardInstances[snow]!.faceup = false;
  const unknown = engineInput("g8d112", state).input;
  const early = unknown.legalActions.find(
    (a: { type: string; source: string }) =>
      a.type === "pump_breaker" &&
      state.cardInstances[a.source]?.definitionId === 31,
  )!;
  const payment = pureEndRunEncounterPayment(unknown, early);
  expect(payment).toBeDefined();
  expect(pureEndRunEncounterEconomics(unknown, payment!)).toBeUndefined();
});

it("does not charge a fixed break source twice and requires its actual capability binding", () => {
  const { input } = engineInput("g13d22");
  const rent = input.legalActions.find(
    (a: LegalAction) => a.type === "break_subroutine",
  )!;
  input.playerView.run!.runEndTrashUsedBreakerIdsThisRun = [rent.source!];
  expect(economics(input, rent.actionId).newRunEndTrashSourceCount).toBe(0);
  const malformed = structuredClone(input);
  const offered = malformed.legalActions.find(
    (a: LegalAction) => a.actionId === rent.actionId,
  )!;
  delete offered.abilityRef;
  expect(() => pureEndRunEncounterPayment(malformed, offered)).toThrow(
    "missing_action_semantics",
  );
});

it.each(["source", "capability", "binding"] as const)(
  "rejects an unbound current Break consumption %s",
  (kind) => {
    const { input } = engineInput("g13d22");
    const rent = input.playerView.own.rig!.find((c) => c.definitionId === 35)!;
    const action = input.legalActions.find(
      (a: { type: string; source: string }) =>
        a.type === "break_subroutine" && a.source === rent.instanceId,
    )!;
    if (
      !action.abilityRef ||
      !action.payload?.cardImplementationCapabilityBindingKind
    )
      throw Error("Break has no current ability binding");
    if (kind === "source")
      action.abilityRef.sourceCardInstanceId = "other-program";
    if (kind === "capability") action.abilityRef.sourceAbilityId++;
    if (kind === "binding")
      delete action.payload.cardImplementationCapabilityBindingKind;
    expect(() => pureEndRunEncounterPayment(input, action)).toThrow(
      expect.objectContaining({ code: "missing_action_semantics" }),
    );
  },
);
