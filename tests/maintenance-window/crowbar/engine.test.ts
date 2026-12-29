import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { fixture, offer, apply, pump, isOverload, replay } from "./fixture";
import { scored } from "../running-on-borrowed-time/fixture";
import { enterTrioEncounter } from "../../cards/breaker-trio/fixture";
import { toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  untilItSmokesFixture,
  playUntilItSmokes,
  advanceSmokeRunToAccess,
} from "../../../packages/engine/src/test-fixtures/until-it-smokes-fixture";

describe("Crowbar's bound, prepaid all-subroutine overload", () => {
  it("uses the printed install/MU and strength curve, then pays once and finishes every bound break", () => {
    const f = fixture();
    expect(f.installedState.runner.credits).toBe(f.initial.runner.credits - 3);
    expect(f.installedState.runner.memoryUsed).toBe(1);
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    const pumped = pump(pump(f.state, f.breaker), f.breaker);
    expect(pumped.runner.credits).toBe(f.state.runner.credits - 4);
    expect(
      getPlayerView(pumped, "runner").own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )?.strength,
    ).toBe(6);
    const action = offer(pumped, isOverload);
    expect(action.subroutineIndexes).toEqual([0, 1]);
    expect(action.costs).toEqual([
      { credits: 1 },
      { maintenanceSourceCardId: f.breaker },
    ]);
    const broken = apply(pumped, action);
    expect(broken.runner.credits).toBe(pumped.runner.credits - 1);
    expect(broken.run!.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(broken.cardInstances[f.breaker]!.maintenance).toBe(true);
    expect(broken.run!.runnerMaintenanceEntryThisRun).toBe(true);
    expect(broken.runner.rig.programs).toContain(f.breaker);
    expect(broken.runner.memoryUsed).toBe(1);
    expect(
      getLegalActions(broken, "runner").filter((a) => a.source === f.breaker),
    ).toEqual([]);
    const passed = apply(
      broken,
      offer(broken, (a) => a.type === "continue_run"),
    );
    expect(passed.cardInstances[f.breaker]!.strengthModifier).toBe(0);
    expect(passed.cardInstances[f.breaker]!.maintenance).toBe(true);
    replay(f.initial, passed);
  });

  it("keeps an ordinary single break distinct and binds only the remaining subroutines", () => {
    const f = fixture();
    const pumped = pump(pump(f.state, f.breaker), f.breaker);
    const normal = offer(
      pumped,
      (a) => a.type === "break_subroutine" && !isOverload(a),
    );
    const one = apply(pumped, normal);
    expect(one.runner.credits).toBe(pumped.runner.credits - 1);
    expect(one.cardInstances[f.breaker]!.maintenance).toBeUndefined();
    expect(one.run!.runnerMaintenanceEntryThisRun).toBeUndefined();
    const all = offer(one, isOverload);
    expect(all.subroutineIndexes).toEqual([1]);
    const after = apply(one, all);
    expect(after.run!.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(after.runner.credits).toBe(one.runner.credits - 1);
    expect(after.cardInstances[f.breaker]!.maintenance).toBe(true);
    replay(f.initial, after);
  });

  it("includes native agenda-added subroutines in the remaining group", () => {
    const f = fixture("Bastion");
    const initial = structuredClone(f.installedState);
    scored(initial, 2);
    initial.cardInstances[f.ice]!.counters = { strain: 1 };
    let state = apply(
      initial,
      offer(
        initial,
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    state = enterTrioEncounter(state);
    state = apply(
      state,
      offer(state, (a) => a.type === "break_subroutine" && !isOverload(a)),
    );
    const action = offer(state, isOverload);
    expect(action.subroutineIndexes).toEqual([1, 2, 3]);
    const after = apply(state, action);
    expect(after.run!.brokenSubroutineIndexes).toEqual([0, 1, 2, 3]);
    expect(after.runner.credits).toBe(state.runner.credits - 1);
    expect(after.cardInstances[f.breaker]!.maintenance).toBe(true);
    replay(initial, after);
  });

  it("keeps copies independent on stacked walls and retains shutdown through run/turn end until paid maintenance", () => {
    const f = fixture("Bastion", [710, 710], 2);
    let state = pump(f.state, f.breaker);
    state = apply(
      state,
      offer(state, (a) => isOverload(a) && a.source === f.breaker),
    );
    expect(
      getLegalActions(state, "runner").some((a) => a.type === "repair_card"),
    ).toBe(false);
    state = apply(
      state,
      offer(state, (a) => a.type === "continue_run"),
    );
    state = enterTrioEncounter(state);
    expect(
      getLegalActions(state, "runner").some((a) => a.source === f.breaker),
    ).toBe(false);
    const second = f.ids[1]!;
    state = pump(state, second);
    state = apply(
      state,
      offer(state, (a) => isOverload(a) && a.source === second),
    );
    state = apply(
      state,
      offer(state, (a) => a.type === "continue_run"),
    );
    state = apply(
      state,
      offer(state, (a) => a.type === "jack_out"),
    );
    expect(state.run).toBeUndefined();
    expect(state.runner.memoryUsed).toBe(2);
    state = apply(
      state,
      offer(state, (a) => a.type === "end_turn"),
    );
    expect(
      getLegalActions(state, "runner").some((a) => a.type === "repair_card"),
    ).toBe(false);
    state = toRunnerTurn(state);
    expect(f.ids.every((id) => state.cardInstances[id]!.maintenance)).toBe(
      true,
    );
    const action = offer(
      state,
      (a) => a.type === "repair_card" && a.source === f.breaker,
    );
    expect(action.costs).toEqual([{ clicks: 1, credits: 2 }]);
    const repaired = apply(state, action);
    expect(repaired.runner.credits).toBe(state.runner.credits - 2);
    expect(repaired.runner.clicks).toBe(state.runner.clicks - 1);
    expect(repaired.cardInstances[f.breaker]!.maintenance).toBeUndefined();
    expect(repaired.cardInstances[second]!.maintenance).toBe(true);
    replay(f.initial, repaired);
  });

  it("applies Pit Crew only to normal maintenance and rechecks both resources", () => {
    const f = fixture("Bastion", [710, 677]);
    let state = pump(f.state, f.breaker);
    state = apply(state, offer(state, isOverload));
    state = apply(
      state,
      offer(state, (a) => a.type === "continue_run"),
    );
    state = apply(
      state,
      offer(state, (a) => a.type === "jack_out"),
    );
    const action = offer(
      state,
      (a) => a.type === "repair_card" && a.source === f.breaker,
    );
    expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
    for (const resource of ["clicks", "credits"] as const) {
      const poor = structuredClone(state);
      poor.runner[resource] = 0;
      expect(
        getLegalActions(poor, "runner").some(
          (a) => a.type === "repair_card" && a.source === f.breaker,
        ),
      ).toBe(false);
    }
    const after = apply(state, action);
    expect(after.runner.credits).toBe(state.runner.credits - 1);
    expect(after.cardInstances[f.breaker]!.maintenance).toBeUndefined();
    replay(f.initial, after);
  });

  it("supplies the actual overload proof to Until It Smokes, while ordinary breaks do not", () => {
    for (const overload of [false, true]) {
      const f = untilItSmokesFixture("hq", 0);
      f.state.cardInstances[f.ice]!.definitionId = 635;
      f.state.corp.credits = 20;
      const breaker = addInstalledRunnerProgramForTest(f.state, 710, "crowbar");
      f.state.runner.memoryUsed = 1;
      const initial = structuredClone(f.state);
      let state = enterTrioEncounter(playUntilItSmokes(initial));
      state = pump(state, breaker);
      if (overload) state = apply(state, offer(state, isOverload));
      else
        for (let n = 0; n < 2; n++)
          state = apply(
            state,
            offer(
              state,
              (a) => a.type === "break_subroutine" && !isOverload(a),
            ),
          );
      state = advanceSmokeRunToAccess(state);
      expect(state.run?.runnerMaintenanceEntryAtSuccess).toBe(overload);
      expect(state.run?.accessCount).toBe(overload ? 3 : 1);
      replay(initial, state);
    }
  });

  it("rejects type, strength, break prohibition, credits and stale/source/target drift before any payment", () => {
    const sentry = fixture("Cortical Scanner");
    expect(getLegalActions(sentry.state, "runner").some(isOverload)).toBe(
      false,
    );
    const f = fixture();
    const ready = pump(pump(f.state, f.breaker), f.breaker);
    const action = offer(ready, isOverload);
    for (const kind of [
      "credits",
      "strength",
      "prohibition",
      "source",
      "version",
    ] as const) {
      const state = structuredClone(ready);
      if (kind === "credits") state.runner.credits = 0;
      if (kind === "strength")
        state.cardInstances[f.breaker]!.strengthModifier = 0;
      if (kind === "prohibition") state.run!.noBreakSubroutinesActive = true;
      if (kind === "source") state.cardInstances[f.breaker]!.definitionId = 630;
      const before = hashState(state);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion:
          state.stateVersion - (kind === "version" ? 1 : 0),
      });
      expect(result.ok, kind).toBe(false);
      expect(hashState(state), kind).toBe(before);
      expect(state.cardInstances[f.breaker]!.maintenance, kind).toBeUndefined();
    }
  });
});

it("rejects the old ICE target after a real encounter change, with the breaker still usable", () => {
  const f = fixture("Bastion", [710], 2);
  let state = pump(f.state, f.breaker);
  const original = offer(state, isOverload);
  for (let n = 0; n < 2; n++)
    state = apply(
      state,
      offer(state, (a) => a.type === "break_subroutine" && !isOverload(a)),
    );
  state = apply(
    state,
    offer(state, (a) => a.type === "continue_run"),
  );
  state = enterTrioEncounter(state);
  state = pump(state, f.breaker);
  expect(validateGameState(state).ok).toBe(true);
  expect(offer(state, isOverload).payload?.iceId).not.toBe(
    original.payload?.iceId,
  );
  const before = hashState(state);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: original.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(false);
  expect(hashState(state)).toBe(before);
  expect(state.cardInstances[f.breaker]!.maintenance).toBeUndefined();
  replay(f.initial, state);
});
