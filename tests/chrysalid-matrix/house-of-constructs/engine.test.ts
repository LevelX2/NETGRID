import { expect, it } from "vitest";
import type { GameState } from "../../../packages/shared/src/index";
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
  settle,
  traceOn,
} from "./fixture";

function baseLinkOption(state: GameState, source: string) {
  return state.pendingChoice!.options.find((o) => o.value === source)!.id;
}

it("rolls once only after selecting the real Base-Link source; pays exactly one when the trace fails", () => {
  const f = avoided();
  expect(
    f.offered.pendingChoice?.options.map((o) => o.value ?? o.id).sort(),
  ).toEqual(["pass", f.source, f.fixed].sort());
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
      selectedOptionIds: [baseLinkOption(f.offered, f.source)],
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
      baseLinkOption(offered, f.source),
      baseLinkOption(offered, f.fixed),
    ]),
  ).toThrow();
  const fixed = pick(offered, "runner", [baseLinkOption(offered, f.fixed)]);
  expect(fixed.randomCounter).toBe(offered.randomCounter);
  expect(settle(fixed, avoidBid(fixed)).runner.credits).toBe(
    fixed.runner.credits - avoidBid(fixed),
  );
  const losingChoice = linkChoice(traceOn(f.running, "hq"), 6);
  const losing = pick(losingChoice, "runner", [
    baseLinkOption(losingChoice, f.source),
  ]);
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
  const again = pick(next, "runner", [baseLinkOption(next, f.source)]);
  expect(again.trace?.traceId).not.toBe(f.rolled.trace?.traceId);
  expect(again.randomCounter).toBe(next.randomCounter + 1);
  expect(settle(again, avoidBid(again)).runner.credits).toBe(
    again.runner.credits - avoidBid(again) + 1,
  );
  assertReplay(f.state, settle(again, avoidBid(again)));
});
