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

it.each([
  [0, 0],
  [1, 0],
  [2, 1],
] as const)(
  "Combination Lock uses every counter on both public breakers (%i + %i)",
  (first, second) => {
    const f = observedDoorwayFixture(false, 1116, 226, {
      first,
      second: { definitionId: 248, counters: second },
    });
    expect(f.encounter.corp.credits).toBe(f.before.corp.credits - 2);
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

it("Combination Lock ends the run unconditionally even with no marks", () => {
  const f = observedDoorwayFixture(false, 1116);
  expect(
    apply(f.encounter, "runner", (a) => a.type === "continue_run").run,
  ).toBeUndefined();
});
