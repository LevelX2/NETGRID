import { expect, it } from "vitest";
import { currentEffectiveIceStrength } from "../../../packages/engine/src/game/state/current-effective-ice-strength";
import {
  getLegalActions,
  hashState,
  applyAction,
} from "../../../packages/engine/src/index";
import { apply, assertReplay } from "../lobe-yank/fixture";
import { breakOffers, encounter, kilroyAccess } from "./fixture";

it.each([
  [1, false, 3],
  [1, true, 3],
  [2, false, 2],
  [3, false, 1],
] as const)(
  "charges once for a multi-break with %i distinct names, duplicate %s",
  (names, duplicate, price) => {
    const f = encounter(names, price, duplicate);
    expect(currentEffectiveIceStrength(f.initial, f.ice)).toBe(4);
    expect(currentEffectiveIceStrength(f.current, f.ice)).toBe(2);
    const both = breakOffers(f.current, f.breaker).find(
      (offer) => offer.subroutineIndexes?.length === 2,
    );
    expect(both?.costs).toEqual([{ credits: price }]);
    const after = apply(f.current, both!);
    expect(after.runner.credits).toBe(0);
    expect(after.run?.brokenSubroutineIndexes).toEqual([0, 1]);
    assertReplay(f.initial, after);
    const poor = encounter(names, price - 1, duplicate);
    expect(breakOffers(poor.current, poor.breaker)).toHaveLength(0);
    const hash = hashState(poor.current);
    expect(
      applyAction(poor.current, {
        side: "runner",
        actionId: both!.actionId,
        matchId: poor.current.matchId,
        clientKnownStateVersion: poor.current.stateVersion,
      }),
    ).toMatchObject({ ok: false });
    expect(hashState(poor.current)).toBe(hash);
  },
);

it("weakens only encounters and never taxes a strength pump", () => {
  const active = encounter(1, 3);
  const inactive = encounter(1, 3, false, false);
  expect(currentEffectiveIceStrength(inactive.current, inactive.ice)).toBe(4);
  expect(breakOffers(inactive.current, inactive.breaker)).toHaveLength(0);
  const pump = getLegalActions(active.current, "runner").find(
    (offer) => offer.type === "pump_breaker" && offer.source === active.breaker,
  );
  expect(pump?.costs).toEqual([{ credits: 3 }]);
});

it("removes even Kilroy’s normally untrashable free-trash offer without blocking the run", () => {
  const ordinary = kilroyAccess(false);
  const permitted = getLegalActions(ordinary.state, "runner").find(
    (a) => a.type === "trash_accessed_card" && a.source === ordinary.target,
  );
  expect(permitted?.payload?.freeAccessTrash).toBe(true);
  const trashed = apply(ordinary.state, permitted!);
  expect(trashed.corp.archives).toContain(ordinary.target);

  const prevented = kilroyAccess(true);
  const legal = getLegalActions(prevented.state, "runner");
  expect(legal.some((a) => a.type === "trash_accessed_card")).toBe(false);
  const decline = legal.find((a) => a.type === "decline_trash");
  const passed = decline ? apply(prevented.state, decline) : prevented.state;
  expect(passed.run).toBeFalsy();
  expect(passed.corp.rd).toContain(prevented.target);
  expect(passed.corp.archives).not.toContain(prevented.target);
  assertReplay(prevented.initial, passed);
});
