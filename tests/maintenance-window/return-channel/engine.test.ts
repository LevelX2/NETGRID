import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { amount, beginTrace, fixture, runnerBid, replay } from "./fixture";

it("installs for three credits with two independent link credits and +1 MU per copy", () => {
  const f = fixture(2);
  expect(f.state.runner.credits).toBe(f.initial.runner.credits - 6);
  expect(getPlayerView(f.state, "runner").own.memoryLimit).toBe(
    getPlayerView(f.initial, "runner").own.memoryLimit! + 2,
  );
  expect(
    f.sources.map((id) => f.state.cardInstances[id]!.counters?.bit),
  ).toEqual([2, 2]);
  replay(f.initial, f.state);
});
it.each([0, 1, 2])(
  "lets a single source voluntarily contribute %s to the normal link payment",
  (contribution) => {
    const f = fixture();
    const credits = f.state.runner.credits;
    let state = runnerBid(beginTrace(f.state), 2);
    expect(state.pendingChoice?.source).toMatch(/^trace_runner_bid_payment:/);
    expect(state.pendingChoice!.options.map((o) => o.value).sort()).toEqual([
      0, 1, 2,
    ]);
    state = amount(state, contribution);
    expect(state.cardInstances[f.sources[0]!]!.counters?.bit ?? 0).toBe(
      2 - contribution,
    );
    expect(state.runner.credits).toBe(credits - (2 - contribution));
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(
      f.state.runner.memoryLimit + 1,
    );
    replay(f.initial, state);
  },
);
