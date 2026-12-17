import { expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import {
  assertReplay,
  avoidBid,
  avoided,
  finish,
  linkChoice,
  offer,
  pick,
  ready,
  roll,
  settle,
  traceOn,
} from "./fixture";

it("rolls once only after selecting the real Base-Link source; pays exactly one when the trace fails", () => {
  const f = avoided();
  expect(f.offered.pendingChoice?.options.map((o) => o.id)).toEqual([
    "pass",
    `trace_base_link_roll_${f.source}`,
    `trace_base_link_${f.fixed}`,
  ]);
  expect(f.rolled.randomCounter).toBe(f.offered.randomCounter + 1);
  expect(f.rolled.trace?.baseLinkSourceId).toBe(f.source);
  expect(f.rolled.trace?.baseLinkValue).toBe(f.rolled.trace?.baseLinkDieRoll);
  expect(f.rolled.trace?.baseLinkValue).toBeGreaterThanOrEqual(1);
  expect(f.rolled.trace?.baseLinkValue).toBeLessThanOrEqual(6);
  expect(
    getPlayerView(f.rolled, "corp").publicEvents.at(-1)?.publicPayload
      .traceBaseLinkDieResult,
  ).toBeUndefined();
  const again = applyAction(f.rolled, {
    matchId: f.rolled.matchId,
    side: "runner",
    actionId: offer(f.offered, "runner", (a) => a.type === "resolve_choice")
      .actionId,
    clientKnownStateVersion: f.offered.stateVersion,
    selectedChoices: {
      choiceId: f.offered.pendingChoice!.choiceId,
      selectedOptionIds: [`trace_base_link_roll_${f.source}`],
    },
  });
  expect(again.ok).toBe(false);
  expect(f.after.runner.credits).toBe(
    f.rolled.runner.credits - avoidBid(f.rolled) + 1,
  );
  assertReplay(f.state, f.after);
});

it("cannot mix Base-Link cards, pays no reward with the fixed alternative or a successful Corp trace", () => {
  const f = ready();
  const offered = linkChoice(traceOn(f.running, "hq"), 0);
  expect(() =>
    pick(offered, "runner", [
      `trace_base_link_roll_${f.source}`,
      `trace_base_link_${f.fixed}`,
    ]),
  ).toThrow();
  const fixed = pick(offered, "runner", [`trace_base_link_${f.fixed}`]);
  expect(fixed.randomCounter).toBe(offered.randomCounter);
  expect(settle(fixed, avoidBid(fixed)).runner.credits).toBe(
    fixed.runner.credits - avoidBid(fixed),
  );
  const losing = roll(linkChoice(traceOn(f.running, "hq"), 6), f.source);
  const after = settle(losing);
  expect(after.runner.credits).toBe(losing.runner.credits);
  expect(
    getPlayerView(after, "runner").publicEvents.some(
      (e) => e.publicPayload.traceSuccessful === true,
    ),
  ).toBe(true);
  assertReplay(f.state, after);
});

it("clears the selection between actual traces and allows a distinct second roll", () => {
  const f = avoided(),
    finished = finish(f.after);
  const next = linkChoice(traceOn(finished, "rd"), 0);
  const again = roll(next, f.source);
  expect(again.trace?.traceId).not.toBe(f.rolled.trace?.traceId);
  expect(again.randomCounter).toBe(next.randomCounter + 1);
  expect(settle(again, avoidBid(again)).runner.credits).toBe(
    again.runner.credits - avoidBid(again) + 1,
  );
  assertReplay(f.state, settle(again, avoidBid(again)));
});
