import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  bender,
  benderEncounter,
} from "../../../../../tests/cards/bender-harlow/fixture";

it.each(["rezzed", "unrezzed", "remote"] as const)(
  "adds cost only to selected traces under an active upgrade on this fort (%s)",
  (mode) => {
    const f = benderEncounter({ mode });
    const extra = mode === "rezzed" ? 2 : 0;
    for (const side of ["corp", "runner"] as const) {
      const quote = getPlayerView(f.encounter, side).run?.encounteredIce
        ?.effectiveRunQuote;
      expect(quote?.subroutines.map((s) => s.additionalBreakCost ?? 0)).toEqual(
        [extra, extra, extra, 0],
      );
      expect(quote?.breakSubroutineAdditionalCostPerSubroutine ?? 0).toBe(0);
    }
    const actions = getLegalActions(f.encounter, "runner").filter(
      (a) => a.source === f.breaker && a.type === "break_subroutine",
    );
    const chosen = actions.find(
      (a) => a.subroutineIndexes?.join(",") === "0,3",
    )!;
    expect(chosen?.costs).toEqual([{ credits: 1 + extra }]);
    expect(
      actions.find((a) => a.subroutineIndexes?.join(",") === "0,1")?.costs,
    ).toEqual([{ credits: 1 + 2 * extra }]);
    expect(
      actions.find((a) => a.subroutineIndexes?.join(",") === "3")?.costs,
    ).toEqual([{ credits: 1 }]);
    const next = apply(
      f.encounter,
      "runner",
      (a) => a.actionId === chosen.actionId,
    );
    expect(next.run?.brokenSubroutineIndexes).toEqual([0, 3]);
    expect(next.runner.credits).toBe(7 - (1 + extra));
    for (const side of ["corp", "runner"] as const) {
      const payload = getPlayerView(next, side).publicEvents.at(
        -1,
      )?.publicPayload;
      expect(payload?.breakSubroutineSelectedAdditionalCost ?? 0).toBe(extra);
      expect(payload?.breakSubroutineSelectedCostSourceDefinitionIds).toBe(
        extra ? String(bender) : undefined,
      );
    }
    if (extra) {
      const changed = structuredClone(f.encounter);
      changed.runner.credits = 1;
      const offer = buildMatchPlayerOffer(getPlayerView(f.encounter, "runner"));
      const numbered = offer.legalActions.find(
        (a) =>
          a.subroutineIndexes?.join(",") === "0,3" && a.source === f.breaker,
      )!;
      const bound = bindMatchActionOffer(f.encounter, {
        matchId: changed.matchId,
        side: "runner",
        actionId: numbered.actionId,
        clientKnownStateVersion: changed.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "bender-stale-trace-cost",
      });
      if (!("action" in bound)) throw Error(bound.errorCode);
      expect(applyAction(changed, bound.action).ok).toBe(false);
      expect(changed.runner.credits).toBe(1);
    }
    expect(
      replayEvents(f.before, next.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it("prices a temporary Dr. Dreff encounter on the attacked fort but not the nearby one", () => {
  for (const mode of ["rezzed", "remote"] as const) {
    const { encounter, breaker, ice } = benderEncounter({
      temporary: true,
      mode,
      credits: 1,
    });
    expect(encounter.cardInstances[ice]).toMatchObject({
      rezzed: false,
      zone: { zone: "set_aside" },
    });
    const actions = getLegalActions(encounter, "runner").filter(
      (a) => a.source === breaker && a.type === "break_subroutine",
    );
    expect(actions.some((a) => a.subroutineIndexes?.includes(0))).toBe(
      mode === "remote",
    );
    expect(
      actions.find((a) => a.subroutineIndexes?.join(",") === "3")?.costs,
    ).toEqual([{ credits: 1 }]);
  }
});
