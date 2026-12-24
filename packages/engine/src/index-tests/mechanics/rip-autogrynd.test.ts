import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { autogryndBreakFixture } from "../../../../../tests/cards/autogrynd/fixture";

it.each([0, 1, 2])(
  "charges a paid wall break and then loses one available Stealth credit (%i sources)",
  (copies) => {
    const f = autogryndBreakFixture(copies);
    expect(f.installed.runner).toMatchObject({ credits: 2, clicks: 0 });
    expect(f.encounter.runner.clicks).toBe(0);
    const offer = getLegalActions(f.encounter, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    )!;
    expect(offer.costs[0]?.credits).toBe(1);
    let next = apply(
      f.encounter,
      "runner",
      (a) => a.actionId === offer.actionId,
    );
    expect(next.run?.brokenSubroutineIndexes).toHaveLength(1);
    expect(next.runner.credits).toBe(1);
    if (copies === 2) {
      expect(next.pendingChoice?.continuation).toMatchObject({
        family: "runner_post_break_stealth_loss",
        breakerInstanceId: f.breaker,
        requiredLoss: 1,
      });
      expect(getPlayerView(next, "corp").pendingChoice).toBeUndefined();
      expect(
        getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload
          .postBreakStealthLossPending,
      ).toBe(1);
      const target = next.pendingChoice!.options.find(
        (o) => o.value === f.stealth[1],
      )!;
      const poolAfterBreak = next.runner.credits;
      next = applyChoice(next, "runner", target.id);
      expect(next.runner.credits).toBe(poolAfterBreak);
      expect(cardCounterAmount(next, f.stealth[0]!, "bit")).toBe(2);
      expect(cardCounterAmount(next, f.stealth[1]!, "bit")).toBe(1);
      for (const side of ["corp", "runner"] as const) {
        const result = getPlayerView(next, side).publicEvents.at(
          -1,
        )!.publicPayload;
        expect(result).toMatchObject({
          postBreakStealthLoss: 1,
          postBreakStealthBreakerDefinitionId: 1179,
        });
        expect(JSON.stringify(result)).not.toContain(target.id);
      }
    } else if (copies === 1) {
      expect(next.pendingChoice).toBeUndefined();
      expect(cardCounterAmount(next, f.stealth[0]!, "bit")).toBe(1);
      expect(
        getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload
          .postBreakStealthLoss,
      ).toBe(1);
    } else {
      expect(next.pendingChoice).toBeUndefined();
      expect(
        getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload
          .postBreakStealthLoss,
      ).toBeUndefined();
    }
    const replay = replayEvents(
      f.before,
      next.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
  },
);
it("does not break a Code Gate or lose Stealth on the strength pump", () => {
  const f = autogryndBreakFixture(1, 456);
  expect(
    getLegalActions(f.encounter, "runner").some(
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    ),
  ).toBe(false);
  const next = apply(
    f.encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  );
  expect(next.runner.credits).toBe(1);
  expect(cardCounterAmount(next, f.stealth[0]!, "bit")).toBe(2);
});
