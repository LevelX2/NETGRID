import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import { type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";
import { encounterFixture, enter } from "./fixture";
it("pays both costs once and skips, without creating an all-subroutines-broken record", () => {
  const f = encounterFixture(true);
  expect(
    getLegalActions(f.initial, "runner").some((a) => a.source === f.program),
  ).toBe(false);
  const before = enter(f.initial, f.ice);
  const legal = getLegalActions(before, "runner").filter(
    (a) => a.source === f.program,
  );
  expect(legal.map((a) => a.payload?.sacrificeCardId).sort()).toEqual(
    f.targets.slice().sort(),
  );
  const a = legal.find((a) => a.payload?.sacrificeCardId === f.targets[0])!;
  const after = apply(before, a);
  expect(after.specialZones?.removedFromGame).toContain(f.program);
  expect(after.runner.heap).toContain(f.targets[0]);
  expect(after.runner.rig.resources).toContain(f.targets[1]);
  expect(after.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
  expect(hasPassed(after, f.ice)).toBe(true);
  const beforeInvalid = hashState(after);
  expect(
    applyAction(after, {
      matchId: after.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: after.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(after)).toBe(beforeInvalid);
  assertReplay(before, after);
});
function hasPassed(state: GameState, ice: string) {
  return (
    state.run?.lastPassedIceId === ice || state.run?.position.kind === "server"
  );
}
it("offers no passage without a resource to pay, even in a real encounter", () => {
  const f = encounterFixture(false);
  const s = enter(f.initial, f.ice);
  expect(getLegalActions(s, "runner").some((a) => a.source === f.program)).toBe(
    false,
  );
});
