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
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { observedDoorwayFixture } from "../../../../../tests/cards/observed-doorway/fixture";

const scalingIce = [
  { id: 1116, cost: 2, breaker: 226, secondBreaker: 248 },
  { id: 1134, cost: 3, breaker: 248, secondBreaker: 226 },
  { id: 1118, cost: 4, breaker: 1180, secondBreaker: 226 },
] as const;

it.each(
  scalingIce.flatMap((ice) =>
    (
      [
        [0, 0],
        [1, 0],
        [2, 1],
      ] as const
    ).map(([first, second]) => ({ ...ice, first, second })),
  ),
)(
  "ICE $id uses each counter on both public breakers ($first + $second)",
  ({ id, cost, breaker, secondBreaker, first, second }) => {
    const f = observedDoorwayFixture(false, id, breaker, {
      first,
      second: { definitionId: secondBreaker, counters: second },
    });
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - cost);
    for (const side of ["runner", "corp"] as const) {
      const quote = getPlayerView(f.encounter, side)
        .servers.find((server) => server.id === "rd")
        ?.ice.find((ice) => ice.instanceId === f.ice)?.effectiveRunQuote;
      expect(quote?.encounterStrength).toBe(first + second);
      expect(quote?.subroutines[0]?.type).toBe("end_the_run");
    }
    let s = f.encounter;
    for (let pump = 0; pump < first + second; pump++) {
      expect(
        getLegalActions(s, "runner").some(
          (a) => a.type === "break_subroutine" && a.source === f.breaker,
        ),
      ).toBe(false);
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    }
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeDefined();
    expect(cardCounterAmount(s, f.breaker, "rip")).toBe(first + 1);
    expect(cardCounterAmount(s, f.second!, "rip")).toBe(second);
    expect(
      replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);

it.each(scalingIce)(
  "ICE $id ends the run unconditionally even with no marks",
  ({ id, breaker }) => {
    const f = observedDoorwayFixture(false, id, breaker);
    expect(
      apply(f.encounter, "runner", (a) => a.type === "continue_run").run,
    ).toBeUndefined();
  },
);

it("Palisade cannot be broken by a decoder even when its effective strength is 0", () => {
  const f = observedDoorwayFixture(false, 1134, 226);
  expect(
    getLegalActions(f.encounter, "runner").some(
      (action) =>
        action.type === "break_subroutine" && action.source === f.breaker,
    ),
  ).toBe(false);
});

it.each([226, 248])(
  "Disassembler is not compatible with breaker %i even at strength zero",
  (decoder) => {
    const f = observedDoorwayFixture(false, 1118, decoder);
    expect(
      getLegalActions(f.encounter, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      ),
    ).toBe(false);
  },
);
