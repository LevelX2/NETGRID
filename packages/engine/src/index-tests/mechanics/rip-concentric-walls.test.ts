import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { effectiveIceRunSubroutines } from "../../game/run/effective-ice-run-subroutines";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { publicInstallationOf } from "../../game/state/public-installation";
import { observedDoorwayFixture } from "../../../../../tests/cards/observed-doorway/fixture";

it.each([
  [0, 0],
  [1, 0],
  [2, 1],
] as const)(
  "Concentric Walls makes one fixed and %i + %i independently breakable run-ending subroutines",
  (first, second) => {
    const f = observedDoorwayFixture(false, 1117, 248, {
      first,
      second: { definitionId: 226, counters: second },
    });
    const exact = (state: typeof f.encounter) =>
      effectiveIceRunSubroutines(state, f.ice, CARD_DEFINITIONS_BY_ID[1117]!);
    const original = exact(f.encounter);
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - 5);
    expect(original).toHaveLength(1 + first + second);
    expect(original.every((s) => s.type === "end_the_run")).toBe(true);
    expect(
      new Set(original.map((s) => JSON.stringify(s.provenance))).size,
    ).toBe(original.length);
    expect(f.encounter.run?.encounteredIceId).toBe(f.ice);
    const reference = publicInstallationOf(f.encounter, f.ice);
    expect(reference).not.toBe(f.ice);
    const visible = getPlayerView(f.encounter, "runner")
      .servers.find((s) => s.id === "rd")
      ?.ice.find((ice) => ice.instanceId === reference);
    expect(visible).toMatchObject({ known: true, definitionId: 1117 });
    expect(visible?.effectiveRunQuote?.subroutines.map((sub) => sub.id)).toEqual(
      original.map((sub) => sub.id),
    );
    let state = f.encounter;
    for (let pump = 0; pump < 2; pump++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    for (let index = original.length - 1; index >= 0; index--) {
      expect(exact(state).map((s) => s.provenance)).toEqual(
        original.map((s) => s.provenance),
      );
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === f.breaker &&
          a.payload?.subroutineIndex === index,
      );
      expect(
        getLegalActions(state, "runner").some(
          (a) =>
            a.type === "break_subroutine" &&
            a.payload?.subroutineIndex === index,
        ),
      ).toBe(false);
    }
    const moved = apply(state, "runner", (a) => a.type === "continue_run");
    expect(moved.run).toBeDefined();
    expect(cardCounterAmount(moved, f.breaker, "rip")).toBe(first + 1);
    expect(cardCounterAmount(moved, f.second!, "rip")).toBe(second);
    expect(
      replayEvents(f.before, moved.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(moved));
  },
);

it("one unbroken concentric layer still stops the run after the fixed layer was broken", () => {
  const f = observedDoorwayFixture(true, 1117, 248);
  let state = f.encounter;
  for (let pump = 0; pump < 2; pump++)
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
  state = apply(
    state,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === f.breaker &&
      a.payload?.subroutineIndex === 0,
  );
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  expect(
    getPlayerView(state, "runner").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      sourceDefinitionId: 1117,
      subroutineIndex: 1,
      endedRun: true,
    }),
  );
});

it("removing one public marker preserves the identities of all retained layers", () => {
  const f = observedDoorwayFixture(false, 1117, 248, { first: 3 });
  const exact = (state: typeof f.encounter) =>
    effectiveIceRunSubroutines(state, f.ice, CARD_DEFINITIONS_BY_ID[1117]!);
  const original = exact(f.encounter);
  const reduced = structuredClone(f.encounter);
  setCardCounterForTest(reduced, f.breaker, "rip", 2);
  expect(
    exact(reduced).map(({ id, provenance }) => ({ id, provenance })),
  ).toEqual(
    original.slice(0, -1).map(({ id, provenance }) => ({ id, provenance })),
  );
});
