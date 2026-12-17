import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { ripRunnerIncomeFixture } from "../test-fixtures/rip-runner-income";

describe("RIP Runner income through the native action owner", () => {
  it.each([
    { credits: 0, elena: false, gain: 6 },
    { credits: 2, elena: false, gain: 6 },
    { credits: 3, elena: false, gain: 2 },
    { credits: 10, elena: false, gain: 2 },
    { credits: 2, elena: true, gain: 7 },
    { credits: 3, elena: true, gain: 3 },
  ])(
    "quotes and resolves Charity Work at $credits credits, Elena=$elena",
    ({ credits, elena, gain }) => {
      const { state, source } = ripRunnerIncomeFixture(1198, credits, elena);
      const before = structuredClone(state);
      const offered = getLegalActions(state, "runner").find(
        (action) => action.type === "play_event" && action.source === source,
      )!;
      expect(offered).toBeDefined();
      expect(offered.costs).toEqual([{ clicks: 1, credits: 0 }]);
      expect(offered.payload).toMatchObject({ gainCreditsAmount: gain });
      expect(offered.runnerDrawTaxQuote).toMatchObject({
        complete: true,
        creditsBeforeAction: credits,
        projectedCreditsGained: gain,
        creditsAfterResourceEffectsAndTaxes: credits + gain,
        drawCount: 0,
        sourceCount: 0,
      });
      const after = apply(
        state,
        "runner",
        (action) => action.actionId === offered.actionId,
      );
      expect(after.runner).toMatchObject({
        credits: credits + gain,
        clicks: state.runner.clicks - 1,
      });
      expect(after.runner.heap).toContain(source);
      const events = after.eventLog.slice(before.eventLog.length);
      expect(
        events.some((event) => event.publicPayload?.gainedCredits === gain),
      ).toBe(true);
      for (const side of ["runner", "corp"] as const)
        expect(JSON.stringify(getPlayerView(after, side))).toContain(
          `"amount":${gain}`,
        );
      expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(before, events);
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
      expect(state.runner.credits).toBe(credits);
    },
  );

  it("rebinds the six-credit branch after a real predecessor crosses the threshold", () => {
    const { state, source } = ripRunnerIncomeFixture(1198, 2);
    const stale = getLegalActions(state, "runner").find(
      (action) => action.type === "play_event" && action.source === source,
    )!;
    const funded = apply(
      state,
      "runner",
      (action) => action.type === "gain_credit",
    );
    expect(funded.runner.credits).toBe(3);
    const fresh = getLegalActions(funded, "runner").find(
      (action) => action.type === "play_event" && action.source === source,
    )!;
    expect(stale.payload?.gainCreditsAmount).toBe(6);
    expect(fresh.payload?.gainCreditsAmount).toBe(2);
    const rejected = applyAction(funded, {
      matchId: funded.matchId,
      side: "runner",
      actionId: stale.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(rejected.ok).toBe(false);
    const after = apply(
      funded,
      "runner",
      (action) => action.actionId === fresh.actionId,
    );
    expect(after.runner.credits).toBe(5);
    const replay = replayEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  });
});
