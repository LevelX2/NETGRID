import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  TOLLKEEPER,
  apply,
  offer,
  fixture,
  breakSubroutine,
  resolveEncounter,
  assertReplay,
} from "../../../../../tests/maintenance-window/tollkeeper/fixture";

describe("The Tollkeeper: independent credit loss and run barrier", () => {
  it.each([0, 1, 2])(
    "loses only an available general credit from %i, then ends the run without a transfer",
    (credits) => {
      const f = fixture(credits);
      expect(f.state.corp.credits).toBe(f.before.corp.credits - 2);
      expect(
        getPlayerView(f.state, "runner").run?.encounteredIce,
      ).toMatchObject({
        definitionId: TOLLKEEPER,
        strength: 1,
      });
      const state = resolveEncounter(f.state);
      expect(state.runner.credits).toBe(Math.max(0, credits - 1));
      expect(state.corp.credits).toBe(f.state.corp.credits);
      expect(state.run).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(state.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual([
        expect.objectContaining({
          subroutineIndex: 0,
          subroutineType: "runner_lose_credits",
          amount: Math.min(credits, 1),
        }),
        expect.objectContaining({
          subroutineIndex: 1,
          subroutineType: "end_the_run",
          endedRun: true,
        }),
      ]);
      assertReplay(f.before, state);
    },
  );

  it.each([[0], [1], [0, 1]])(
    "resolves only the remaining effects after breaking indexes %j",
    (...broken) => {
      const f = fixture(5, true);
      expect(
        getLegalActions(f.state, "runner")
          .filter((action) => action.type === "break_subroutine")
          .map((action) => action.payload?.subroutineIndex),
      ).toEqual([0, 1]);
      let state = f.state;
      for (const index of broken) state = breakSubroutine(state, index);
      expect(state.run?.brokenSubroutineIndexes).toEqual(broken);
      state = resolveEncounter(state);
      expect(state.runner.credits).toBe(
        5 - broken.length - (broken.includes(0) ? 0 : 1),
      );
      expect(state.corp.credits).toBe(f.state.corp.credits);
      expect(Boolean(state.run)).toBe(broken.includes(1));
      expect(state.pendingChoice).toBeUndefined();
      const effects =
        state.eventLog.at(-1)!.publicPayload.resolvedEffects ?? [];
      expect(effects.map((effect) => effect.subroutineIndex)).toEqual(
        [0, 1].filter((index) => !broken.includes(index)),
      );
      assertReplay(f.before, state);
    },
  );

  it("uses normal installation, hidden identities and native rez and break validation", () => {
    const f = fixture(5, true);
    expect(f.installed.corp.credits).toBe(f.beforeInstall.corp.credits);
    expect(f.installed.corp.clicks).toBe(f.beforeInstall.corp.clicks - 1);
    assertReplay(f.beforeInstall, f.installed);
    for (const state of [f.installed, f.approach]) {
      const runner = getPlayerView(state, "runner");
      const hidden = runner.servers.find((server) => server.id === "hq")!
        .ice[0]!;
      expect(hidden.known).toBe(false);
      expect(hidden.definitionId).toBeUndefined();
      expect(hidden.title).toBeUndefined();
      expect(hidden.strength).toBeUndefined();
      expect(JSON.stringify(runner.publicEvents)).not.toContain(
        "The Tollkeeper",
      );
      expect(JSON.stringify(runner.publicEvents)).not.toContain("Der Zöllner");
      expect(
        getPlayerView(state, "corp").servers.find(
          (server) => server.id === "hq",
        )!.ice[0]!.definitionId,
      ).toBe(TOLLKEEPER);
    }

    const rez = offer(f.approach, "corp", "rez_ice");
    const unpaid = structuredClone(f.approach);
    unpaid.corp.credits = 1;
    const unpaidHash = hashState(unpaid);
    expect(
      getLegalActions(unpaid, "corp").some(
        (action) => action.type === "rez_ice",
      ),
    ).toBe(false);
    expect(
      applyAction(unpaid, {
        matchId: unpaid.matchId,
        side: "corp",
        actionId: rez.actionId,
        clientKnownStateVersion: unpaid.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(unpaid)).toBe(unpaidHash);

    const breakAction = offer(f.state, "runner", "break_subroutine");
    const beforeHash = hashState(f.state);
    expect(
      applyAction(f.state, {
        matchId: f.state.matchId,
        side: "corp",
        actionId: breakAction.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(f.state)).toBe(beforeHash);
    const broken = apply(f.state, breakAction);
    const brokenHash = hashState(broken);
    for (const version of [f.state.stateVersion, broken.stateVersion]) {
      expect(
        applyAction(broken, {
          matchId: broken.matchId,
          side: "runner",
          actionId: breakAction.actionId,
          clientKnownStateVersion: version,
        }).ok,
      ).toBe(false);
      expect(hashState(broken)).toBe(brokenHash);
    }
    assertReplay(f.before, broken);
  });

  it("does not consume run credits for the loss and retains ordinary ICE strength modifiers", () => {
    const f = fixture(0, true);
    f.state.run!.badPublicityCredits = 2;
    f.state.cardInstances[f.ice]!.counters = { strain: 1 };
    const before = structuredClone(f.state);
    expect(getPlayerView(before, "runner").run?.encounteredIce?.strength).toBe(
      0,
    );
    const state = resolveEncounter(breakSubroutine(before, 1));
    expect(state.runner.credits).toBe(0);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.run).toBeDefined();
    expect(state.run?.badPublicityCredits).toBe(1);
    expect(state.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual([
      expect.objectContaining({ subroutineIndex: 0, amount: 0 }),
    ]);
    assertReplay(before, state);
  });
});
