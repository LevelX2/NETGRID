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
  clytonFixture,
  clyton,
} from "../../../../../tests/cards/clyton/fixture";
it.each([
  ["cheap", false],
  ["equal", false],
  ["above", true],
] as const)(
  "uses strict comparison of %s to the exposed upgrade's price",
  (comparison, trashed) => {
    const f = clytonFixture();
    const all = getLegalActions(f.state, "runner").filter(
      (a) => a.source === f.source,
    );
    expect(all.some((a) => a.payload?.targetCardId === f.hidden)).toBe(false);
    expect(all.some((a) => a.payload?.targetCardId === f.first)).toBe(true);
    const discard = f[comparison];
    expect(f.state.runner.grip).toContain(discard);
    expect(f.state.corp.archives).not.toContain(f.upgrade);
    expect(f.state.cardInstances[f.upgrade]?.zone).not.toMatchObject({ zone: "archives" });
    const s = apply(
      f.state,
      "runner",
      (a) =>
        a.source === f.source &&
        a.payload?.targetCardId === f.upgrade &&
        a.payload?.runnerRootTrashDiscardId === discard,
    );
    expect(s.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(s.runner.credits).toBe(f.state.runner.credits);
    expect(s.runner.heap.filter((id) => id === discard)).toHaveLength(1);
    expect(s.runner.grip).toEqual(f.state.runner.grip.filter((id) => id !== discard));
    expect(s.cardInstances[discard]?.zone).toEqual({ side: "runner", zone: "heap" });
    expect(s.corp.archives.includes(f.upgrade)).toBe(trashed);
    expect(s.cardInstances[f.upgrade]?.zone).toEqual(
      trashed ? { side: "corp", zone: "archives" } : f.state.cardInstances[f.upgrade]?.zone,
    );
    for (const side of ["corp", "runner"] as const)
      expect(
        getPlayerView(s, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({
        sourceDefinitionId: clyton,
        runnerRootTrashResult: trashed ? "trashed" : "insufficient",
        runnerRootTrashThreshold: 2,
      });
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  },
);
it("pays six and returns a used resource normally on the Corp turn; stale targets cannot consume a grip card", () => {
  const f = clytonFixture({ runnerTurn: false });
  f.state.corp.credits = 6;
  const move = apply(
    f.state,
    "corp",
    (a) =>
      a.source === f.source &&
      a.payload?.abilityKind === "corp_return_installed_runner_resource",
  );
  expect(move.corp.credits).toBe(0);
  expect(move.runner.grip).toContain(f.source);
  const g = clytonFixture();
  const offer = getLegalActions(g.state, "runner").find(
    (a) =>
      a.source === g.source &&
      a.payload?.targetCardId === g.upgrade &&
      a.payload?.runnerRootTrashDiscardId === g.above,
  )!;
  g.state.cardInstances[g.upgrade]!.faceup = false;
  expect(
    applyAction(g.state, {
      matchId: g.state.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: g.state.stateVersion,
      idempotencyKey: "clyton-stale",
    }).ok,
  ).toBe(false);
  expect(g.state.runner.grip).toContain(g.above);
});
