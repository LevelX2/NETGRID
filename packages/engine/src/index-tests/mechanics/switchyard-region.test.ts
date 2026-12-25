import { expect, it } from "vitest";
import { publicInstallationOf } from "../../game/state/public-installation";
import { cardSpec as switchyard } from "../../../../cards/src/specs/maintenance-window/mw_c23_switchyard.card-spec";
import { cardSpec as oldRegion } from "../../../../cards/src/specs/originalset-v1/onr_v1_360_jerusalem-city-grid.card-spec";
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

const rezPrice = switchyard.engine.characteristics.numeric.rezCost;
it("requires the full mandatory region rez price before offering installation", () => {
  const f = main({ copies: 0 });
  const id = handCard(f.state, 652);
  f.state.corp.credits = rezPrice - 1;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === id,
    ),
  ).toBe(false);
  f.state.corp.credits = rezPrice;
  const action = offer(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "new_remote",
  );
  expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(
    rezPrice,
  );
});

it("pays the printed Switchyard rez cost on installation and exposes it to both sides", () => {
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
  expect(state.corp.credits).toBe(initial.corp.credits - rezPrice);
  expect(state.cardInstances[id]).toMatchObject({ rezzed: true, faceup: true });
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "rez_card" && a.source === id,
    ),
  ).toBe(false);
  const zone = state.cardInstances[id]!.zone;
  if (zone.side !== "corp" || zone.zone !== "serverRoot")
    throw Error("Missing installed Switchyard fort");
  for (const side of ["corp", "runner"] as const) {
    expect(
      getPlayerView(state, side)
        .servers.find((server) => server.id === zone.serverId)?.root
        .find((card) => card.instanceId === (side === "corp" ? id : publicInstallationOf(state, id))),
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
  expect(state.corp.credits).toBe(
    initial.corp.credits -
      oldRegion.engine.characteristics.numeric.rezCost -
      rezPrice,
  );
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  replay(initial, state);
});
