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
  debitFixture,
  falsifiedDebit,
} from "../../../../../tests/cards/falsified-debit/fixture";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { isInstalledCorpCardAdvanceable } from "../../mechanics/corp-development";

it("permits rez only while tagged and legal advances only while rezzed, with ordinary costs", () => {
  const f = debitFixture({ tags: 0 });
  expect(
    getLegalActions(f.state, "corp").filter(
      (a) =>
        a.source === f.debit && ["rez_card", "advance_card"].includes(a.type),
    ),
  ).toEqual([]);
  expect(isInstalledCorpCardAdvanceable(f.state, f.debit)).toBe(false);
  const g = debitFixture();
  const offer = getLegalActions(g.state, "corp").find(
    (a) => a.source === g.debit && a.type === "rez_card",
  )!;
  expect(offer.costs).toContainEqual({ credits: 2 });
  const live = apply(g.state, "corp", (a) => a.actionId === offer.actionId);
  expect(live.corp.credits).toBe(6);
  expect(isInstalledCorpCardAdvanceable(live, g.debit)).toBe(true);
  const advanced = apply(
    live,
    "corp",
    (a) => a.type === "advance_card" && a.source === g.debit,
  );
  expect(advanced.cardInstances[g.debit]?.advancementCounters).toBe(1);
  expect(advanced.corp.credits).toBe(5);
  expect(live.corp.clicks).toBe(g.state.corp.clicks);
  expect(advanced.corp.clicks).toBe(live.corp.clicks - 1);
  const afterTagCleared = structuredClone(g.state);
  afterTagCleared.runner.tags = 0;
  expect(
    applyAction(afterTagCleared, {
      matchId: afterTagCleared.matchId,
      side: "corp",
      actionId: offer.actionId,
      clientKnownStateVersion: g.state.stateVersion,
      idempotencyKey: "stale-falsified-debit",
    }).ok,
  ).toBe(false);
});
it.each([
  [0, 2, 0],
  [1, 2, 1],
  [5, 2, 2],
  [5, 0, 0],
] as const)(
  "takes no more than %s credits for %s markers at each Runner turn start, without requiring a current tag",
  (credits, counters, paid) => {
    const f = debitFixture({
      tags: 0,
      counters,
      rezzed: true,
      runnerCredits: credits,
    });
    f.state.corp.clicks = 0;
    const s = apply(f.state, "corp", (a) => a.type === "end_turn");
    expect(s.runner.credits).toBe(credits - paid);
    expect(s.corp.credits).toBe(f.state.corp.credits);
    expect(s.cardInstances[f.debit]?.advancementCounters).toBe(counters);
    const effects = getPlayerView(s, "runner").publicEvents.at(-1)
      ?.publicPayload.resolvedEffects;
    if (counters > 0)
      expect(effects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "lose_credits",
            amount: paid,
            sourceDefinitionId: falsifiedDebit,
            side: "runner",
          }),
        ]),
      );
    else
      expect(effects ?? []).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ sourceDefinitionId: falsifiedDebit }),
        ]),
      );
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);
it("stacks multiple rezzed copies, but a derezzed copy cannot bill", () => {
  const f = debitFixture({ counters: 2, rezzed: true, runnerCredits: 7 });
  const other = addRezzedCorpRootForTest(
    f.state,
    falsifiedDebit,
    "r2",
    "debit-two",
  );
  const off = addRezzedCorpRootForTest(
    f.state,
    falsifiedDebit,
    "r3",
    "debit-off",
  );
  f.state.cardInstances[other]!.advancementCounters = 1;
  Object.assign(f.state.cardInstances[off]!, {
    advancementCounters: 5,
    faceup: false,
    rezzed: false,
  });
  f.state.corp.clicks = 0;
  const s = apply(f.state, "corp", (a) => a.type === "end_turn");
  expect(s.runner.credits).toBe(4);
});
