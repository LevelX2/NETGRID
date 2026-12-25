import { describe, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
  applyAction,
} from "../../index";
import {
  apply,
  applyChoice,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  iceReserveFixture,
  prepareIceReserve,
  approachIceReserve,
  deployIceReserve,
} from "../../test-fixtures/ice-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";

describe("open ICE reserves", () => {
  it.each([0, 2, 3])(
    "prepares openly and installs innermost behind %i ICE with separate rez",
    (count) => {
      const f = iceReserveFixture();
      for (let i = 0; i < count; i++) {
        const id = Object.values(f.state.cardInstances).find(
          (c) =>
            c.definitionId === 491 &&
            c.instanceId !== f.target &&
            c.zone.zone !== "serverIce",
        )!.instanceId;
        removeFromAllZones(f.state, id);
        f.state.corp.hq.push(id);
        f.state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
        f.state = apply(
          f.state,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === id &&
            a.payload?.serverId === "hq",
        );
      }
      const before = structuredClone(f.state);
      let state = prepareIceReserve(f.state, f.source, f.target);
      expect(state.corp.clicks).toBe(before.corp.clicks - 2);
      expect(state.corp.archives).not.toContain(f.target);
      expect(state.cardInstances[f.target]!.iceReserve).toEqual({
        sourceCardId: f.source,
      });
      expect(state.cardInstances[f.target]!.rezzed).toBe(false);
      const reservePosition = state.specialZones!.setAside.indexOf(f.target);
      expect(reservePosition).toBeGreaterThanOrEqual(0);
      const reserveRef = `hs${reservePosition.toString(36)}`;
      const sourceRef = state.cardInstances[f.source]!.publicInstallation;
      expect(sourceRef).toMatch(/^installed-position-v2:\d+$/);
      const runnerView = getPlayerView(state, "runner");
      expect(
        runnerView.specialZones?.setAside.find(
          (c) => c.instanceId === reserveRef,
        ),
      ).toMatchObject({
        known: true,
        definitionId: 491,
        rezzed: false,
        iceReserve: { sourceCardId: sourceRef },
      });
      expect(
        getPlayerView(state, "corp").specialZones?.setAside.find(
          (c) => c.instanceId === f.target,
        ),
      ).toMatchObject({
        known: true,
        definitionId: 491,
        iceReserve: { sourceCardId: f.source },
      });
      expect(JSON.stringify(runnerView)).not.toContain(
        JSON.stringify(f.target),
      );
      expect(
        getLegalActions(state, "corp").some(
          (a) =>
            a.source === f.source &&
            a.payload?.corpIceReserveAction === "prepare",
        ),
      ).toBe(false);
      state = approachIceReserve(state);
      expect(state.pendingChoice?.presentationKey).toBe("ice_reserve");
      expect(state.run?.successful).not.toBe(true);
      const stale = getLegalActions(state, "corp").find(
        (a) => a.type === "resolve_choice",
      )!;
      expect(
        state.pendingChoice!.options.find((o) => o.value === f.target)?.metadata
          ?.creditCost,
      ).toBe(Math.max(0, count - 2));
      const cash = state.corp.credits,
        clicks = state.corp.clicks;
      state = deployIceReserve(state, f.target);
      expect(state.corp.credits).toBe(cash - Math.max(0, count - 2));
      expect(state.corp.clicks).toBe(clicks);
      expect(state.corp.servers.find((s) => s.id === "hq")!.ice[0]).toBe(
        f.target,
      );
      expect(state.cardInstances[f.target]!.iceReserve).toBeUndefined();
      expect(state.cardInstances[f.target]!.rezzed).toBe(false);
      expect(state.run?.approachedIceId).toBe(f.target);
      expect(
        getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!
          .ice[0],
      ).toMatchObject({ known: true, definitionId: 491, rezzed: false });
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: stale.actionId,
          clientKnownStateVersion: stale.expiresAtStateVersion,
        }).ok,
      ).toBe(false);
      const rez = getLegalActions(state, "corp").find(
        (a) => a.type === "rez_ice" && a.source === f.target,
      )!;
      expect(rez.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(3);
      state = apply(state, "corp", (a) => a.actionId === rez.actionId);
      expect(state.cardInstances[f.target]!.rezzed).toBe(true);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(
        before,
        state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        expect(
          events
            .flatMap((e) => e.publicPayload.iceReserveChanges ?? [])
            .map((c) => c.status),
        ).toEqual(["prepared", "opened", "installed"]);
      }
    },
  );
  it("keeps a spare on derez and returns only its own spare when the source leaves", () => {
    const f = iceReserveFixture();
    const state = prepareIceReserve(f.state, f.source, f.target);
    state.cardInstances[f.source]!.rezzed = false;
    state.cardInstances[f.source]!.faceup = false;
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(state.cardInstances[f.target]!.iceReserve).toBeDefined();
    removeFromAllZones(state, f.source);
    state.corp.archives.unshift(f.source);
    state.cardInstances[f.source]!.zone = { side: "corp", zone: "archives" };
    expect(state.corp.archives).toContain(f.target);
    expect(state.cardInstances[f.target]!.faceup).toBe(true);
    expect(state.cardInstances[f.target]!.iceReserve).toBeUndefined();
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  });
  it("declines without spending or moving the prepared ICE", () => {
    const f = iceReserveFixture();
    let state = approachIceReserve(
      prepareIceReserve(f.state, f.source, f.target),
    );
    const cash = state.corp.credits;
    state = applyChoice(state, "corp", "decline");
    expect(state.corp.credits).toBe(cash);
    expect(state.cardInstances[f.target]!.iceReserve).toBeDefined();
    expect(state.run?.successful).toBe(true);
  });
});
