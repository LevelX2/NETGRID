import { expect, it } from "vitest";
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
  scoredIceReserveFixture,
  scoreReserve,
  nextReserveTurn,
} from "../../test-fixtures/scored-ice-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { reservedIceIds } from "../../game/install/corp-ice-reserve";

it.each([0, 1, 2])(
  "scores and stores exactly %s inactive ICE without exposing unselected Archives",
  (count) => {
    const f = scoredIceReserveFixture(),
      before = structuredClone(f.state);
    let state = scoreReserve(f.state, f.source);
    expect(state.pendingChoice).toMatchObject({
      source: "corp.ice_reserve_score",
      minSelections: 0,
      maxSelections: 2,
    });
    const runner = JSON.stringify(getPlayerView(state, "runner"));
    expect(runner).not.toContain(f.targets[0]);
    state = applyChoices(state, "corp", f.targets.slice(0, count));
    expect(reservedIceIds(state, f.source)).toEqual(
      f.targets.slice(0, count).sort(),
    );
    expect(state.pendingChoice).toBeUndefined();
    for (const id of f.targets.slice(0, count)) {
      expect(state.cardInstances[id]).toMatchObject({
        faceup: true,
        rezzed: false,
        zone: { side: "special", zone: "set_aside" },
      });
      expect(state.corp.archives).not.toContain(id);
      expect(getLegalActions(state, "corp").some((a) => a.source === id)).toBe(
        false,
      );
    }
    expect(state.cardInstances[f.targets[2]!]!.faceup).toBe(false);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      f.targets[2],
    );
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it.each([0, 1, 2, 3])(
  "installs outermost with normal cost minus two at %s existing ICE, separately from rez",
  (count) => {
    const f = scoredIceReserveFixture();
    let state = f.state;
    for (let i = 0; i < count; i++) {
      const id = Object.values(state.cardInstances).find(
        (c) =>
          c.definitionId === 491 &&
          !f.targets.includes(c.instanceId) &&
          c.zone.zone !== "serverIce",
      )!.instanceId;
      removeFromAllZones(state, id);
      state.corp.hq.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
      state = apply(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === "hq",
      );
    }
    const before = structuredClone(state);
    state = scoreReserve(state, f.source);
    state = applyChoices(state, "corp", f.targets.slice(0, 2));
    state = nextReserveTurn(state);
    expect(state.pendingChoice?.source).toBe("corp_start.ice_reserve");
    const option = state.pendingChoice!.options.find(
      (o) => o.value === f.targets[0] && o.metadata?.targetServerId === "hq",
    )!;
    expect(option.metadata).toMatchObject({
      creditCost: Math.max(0, count - 2),
      iceInstallIndex: count,
      installDiscount: 2,
    });
    const credits = state.corp.credits,
      clicks = state.corp.clicks;
    state = applyChoices(state, "corp", [option.id]);
    expect(state.corp.credits).toBe(credits - Math.max(0, count - 2));
    expect(state.corp.clicks).toBe(clicks);
    expect(state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1)).toBe(
      f.targets[0],
    );
    expect(state.cardInstances[f.targets[0]!]!.rezzed).toBe(false);
    expect(state.cardInstances[f.targets[0]!]!.publiclyKnownInstallation).toBe(
      true,
    );
    expect(reservedIceIds(state, f.source)).toEqual([f.targets[1]]);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.phase).toBe("corp_draw_phase");
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(
      getLegalActions(state, "corp").some(
        (a) =>
          a.payload?.corpIceReserveAction === "prepare" &&
          a.source === f.source,
      ),
    ).toBe(false);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("rejects excess, duplicate and stale choices without partial movement and preserves stock on decline", () => {
  const f = scoredIceReserveFixture();
  let state = scoreReserve(f.state, f.source);
  const a = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  for (const ids of [f.targets, [f.targets[0]!, f.targets[0]!]]) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ids,
      },
    });
    expect(r.ok).toBe(false);
    expect(reservedIceIds(state, f.source)).toEqual([]);
  }
  state = applyChoices(state, "corp", f.targets.slice(0, 2));
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  expect(stale.ok).toBe(false);
  state = nextReserveTurn(state);
  const credits = state.corp.credits;
  state = applyChoices(state, "corp", ["decline"]);
  expect(state.corp.credits).toBe(credits);
  expect(reservedIceIds(state, f.source)).toHaveLength(2);
  expect(state.pendingChoice).toBeUndefined();
});
it("returns only remaining stock on source departure, without trashing installed ICE", () => {
  const f = scoredIceReserveFixture();
  let state = applyChoices(
    scoreReserve(f.state, f.source),
    "corp",
    f.targets.slice(0, 2),
  );
  state = nextReserveTurn(state);
  const option = state.pendingChoice!.options.find(
    (o) =>
      o.value === f.targets[0] && o.metadata?.targetServerId === "new_remote",
  )!;
  state = applyChoices(state, "corp", [option.id]);
  removeFromAllZones(state, f.source);
  state.corp.archives.push(f.source);
  state.cardInstances[f.source]!.zone = { side: "corp", zone: "archives" };
  expect(state.corp.archives).toContain(f.targets[1]);
  expect(state.cardInstances[f.targets[1]!]!.faceup).toBe(true);
  expect(state.cardInstances[f.targets[0]!]!.zone.zone).toBe("serverIce");
  expect(reservedIceIds(state, f.source)).toEqual([]);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});
