import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  activateAllAtOnce,
  addAllAtOnceGripCard,
  advanceAllAtOnceRun,
  allAtOnceFixture,
  jackOutAllAtOnceRun,
} from "../../test-fixtures/all-at-once-fixture";

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(result).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(after),
  });
}
function offers(state: GameState, source = "all_at_once") {
  return getLegalActions(state, "runner").filter(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}

describe("Panorama 2.0: a paid central run survives its source's overload", () => {
  it.each(["hq", "rd"] as const)(
    "pays installation and one activation, accesses three stored %s cards plus the root, and replays without leaks",
    (server) => {
      const f = allAtOnceFixture();
      expect(f.state.runner).toMatchObject({
        credits: 16,
        clicks: 3,
        memoryUsed: 1,
      });
      const root = addRezzedCorpRootForTest(f.state, 28, server, "root");
      f.state.cardInstances[root]!.rezzed = false;
      f.state.cardInstances[root]!.faceup = false;
      const before = structuredClone(f.state);
      expect(
        offers(before)
          .map((a) => a.payload?.serverId)
          .sort(),
      ).toEqual(["hq", "rd"]);
      let state = activateAllAtOnce(before, server);
      expect(state.runner).toMatchObject({
        credits: 16,
        clicks: 2,
        memoryUsed: 1,
      });
      expect(state.cardInstances[f.source]!.maintenance).toBe(true);
      expect(state.run?.runnerMaintenanceEntryThisRun).toBeUndefined();
      expect(
        getLegalActions(state, "runner").some((a) => a.source === f.source),
      ).toBe(false);
      for (const side of ["runner", "corp"] as const) {
        const view = JSON.stringify(getPlayerView(state, side));
        for (const id of side === "runner"
          ? [...state.corp.hq, ...state.corp.rd]
          : state.runner.grip)
          expect(view).not.toContain(`"${id}"`);
      }
      state = advanceAllAtOnceRun(state);
      expect(state.run).toMatchObject({
        successful: true,
        accessCount: 3,
        successfulRunEffectTargetServerId: server,
      });
      expect(state.run!.breach!.queue).toHaveLength(4);
      expect(state.run!.breach!.queue.filter((entry) => entry.zone === server)).toHaveLength(3);
      expect(state.run!.breach!.queue.filter((entry) => entry.cardInstanceId === root)).toHaveLength(1);
      expect(state.corp[server]).toEqual(before.corp[server]);
      replay(before, state);
    },
  );

  it("combines R&D Interface with the bound bonus and caps access at available stored cards", () => {
    const f = allAtOnceFixture();
    const interfaceId = addAllAtOnceGripCard(f.state, 351, "interface");
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === interfaceId,
    );
    const before = structuredClone(f.state);
    const state = advanceAllAtOnceRun(activateAllAtOnce(f.state, "rd"));
    expect(state.run!.accessCount).toBe(4);
    expect(state.run!.breach!.queue).toHaveLength(4);
    replay(before, state);
    const small = allAtOnceFixture();
    while (small.state.corp.hq.length > 2) {
      const id = small.state.corp.hq.pop()!;
      small.state.corp.rd.push(id);
      small.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const limited = advanceAllAtOnceRun(activateAllAtOnce(small.state));
    expect(limited.run!.breach!.queue).toHaveLength(2);
    replay(small.state, limited);
  });

  it("rejects unaffordable, overloaded and stale routes without partial costs", () => {
    const f = allAtOnceFixture();
    addRezzedCorpRootForTest(f.state, 544, "r1", "run_tax");
    const ice = addRezzedCorpIceForTest(f.state, 465, "hq", "exit_window");
    f.state.cardInstances[ice]!.rezzed = false;
    f.state.cardInstances[ice]!.faceup = false;
    const action = offers(f.state)[0]!;
    f.state.runner.credits = 0;
    expect(offers(f.state)).toEqual([]);
    const before = hashState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
    expect(f.state.cardInstances[f.source]!.maintenance).toBeUndefined();
    f.state.runner.credits = 1;
    const paid = activateAllAtOnce(f.state);
    expect(paid.runner.credits).toBe(0);
    expect(paid.runner.clicks).toBe(f.state.runner.clicks - 1);
    const ended = jackOutAllAtOnceRun(paid);
    expect(offers(ended)).toEqual([]);
    const stale = applyAction(ended, {
      matchId: ended.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(stale.ok).toBe(false);
    replay(f.state, ended);
  });

  it.each([false, true])(
    "retains the chosen fort through actual deflection (return: %s)",
    (returnToTarget) => {
      const f = allAtOnceFixture();
      addRezzedCorpIceForTest(f.state, 14, "hq", "outbound");
      addRezzedCorpIceForTest(f.state, 14, "rd", "inbound");
      f.state.corp.credits = 6;
      const before = structuredClone(f.state);
      let state = advanceAllAtOnceRun(activateAllAtOnce(f.state));
      expect(state.pendingChoice?.source).toContain("classic_deflector");
      state = advanceAllAtOnceRun(applyChoices(state, "corp", ["server_rd"]));
      expect(state.pendingChoice?.source).toContain("classic_deflector");
      if (returnToTarget) {
        state = advanceAllAtOnceRun(applyChoices(state, "corp", ["server_hq"]));
        expect(state.pendingChoice?.source).toContain("classic_deflector");
      }
      state = advanceAllAtOnceRun(applyChoices(state, "corp", ["decline"]));
      expect(state.run).toMatchObject({
        successful: true,
        attackedServerId: returnToTarget ? "hq" : "rd",
        accessCount: returnToTarget ? 3 : 1,
      });
      expect(state.run!.breach!.queue).toHaveLength(returnToTarget ? 3 : 1);
      replay(before, state);
    },
  );

  it("keeps the paid bonus after source loss, without a passive bonus from other copies", () => {
    const f = allAtOnceFixture();
    addInstalledRunnerProgramForTest(f.state, 701, "another_copy");
    f.state.runner.memoryUsed++;
    let state = activateAllAtOnce(f.state);
    state.runner.rig.programs = state.runner.rig.programs.filter(
      (id) => id !== f.source,
    );
    state.runner.heap.push(f.source);
    state.cardInstances[f.source]!.zone = { side: "runner", zone: "heap" };
    delete state.cardInstances[f.source]!.maintenance;
    state.runner.memoryUsed--;
    const before = structuredClone(state);
    state = advanceAllAtOnceRun(state);
    expect(state.run!.breach!.queue).toHaveLength(3);
    replay(before, state);
  });

  it.each([false, true])(
    "pays maintenance after failure, preserves MU and other markers, and reactivates (discount: %s)",
    (discount) => {
      const f = allAtOnceFixture();
      if (discount) {
        const crew = addAllAtOnceGripCard(f.state, 677, "crew");
        f.state = apply(
          f.state,
          "runner",
          (a) => a.type === "install_card" && a.source === crew,
        );
      }
      f.state.runner.clicks = 5;
      const ice = addRezzedCorpIceForTest(f.state, 465, "hq", "exit_window");
      f.state.cardInstances[ice]!.rezzed = false;
      f.state.cardInstances[ice]!.faceup = false;
      f.state.cardInstances[f.source]!.counters = { virus: 2 };
      const before = structuredClone(f.state);
      let state = jackOutAllAtOnceRun(activateAllAtOnce(f.state));
      expect(state.cardInstances[f.source]!.maintenance).toBe(true);
      expect(state.runner.memoryUsed).toBe(1);
      const credits = state.runner.credits;
      const repair = getLegalActions(state, "runner").find(
        (a) => a.type === "repair_card" && a.source === f.source,
      )!;
      state = apply(state, "runner", (a) => a.actionId === repair.actionId);
      expect(state.runner.credits).toBe(credits - (discount ? 1 : 2));
      expect(state.runner.clicks).toBe(3);
      expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
      expect(state.cardInstances[f.source]!.counters).toEqual({ virus: 2 });
      expect(offers(state)).toHaveLength(2);
      state = advanceAllAtOnceRun(activateAllAtOnce(state, "rd"));
      expect(state.run!.breach!.queue).toHaveLength(3);
      replay(before, state);
    },
  );

  it("binds a bank payment continuation to the same target and bonus without a second action or overload", () => {
    const f = allAtOnceFixture();
    const bank = addAllAtOnceGripCard(f.state, 210, "bank");
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === bank,
    );
    addRezzedCorpRootForTest(f.state, 544, "r1", "tax");
    f.state.runner.credits = 0;
    const before = structuredClone(f.state);
    let state = activateAllAtOnce(f.state, "rd");
    expect(state.run).toBeUndefined();
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.cardInstances[f.source]!.maintenance).toBe(true);
    expect(
      state.runnerCostPenaltySupportWindow?.prepaidRunContinuation,
    ).toMatchObject({ sourceCardInstanceId: f.source, targetServerId: "rd" });
    state = apply(
      state,
      "runner",
      (a) => a.source === bank && a.costs.every((c) => !c.credits),
    );
    state = activateAllAtOnce(state, "rd");
    expect(state.runner.credits).toBe(1);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    state = advanceAllAtOnceRun(state);
    expect(state.run).toMatchObject({
      accessCount: 3,
      successfulRunEffectTargetServerId: "rd",
    });
    expect(state.run!.breach!.queue).toHaveLength(3);
    replay(before, state);
  });
});
