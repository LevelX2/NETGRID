import { describe, expect, it } from "vitest";
import { RUNNER_RUN_START_EXPOSURE_SOURCE, type GameState } from "@netgrid/shared";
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
  untilItSmokesFixture,
  playUntilItSmokes,
  resolveSmokeExposure,
  advanceSmokeRunToAccess,
} from "../../test-fixtures/until-it-smokes-fixture";
import { payMaintenanceEntryCost } from "../../mechanics/maintenance-state";
import { toPublicEventForSide } from "../../game/view/public-event-view";

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}

describe("Until It Smokes: overload during the bound central run", () => {
  it.each(["hq", "rd"] as const)(
    "pays one action and credit, adds two stored %s accesses and preserves root access, privacy and replay",
    (server) => {
      const f = untilItSmokesFixture(server);
      const root = addRezzedCorpRootForTest(f.state, 28, server, "root");
      f.state.cardInstances[root]!.rezzed = false;
      f.state.cardInstances[root]!.faceup = false;
      const before = structuredClone(f.state);
      expect(
        getLegalActions(f.state, "runner")
          .filter((a) => a.source === f.eventId)
          .map((a) => a.payload?.serverId)
          .sort(),
      ).toEqual(["hq", "rd"]);
      let state = playUntilItSmokes(f.state, server);
      expect(state.runner.credits).toBe(19);
      expect(state.runner.credits).toBe(before.runner.credits - 1);
      expect(state.runner.heap).toContain(f.eventId);
      expect(state.runner.grip).toEqual(before.runner.grip.filter((id) => id !== f.eventId));
      expect(state.runner.clicks).toBe(before.runner.clicks - 1);
      expect(state.run?.accessCount).toBe(1);
      expect(state.pendingChoice?.source).toBe(RUNNER_RUN_START_EXPOSURE_SOURCE);
      for (const side of ["runner", "corp"] as const) {
        const view = JSON.stringify(getPlayerView(state, side));
        const events = JSON.stringify(
          state.eventLog
            .slice(before.eventLog.length)
            .map((e) => toPublicEventForSide(e, side)),
        );
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden) {
          expect(view).not.toContain(`"${id}"`);
          expect(events).not.toContain(`"${id}"`);
        }
      }
      const beforeExposure = state;
      state = resolveSmokeExposure(state);
      expect(state.runner.credits).toBe(beforeExposure.runner.credits - 1);
      expect(state.runner.clicks).toBe(beforeExposure.runner.clicks);
      expect(state.cardInstances[f.lamps[0]!]!.maintenance).toBe(true);
      expect(state.runner.credits).toBe(18);
      state = advanceSmokeRunToAccess(state);
      expect(state.run).toMatchObject({
        successful: true,
        accessCount: 3,
        runnerMaintenanceEntryAtSuccess: true,
      });
      expect(state.run?.breach?.queue).toHaveLength(4);
      expect(state.run?.breach?.queue.filter((entry) => entry.zone === server)).toHaveLength(3);
      expect(state.run?.breach?.queue.filter((entry) => entry.cardInstanceId === root)).toHaveLength(1);
      replay(before, state);
    },
  );

  it.each([
    "no_tool",
    "declined",
    "old_marker",
    "earlier_entry",
    "corp_entry",
    "strain",
  ] as const)(
    "keeps normal access for %s without adding a play prerequisite",
    (reason) => {
      const f = untilItSmokesFixture("hq", reason === "no_tool" ? 0 : 1);
      if (reason === "old_marker")
        f.state.cardInstances[f.lamps[0]!]!.maintenance = true;
      if (reason === "earlier_entry")
        payMaintenanceEntryCost(f.state, f.lamps[0]!);
      if (reason === "strain")
        f.state.cardInstances[f.ice]!.counters = { strain: 2 };
      const corpSource =
        reason === "corp_entry"
          ? addRezzedCorpIceForTest(f.state, 658, "rd", "corp_overload")
          : undefined;
      let state = playUntilItSmokes(f.state);
      if (corpSource) payMaintenanceEntryCost(state, corpSource);
      const before = structuredClone(state);
      state = advanceSmokeRunToAccess(resolveSmokeExposure(state, false));
      expect(state.run).toMatchObject({
        successful: true,
        accessCount: 1,
        runnerMaintenanceEntryAtSuccess: false,
      });
      expect(state.run?.breach?.queue).toHaveLength(1);
      replay(before, state);
    },
  );

  it("counts another entry in the same turn, caps multiple sources at two extra cards, and retains the fact after source loss", () => {
    const f = untilItSmokesFixture("hq", 2);
    const old = addInstalledRunnerProgramForTest(f.state, 679, "earlier_lamp");
    f.state.runner.memoryUsed++;
    payMaintenanceEntryCost(f.state, old);
    let state = resolveSmokeExposure(playUntilItSmokes(f.state));
    expect(f.lamps.every((id) => state.cardInstances[id]!.maintenance)).toBe(
      true,
    );
    expect(state.runner.credits).toBe(17);
    // Source lifecycle no longer matters once its real cost has been paid.
    for (const id of f.lamps) {
      state.runner.rig.programs = state.runner.rig.programs.filter(
        (p) => p !== id,
      );
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      delete state.cardInstances[id]!.maintenance;
    }
    state.runner.memoryUsed = 1;
    const before = structuredClone(state);
    state = advanceSmokeRunToAccess(state);
    expect(state.run?.accessCount).toBe(3);
    replay(before, state);
  });

  it("does not transfer the overload proof to a subsequent run after jack-out", () => {
    const f = untilItSmokesFixture();
    const before = structuredClone(f.state);
    let state = resolveSmokeExposure(playUntilItSmokes(f.state));
    state = apply(state, "corp", (a) => a.type === "decline_rez");
    state = apply(state, "runner", (a) => a.type === "jack_out");
    expect(state.run).toBeUndefined();
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(state.run?.runnerMaintenanceEntryThisRun).toBeUndefined();
    state = advanceSmokeRunToAccess(state);
    expect(state.run?.accessCount).toBe(1);
    replay(before, state);
  });

  it("loses the bonus after genuine deflection to another fort", () => {
    const f = untilItSmokesFixture();
    addRezzedCorpRootForTest(f.state, 7, "r1", "remote_agenda");
    addRezzedCorpIceForTest(f.state, 18, "hq", "deflector");
    const before = structuredClone(f.state);
    const state = advanceSmokeRunToAccess(
      resolveSmokeExposure(playUntilItSmokes(f.state)),
    );
    expect(state.run).toMatchObject({
      attackedServerId: "r1",
      successful: true,
      accessCount: 1,
    });
    expect(state.run?.conditionalAccessBonus).toBeUndefined();
    replay(before, state);
  });

  it("keeps the original target through an actual deflection away and back", () => {
    const f = untilItSmokesFixture();
    addRezzedCorpIceForTest(f.state, 14, "hq", "outbound");
    addRezzedCorpIceForTest(f.state, 14, "rd", "inbound");
    f.state.corp.credits = 6;
    const before = structuredClone(f.state);
    let state = advanceSmokeRunToAccess(
      resolveSmokeExposure(playUntilItSmokes(f.state)),
    );
    for (const destination of ["rd", "hq"] as const) {
      expect(state.pendingChoice?.source).toContain("classic_deflector");
      state = applyChoices(state, "corp", [`server_${destination}`]);
      expect(state.run?.attackedServerId).toBe(destination);
      state = advanceSmokeRunToAccess(state);
    }
    state = applyChoices(state, "corp", ["decline"]);
    state = advanceSmokeRunToAccess(state);
    expect(state.run).toMatchObject({
      attackedServerId: "hq",
      successful: true,
      accessCount: 3,
      successfulRunEffectTargetServerId: "hq",
    });
    replay(before, state);
  });

  it("freezes the event fact before a post-success reaction, not after that reaction completes", () => {
    const f = untilItSmokesFixture();
    addRezzedCorpRootForTest(f.state, 23, "r1", "response_team");
    let state = advanceSmokeRunToAccess(
      resolveSmokeExposure(playUntilItSmokes(f.state), false),
    );
    expect(state.pendingChoice?.source).toContain(
      "classic.indiscriminate_response_team:",
    );
    expect(state.run?.runnerMaintenanceEntryAtSuccess).toBe(false);
    // Exercise the neutral cost boundary while the successful-run reaction
    // suspends access. Even a real entry now is outside the qualifying period.
    payMaintenanceEntryCost(state, f.lamps[0]!);
    expect(state.run?.runnerMaintenanceEntryThisRun).toBeUndefined();
    const before = structuredClone(state);
    state = applyChoices(state, "corp", ["decline"]);
    state = advanceSmokeRunToAccess(state);
    expect(state.run).toMatchObject({
      successful: true,
      accessCount: 1,
      runnerMaintenanceEntryAtSuccess: false,
    });
    replay(before, state);
  });

  it("adds to an installed access modifier without adding extra root accesses", () => {
    const f = untilItSmokesFixture();
    const id = "smoke_hq_interface";
    f.state.cardInstances[id] = {
      ...f.state.cardInstances[f.lamps[0]!]!,
      instanceId: id,
      definitionId: 341,
    };
    f.state.runner.rig.hardware.push(id);
    addRezzedCorpRootForTest(f.state, 28, "hq", "root");
    const before = structuredClone(f.state);
    const state = advanceSmokeRunToAccess(
      resolveSmokeExposure(playUntilItSmokes(f.state)),
    );
    // HQ Interface is added by the canonical breach owner, after the run bonus.
    expect(state.run?.accessCount).toBe(3);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      effectiveAccessCount: 5,
      serverCardsTotal: 4,
      installedUpgradesTotal: 1,
    });
    expect(state.run?.breach?.queue).toHaveLength(5);
    replay(before, state);
  });

  it.each([0, 1, 2])(
    "caps stored access at %s available cards without multiplying root access",
    (count) => {
      const f = untilItSmokesFixture();
      for (const id of f.state.corp.hq.slice(count)) {
        f.state.corp.hq = f.state.corp.hq.filter((c) => c !== id);
        f.state.corp.rd.push(id);
        f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
      addRezzedCorpRootForTest(f.state, 28, "hq", "root");
      const before = structuredClone(f.state);
      const state = advanceSmokeRunToAccess(
        resolveSmokeExposure(playUntilItSmokes(f.state)),
      );
      expect(state.run?.accessCount).toBe(3);
      expect(state.run?.breach?.queue).toHaveLength(count + 1);
      replay(before, state);
    },
  );

  it.each(["hq", "rd"] as const)(
    "finishes an empty %s breach with its public bonus result intact",
    (server) => {
      const f = untilItSmokesFixture(server);
      const destination = server === "hq" ? "rd" : "hq";
      for (const id of f.state.corp[server]) {
        f.state.corp[destination].push(id);
        f.state.cardInstances[id]!.zone = {
          side: "corp",
          zone: destination,
        };
      }
      f.state.corp[server] = [];
      const before = structuredClone(f.state);
      const state = advanceSmokeRunToAccess(
        resolveSmokeExposure(playUntilItSmokes(f.state, server)),
      );
      expect(state.run).toBeUndefined();
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        sourceDefinitionId: 692,
        serverId: server,
        conditionalAccessBonusApplied: true,
        additionalAccessCount: 2,
      });
      replay(before, state);
    },
  );

  it.each(["credits", "stale"] as const)(
    "rejects an invalid %s event action without partial payment",
    (invalid) => {
      const f = untilItSmokesFixture();
      const action = getLegalActions(f.state, "runner").find(
        (a) => a.source === f.eventId,
      )!;
      if (invalid === "credits") f.state.runner.credits = 0;
      const before = hashState(f.state);
      const result = applyAction(f.state, {
        matchId: f.state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion:
          f.state.stateVersion - (invalid === "stale" ? 1 : 0),
      });
      expect(result.ok).toBe(false);
      expect(hashState(f.state)).toBe(before);
    },
  );

  it("retains a paid overload even when exposure is prevented", () => {
    const f = untilItSmokesFixture();
    const department = addRezzedCorpRootForTest(
      f.state,
      114,
      "r1",
      "department",
    );
    f.state.corp.credits = 1;
    const before = structuredClone(f.state);
    let state = playUntilItSmokes(f.state);
    state = applyChoices(state, "runner", [
      state.pendingChoice!.options[0]!.id,
    ]);
    expect(state.pendingChoice?.source).toContain("corp.expose_prevention:");
    state = applyChoices(state, "corp", [`department_${department}`]);
    state = advanceSmokeRunToAccess(resolveSmokeExposure(state));
    expect(state.run?.accessCount).toBe(3);
    expect(state.cardInstances[f.lamps[0]!]!.maintenance).toBe(true);
    replay(before, state);
  });
});
