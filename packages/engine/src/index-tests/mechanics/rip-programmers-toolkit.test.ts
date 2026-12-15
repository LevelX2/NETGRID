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
import {
  apply,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  toolkit,
  toolkitFixture,
} from "../../../../../tests/cards/programmers-toolkit/fixture";

it("removes precisely one RIP marker for an action at zero credits", () => {
  const f = toolkitFixture({ credits: 0 });
  const a = getLegalActions(f.state, "runner").filter(
    (a) => a.source === f.source,
  );
  expect(a).toHaveLength(1);
  expect(a[0]).toMatchObject({
    costs: [{ clicks: 1 }],
    payload: { targetCardId: f.first, counterType: "rip" },
  });
  const next = apply(
    f.state,
    "runner",
    (action) => action.actionId === a[0]!.actionId,
  );
  expect(cardCounterAmount(next, f.first, "rip")).toBe(1);
  expect(cardCounterAmount(next, f.second, "rip")).toBe(0);
  expect(cardCounterAmount(next, f.nonBreaker, "rip")).toBe(1);
  expect(next.runner.credits).toBe(0);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("adds exactly one paid strength counter to the selected same-name copy and unlocks Padlock with Icepick", () => {
  const f = toolkitFixture({ pressure: true, autoRepair: false });
  const view = getPlayerView(f.state, "runner");
  const numbered = buildMatchPlayerOffer(view).legalActions.filter(
    (a) =>
      a.source === f.source &&
      a.payload?.counterType === "breaker_strength_bonus",
  );
  expect(numbered.map((a) => a.payload?.targetCardId).sort()).toEqual(
    [f.first, f.second].sort(),
  );
  expect(
    numbered.every(
      (a) => a.costs[0]?.credits === 6 && a.costs[0]?.clicks === 1,
    ),
  ).toBe(true);
  for (const [index, target] of [f.first, f.second].entries()) {
    const offer = numbered.find((a) => a.payload?.targetCardId === target)!;
    const bound = bindMatchActionOffer(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "toolkit-numbered-" + index,
    });
    if (!("action" in bound)) throw Error(bound.errorCode);
    const changed = structuredClone(f.state);
    setCardCounterForTest(changed, target, "breaker_strength_bonus", 1);
    expect(applyAction(changed, bound.action).ok).toBe(false);
    const result = applyAction(f.state, bound.action);
    if (!result.ok) throw Error(result.error.message);
    const next = result.state;
    expect(next.runner.credits).toBe(1);
    expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(
      [f.first, f.second].map((id) =>
        cardCounterAmount(next, id, "breaker_strength_bonus"),
      ),
    ).toEqual(index === 0 ? [1, 0] : [0, 1]);
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          sourceDefinitionId: toolkit,
          addedCounterAmount: 1,
          remainingCounters: 1,
          paidCredits: 6,
        }),
      );
    }
    const start = apply(
      next,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    const approach =
      start.activeSide === "corp"
        ? apply(start, "corp", (a) => a.type === "decline_rez")
        : start;
    const breaks = getLegalActions(approach, "runner").filter(
      (a) => a.type === "break_subroutine",
    );
    expect(breaks.map((a) => a.source)).toEqual(index === 0 ? [f.first] : []);
    expect(
      replayEvents(f.state, approach.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(approach));
  }
});
