import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import {
  CARD_DEFINITIONS_BY_ID,
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { continueRunThroughMovement } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { approach, apply, corpMain, encounter, offer } from "./fixture";

function replay(
  before: ReturnType<typeof corpMain>,
  after: ReturnType<typeof corpMain>,
) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replayed = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replayed.ok).toBe(true);
  expect(hashState(replayed.state)).toBe(hashState(after));
  expect(after.randomCounter).toBe(before.randomCounter);
}

it.each([
  [635, 5, 3, "wall"],
  [636, 1, 2, "code_gate"],
] as const)(
  "uses actual normal install/rez costs, printed strength and two distinct subroutines for %s",
  (id, rez, strength, subtype) => {
    const definition = CARD_DEFINITIONS_BY_ID[id]!;
    expect(definition.rezCost).toBe(rez);
    expect(definition.strength).toBe(strength);
    expect(definition.subtypes).toEqual([subtype]);
    expect(definition.subroutines).toHaveLength(2);
    expect(new Set(definition.subroutines!.map((sub) => sub.id)).size).toBe(2);
    const setup = corpMain(id);
    putCorpIceOnServer(setup, "rd", 589);
    const install = offer(setup, "corp", "install_card", id, "rd");
    expect(install.costs).toEqual([{ clicks: 1, credits: 1 }]);
    const installed = apply(setup, install);
    expect(installed.corp.credits).toBe(setup.corp.credits - 1);
    expect(installed.corp.clicks).toBe(setup.corp.clicks - 1);
    replay(setup, installed);
    const { state, iceId } = approach(id),
      action = offer(state, "corp", "rez_ice", id);
    expect(action.costs).toEqual([{ credits: rez }]);
    const rezzed = apply(state, action);
    expect(rezzed.corp.credits).toBe(state.corp.credits - rez);
    expect(rezzed.corp.clicks).toBe(state.corp.clicks);
    expect(rezzed.corp.servers.find(s => s.id === "rd")!.ice).toContain(iceId);
    expect(
      getPlayerView(rezzed, "runner")
        .servers.find((s) => s.id === "rd")!
        .ice.find((c) => c.instanceId === publicInstallationOf(rezzed, iceId)),
    ).toMatchObject({ known: true, definitionId: id, strength });
    replay(state, rezzed);
  },
);

it.each([635, 636] as const)(
  "revalidates live rez money, side, StateVersion and hidden identity for %s",
  (id) => {
    const { state, iceId } = approach(id),
      action = offer(state, "corp", "rez_ice", id),
      before = hashState(state);
    const hidden = getPlayerView(state, "runner").servers.find(
      (s) => s.id === "rd",
    )!.ice[0]!;
    expect(hidden.known).toBe(false);
    expect(hidden).not.toHaveProperty("definitionId");
    expect(hidden).not.toHaveProperty("title");
    for (const wrong of [
      { side: "runner" as const, version: state.stateVersion },
      { side: "corp" as const, version: state.stateVersion - 1 },
    ]) {
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: wrong.side,
          actionId: action.actionId,
          clientKnownStateVersion: wrong.version,
        }).ok,
      ).toBe(false);
      expect(hashState(state)).toBe(before);
    }
    state.corp.credits = (id === 635 ? 5 : 1) - 1;
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.actionId === action.actionId,
      ),
    ).toBe(false);
    const poor = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(poor);
  },
);

it.each([0, 1])(
  "leaves a real End the run after breaking only Bastion subroutine %s",
  (index) => {
    const before = encounter(635);
    let state = apply(before, offer(before, "runner", "pump_breaker", 286));
    expect(
      getLegalActions(state, "runner")
        .filter(
          (a) =>
            a.type === "break_subroutine" &&
            state.cardInstances[a.source]?.definitionId === 286,
        )
        .map((a) => a.payload?.subroutineIndex)
        .sort(),
    ).toEqual([0, 1]);
    const breaker = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "break_subroutine" &&
        state.cardInstances[a.source]?.definitionId === 286 &&
        a.payload?.subroutineIndex === index,
    )!;
    state = apply(state, breaker);
    expect(state.run?.brokenSubroutineIndexes).toEqual([index]);
    state = continueRunThroughMovement(state);
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(before.runner.credits - 3);
    replay(before, state);
  },
);

it("passes Bastion only after paying the pump and breaking both separate subroutines", () => {
  const before = encounter(635);
  let state = apply(before, offer(before, "runner", "pump_breaker", 286));
  for (const index of [0, 1])
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) =>
          a.type === "break_subroutine" &&
          state.cardInstances[a.source]?.definitionId === 286 &&
          a.payload?.subroutineIndex === index,
      )!,
    );
  expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  state = continueRunThroughMovement(state);
  expect(state.run).toBeDefined();
  expect(state.runner.credits).toBe(before.runner.credits - 3);
  replay(before, state);
});

it.each([0, 1, 2, 5])(
  "resolves both independent Charon losses with credit floor zero at %s without a choice or End the run",
  (credits) => {
    const before = encounter(636, credits),
      after = continueRunThroughMovement(before);
    expect(after.runner.credits).toBe(Math.max(0, credits - 2));
    expect(after.corp.credits).toBe(before.corp.credits);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.run).toBeDefined();
    replay(before, after);
  },
);

it.each([0, 1])(
  "charges just one loss after breaking Charon subroutine %s",
  (index) => {
    const before = encounter(636, 5);
    let state = before;
    for (let i = 0; i < 2; i++)
      state = apply(state, offer(state, "runner", "pump_breaker", 226));
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) =>
          a.type === "break_subroutine" &&
          state.cardInstances[a.source]?.definitionId === 226 &&
          a.payload?.subroutineIndex === index,
      )!,
    );
    state = continueRunThroughMovement(state);
    expect(state.runner.credits).toBe(2);
    expect(state.run).toBeDefined();
    replay(before, state);
  },
);

it("keeps breaker subtype and current strength boundaries native", () => {
  for (const id of [635, 636] as const) {
    const state = encounter(id);
    const breaks = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine",
    );
    expect(breaks).toHaveLength(0);
  }
  const before = encounter(635);
  let wall = before;
  expect(
    getLegalActions(wall, "runner").some(
      (action) =>
        action.type === "pump_breaker" &&
        wall.cardInstances[action.source]?.definitionId === 226,
    ),
  ).toBe(true);
  // Pumping has no subtype gate; reaching strength still cannot break a Wall.
  for (let i = 0; i < 3; i++)
    wall = apply(wall, offer(wall, "runner", "pump_breaker", 226));
  const view = getPlayerView(wall, "runner");
  expect(
    view.own.rig!.find((c) => c.definitionId === 226)!.strength,
  ).toBeGreaterThanOrEqual(
    view.servers.flatMap((s) => s.ice).find((c) => c.definitionId === 635)!
      .strength!,
  );
  expect(
    getLegalActions(wall, "runner").filter(
      (action) => action.type === "break_subroutine",
    ),
  ).toHaveLength(0);
  replay(before, wall);
});

it("resolves no Charon credit loss after both native Codecracker breaks", () => {
  const before = encounter(636, 5);
  let state = before;
  for (let i = 0; i < 2; i++)
    state = apply(state, offer(state, "runner", "pump_breaker", 226));
  for (const index of [0, 1])
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (action) =>
          action.type === "break_subroutine" &&
          state.cardInstances[action.source]?.definitionId === 226 &&
          action.payload?.subroutineIndex === index,
      )!,
    );
  state = continueRunThroughMovement(state);
  expect(state.runner.credits).toBe(3);
  expect(state.run).toBeDefined();
  replay(before, state);
});
