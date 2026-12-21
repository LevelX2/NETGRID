import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  blackball,
  blackballFixture,
} from "../../../../../tests/cards/blackball/fixture";

it.each([0, 1, 2, 3])(
  "gains for %s rezzed roots without counting ICE or an unrezzed node",
  (roots) => {
    const f = blackballFixture({ roots });
    f.state.corp.clicks = 0;
    const s = apply(f.state, "corp", (a) => a.type === "end_turn");
    expect(s.runner.credits).toBe(2 + roots);
    expect(s.corp.credits).toBe(f.state.corp.credits);
    const event = getPlayerView(s, "corp").publicEvents.at(-1);
    if (roots)
      expect(event?.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "gain_credits",
          side: "runner",
          amount: roots,
          sourceDefinitionId: blackball,
        }),
      );
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);
it("charges one action and five credits to return the public source, even if the Runner is untagged", () => {
  const f = blackballFixture({ credits: 5 });
  const offers = (s: typeof f.state) =>
    getLegalActions(s, "corp").filter(
      (a) => a.source === f.blackballId && a.type === "trigger_ability",
    );
  expect(offers(f.state)).toHaveLength(1);
  const a = offers(f.state)[0]!;
  expect(a.costs).toEqual([{ clicks: 1, credits: 5 }]);
  const s = apply(f.state, "corp", (x) => x.actionId === a.actionId);
  expect(s.corp.credits).toBe(0);
  expect(s.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(s.runner.grip).toContain(f.blackballId);
  expect(s.runner.heap).not.toContain(f.blackballId);
  for (const side of ["corp", "runner"] as const)
    expect(
      getPlayerView(s, side).publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      corpReturnedRunnerResourceDefinitionId: blackball,
      corpResourceReturnCost: 5,
    });
  expect(offers(blackballFixture({ credits: 4 }).state)).toHaveLength(0);
  expect(offers(s)).toHaveLength(0);
  expect(
    applyAction(s, {
      matchId: s.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      idempotencyKey: "blackball-stale",
    }).ok,
  ).toBe(false);
});
it("counts an active Falsified Debit as a root, with the ordinary credit loss occurring separately", () => {
  const f = blackballFixture({ alreadyDebiting: true });
  f.state.corp.clicks = 0;
  const s = apply(f.state, "corp", (a) => a.type === "end_turn");
  expect(s.runner.credits).toBe(4);
  expect(
    getPlayerView(s, "runner").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: "lose_credits", amount: 1 }),
      expect.objectContaining({
        kind: "gain_credits",
        amount: 3,
        sourceDefinitionId: blackball,
      }),
    ]),
  );
});
