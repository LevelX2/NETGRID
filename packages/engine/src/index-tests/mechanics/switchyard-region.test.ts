import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "../../../../shared/src/index";
import {
  apply,
  handCard,
  main,
  offer,
} from "../../../../../tests/maintenance-window/switchyard/fixture";

function replay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result));
  expect(hashState(result.state)).toBe(hashState(state));
}

it("requires the two-credit mandatory region rez before offering installation", () => {
  const f = main({ copies: 0 });
  const id = handCard(f.state, 652);
  f.state.corp.credits = 1;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === id,
    ),
  ).toBe(false);
  f.state.corp.credits = 2;
  const action = offer(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "new_remote",
  );
  expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(
    2,
  );
});

it("rezzes Switchyard during native installation, pays exactly two credits and exposes it to both sides", () => {
  const f = main({ copies: 0 });
  const id = handCard(f.state, 652);
  const initial = structuredClone(f.state);
  const state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "new_remote",
    ),
  );
  expect(state.corp.credits).toBe(initial.corp.credits - 2);
  expect(state.cardInstances[id]).toMatchObject({ rezzed: true, faceup: true });
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "rez_card" && a.source === id,
    ),
  ).toBe(false);
  for (const side of ["corp", "runner"] as const) {
    expect(
      getPlayerView(state, side)
        .servers.flatMap((server) => server.root)
        .find((card) => card.instanceId === id),
    ).toMatchObject({ definitionId: 652, rezzed: true });
  }
  expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "rez_card",
        cardDefinitionId: 652,
        reason: "region_install",
      }),
    ]),
  );
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  replay(initial, state);
});

it("replaces a different region while retaining an ordinary upgrade and deterministic public history", () => {
  const f = main({ copies: 0 });
  const ordinaryId = handCard(f.state, 118);
  const oldRegionId = handCard(f.state, 572);
  const switchyardId = handCard(f.state, 652);
  const initial = structuredClone(f.state);
  let state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ordinaryId &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const zone = state.cardInstances[ordinaryId]!.zone;
  if (zone.side !== "corp" || zone.zone !== "serverRoot")
    throw Error("Missing fixture fort");
  const targetId = zone.serverId;
  for (const id of [oldRegionId, switchyardId]) {
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === targetId,
      ),
    );
  }
  expect(
    state.corp.servers.find((server) => server.id === targetId)?.root,
  ).toEqual([ordinaryId, switchyardId]);
  expect(state.corp.archives).toContain(oldRegionId);
  expect(state.cardInstances[switchyardId]).toMatchObject({
    rezzed: true,
    faceup: true,
  });
  expect(state.corp.credits).toBe(initial.corp.credits - 4);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  replay(initial, state);
});
