import { describe, expect, it } from "vitest";
import { applyAction, getPlayerView, hashState, replayEvents } from "../index";
import {
  apply,
  cardCounterAmount,
  setCardCounterForTest,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  contortions,
  contortionsBeforeLabyrinth,
  contortionsViaDreff,
} from "../../../../tests/cards/maze-of-contortions/fixture";

describe("RIP-C028 Maze of Contortions", () => {
  it.each([0, 1, 3])(
    "quotes and charges the live run-wide cost for %i markers",
    (counters) => {
      const f = contortionsBeforeLabyrinth(counters, 12);
      const advance = (s: typeof f.encounter) =>
        apply(s, "runner", (a) => a.type === "continue_run");
      const first = advance(f.encounter);
      expect(first.run?.runRipBreakCostModifiers).toEqual([
        {
          sourceCardInstanceId: f.outerIce,
          sourceDefinitionId: contortions,
          amount: 1,
        },
      ]);
      let next = apply(
        advance(first),
        "corp",
        (a) => a.type === "rez_ice" && a.source === f.ice,
      );
      for (const side of ["corp", "runner"] as const) {
        const quote = getPlayerView(next, side).run?.encounteredIce
          ?.effectiveRunQuote;
        expect(quote?.breakSubroutineAdditionalCostPerSubroutine ?? 0).toBe(
          counters + Number(counters > 0),
        );
      }
      for (let i = 0; i < 4; i++)
        next = apply(
          next,
          "runner",
          (a) => a.type === "pump_breaker" && a.source === f.breaker,
        );
      const oldOffer = getPlayerView(next, "runner").legalActions.find(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      )!;
      expect(oldOffer.costs).toEqual([
        { credits: 1 + counters + Number(counters > 0) },
      ]);
      const paid = apply(
        next,
        "runner",
        (a) => a.actionId === oldOffer.actionId,
      );
      expect(paid.runner.credits).toBe(
        next.runner.credits - 1 - counters - Number(counters > 0),
      );
      const submitted = applyAction(paid, {
        matchId: paid.matchId,
        side: "runner",
        actionId: oldOffer.actionId,
        clientKnownStateVersion: next.stateVersion,
        idempotencyKey: "maze-stale-price",
      });
      expect(submitted.ok).toBe(false);
      const counterChanged = structuredClone(next);
      setCardCounterForTest(counterChanged, f.breaker, "rip", 0);
      setCardCounterForTest(counterChanged, f.secondBreaker, "rip", 0);
      const afterChange = getPlayerView(
        counterChanged,
        "runner",
      ).legalActions.find(
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      )!;
      expect(afterChange.costs).toEqual([{ credits: 1 }]);
      const replayed = replayEvents(
        f.before,
        paid.eventLog.slice(f.before.eventLog.length),
      );
      expect(replayed.actualFinalStateHash).toBe(hashState(paid));
    },
  );

  it("marks the used breaker after broken Maze, but creates no run-wide modifier", () => {
    const f = contortionsBeforeLabyrinth(0, 12);
    let s = f.encounter;
    for (let i = 0; i < 2; i++)
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    s = apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    expect(cardCounterAmount(s, f.breaker, "rip")).toBe(0);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(cardCounterAmount(s, f.breaker, "rip")).toBe(1);
    expect(s.run?.runRipBreakCostModifiers).toBeUndefined();
  });

  it("resolves when Dreff shows it without a rez or a private copy disclosure", () => {
    const f = contortionsViaDreff();
    expect(f.encounter.cardInstances[f.ice]?.rezzed).toBe(false);
    expect(JSON.stringify(getPlayerView(f.encounter, "runner"))).not.toContain(
      f.secondCopy,
    );
    const after = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(after.run?.runRipBreakCostModifiers?.[0]?.sourceDefinitionId).toBe(
      contortions,
    );
    expect(after.runner.credits).toBe(0);
  });
});
