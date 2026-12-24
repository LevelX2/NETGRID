import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  icepick,
  icepickEncounter,
  icepickInstallFixture,
} from "../../../../../tests/cards/icepick-prototype/fixture";

it("installs for zero and grants one real credit through the common installed lifecycle", () => {
  const { state, source, next } = icepickInstallFixture();
  const offer = getLegalActions(state, "runner").find((a) => a.type === "install_card" && a.source === source)!;
  expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
  expect(next.runner.clicks).toBe(state.runner.clicks - 1);
  expect(next.runner.credits).toBe(1);
  expect(next.runner.memoryUsed).toBe(state.runner.memoryUsed + 1);
  expect(next.runner.rig.programs).toContain(source);
  expect(next.runner.grip).not.toContain(source);
  expect(
    replayEvents(state, next.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it.each([false, true])(
  "breaks exactly one bound subroutine before returning to hand without a trash (Dreff %s)",
  (temporary) => {
    const f = icepickEncounter({ temporary, credits: 1 });
    const a = getLegalActions(f.encounter, "runner").find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.breaker &&
        a.payload?.subroutineIndex === 1,
    )!;
    expect(a.costs).toEqual([{ credits: 1 }]);
    expect(a.payload?.breakerReturnsToGripOnBreak).toBe(true);
    const next = apply(
      f.encounter,
      "runner",
      (option) => option.actionId === a.actionId,
    );
    expect(next.run?.brokenSubroutineIndexes).toEqual([1]);
    expect(next.runner.credits).toBe(0);
    expect(next.runner.rig.programs).not.toContain(f.breaker);
    expect(next.runner.grip).toContain(f.breaker);
    expect(next.runner.heap).not.toContain(f.breaker);
    expect(next.runner.memoryUsed).toBe(1);
    expect(
      getLegalActions(next, "runner").some(
        (option) => option.source === f.breaker,
      ),
    ).toBe(false);
    expect(
      applyAction(next, {
        matchId: next.matchId,
        side: "runner",
        actionId: a.actionId,
        clientKnownStateVersion: f.encounter.stateVersion,
        idempotencyKey: "icepick-stale-breaker-use",
      }).ok,
    ).toBe(false);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(next, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        breakerReturnedToGrip: true,
        breakerDefinitionId: icepick,
      });
    }
    expect(
      replayEvents(f.before, next.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it("does not offer an unfunded break or a break against stronger ICE", () => {
  for (const f of [
    icepickEncounter({ credits: 0 }),
    icepickEncounter({ definitionId: 1133, credits: 4 }),
  ])
    expect(
      getLegalActions(f.encounter, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      ),
    ).toBe(false);
});
