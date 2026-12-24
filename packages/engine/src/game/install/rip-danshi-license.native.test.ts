import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { resolveRunnerDepartureReactions } from "./runner-departure-reactions";
import {
  ARASAKA,
  CITY_SURVEILLANCE,
  corpTrashesLicense,
  danshiFixture,
  danshiRemove,
  nextCorp,
} from "../../../../../tests/cards/danshi-license/fixture";

it.each([
  ["one", 0, 2],
  ["all", 4, 0],
] as const)(
  "prices the %s action independently and removes only what was offered",
  (mode, cost, remaining) => {
    const f = danshiFixture();
    const s = f.state;
    expect(s.runner).toMatchObject({ credits: 11, clicks: 3 });
    s.runner.tags = 3;
    s.runner.credits = cost;
    const legal = danshiRemove(s, f.danshi, mode)!;
    expect(legal).toBeDefined();
    expect(legal.costs.reduce((sum, entry) => sum + (entry.credits ?? 0), 0)).toBe(cost);
    expect(legal.costs.reduce((sum, entry) => sum + (entry.clicks ?? 0), 0)).toBe(1);
    expect(
      buildMatchPlayerOffer(getPlayerView(s, "runner")).legalActions.some(
        (a) =>
          a.source === f.danshi &&
          a.payload?.cardImplementationAbilityKey ===
            legal.payload?.cardImplementationAbilityKey,
      ),
    ).toBe(true);
    const n = apply(s, "runner", (a) => a.actionId === legal.actionId);
    expect(n.runner).toMatchObject({ tags: remaining, clicks: 2, credits: 0 });
    expect(replayEvents(s, n.eventLog.slice(s.eventLog.length))).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(n),
    });
    expect(
      applyAction(n, {
        matchId: n.matchId,
        side: "runner",
        actionId: legal.actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: "danshi-old-tag-offer",
      }).ok,
    ).toBe(false);
    s.runner.tags = 0;
    expect(danshiRemove(s, f.danshi, mode)).toBeUndefined();
    if (mode === "all") {
      s.runner.tags = 3;
      s.runner.credits = 3;
      expect(danshiRemove(s, f.danshi, "all")).toBeUndefined();
      expect(danshiRemove(s, f.danshi, "one")).toBeDefined();
      const before = hashState(s);
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side: "runner",
          actionId: legal.actionId,
          clientKnownStateVersion: s.stateVersion,
          idempotencyKey: "danshi-unaffordable-current-version",
        }).ok,
      ).toBe(false);
      expect(hashState(s)).toBe(before);
    }
  },
);

it("changes licenses only after actual Korp removal, then draws privately on actual Danshi trash", () => {
  const f = danshiFixture("actual-arasaka-to-danshi-change", ARASAKA);
  const s = f.state;
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "install_card" && a.source === f.danshi,
    ),
  ).toBe(false);
  s.runner.tags = 2;
  const c1 = nextCorp(s, f.danshi);
  const c2 = corpTrashesLicense(c1, f.arasaka);
  expect(c2.runner.heap).toContain(f.arasaka);
  expect(c2.pendingChoice).toBeUndefined();
  let runner = toRunnerTurnFromCorpMain(c2);
  runner = apply(
    runner,
    "runner",
    (a) => a.type === "install_card" && a.source === f.danshi,
  );
  expect(runner.runner.rig.resources).toEqual([f.danshi]);
  const c3 = nextCorp(runner);
  const top = c3.runner.stack.slice(0, 2);
  const result = corpTrashesLicense(c3, f.danshi);
  expect(result.runner.heap).toContain(f.danshi);
  expect(result.corp.credits).toBe(c3.corp.credits - 2);
  expect(result.corp.clicks).toBe(c3.corp.clicks - 1);
  expect(result.runner.grip.length).toBe(c3.runner.grip.length + 2);
  expect(result.runner.grip).toEqual(expect.arrayContaining(top));
  expect(result.pendingRunnerLicenseCorpTrash).toBeUndefined();
  expect(result.activeSide).toBe("corp");
  const publicLast = getPlayerView(result, "corp").publicEvents.at(-1)!;
  expect(publicLast.publicPayload).toMatchObject({
    licenseRunnerDrawStage: "drawn",
    licenseRunnerDrawnCount: 2,
  });
  for (const id of top) expect(JSON.stringify(publicLast)).not.toContain(id);
  expect(
    replayEvents(c3, result.eventLog.slice(c3.eventLog.length)),
  ).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(result),
  });
});

it("does not draw when a Runner-owned effect trashes the installed license", () => {
  const f = danshiFixture("danshi-runner-owns-trash");
  const orig = f.state.runner.grip.slice();
  const action = getLegalActions(f.state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  trashRunnerInstalledCardToHeap(f.state, f.danshi, action);
  resolveRunnerDepartureReactions(f.state, action);
  expect(f.state.runner.grip).toEqual(orig);
  expect(f.state.pendingRunnerLicenseCorpTrash).toBeUndefined();
});

it("accounts for both actual draws across two City Surveillance decisions", () => {
  const f = danshiFixture("licensed-draw-under-city-surveillance");
  f.state.runner.tags = 2;
  const c = nextCorp(f.state);
  const surveillance = putCorpRootInRemote(c, CITY_SURVEILLANCE);
  Object.assign(c.cardInstances[surveillance]!, { faceup: true, rezzed: true });
  const original = c.runner.grip.length;
  const begin = corpTrashesLicense(c, f.danshi);
  expect(begin.runner.heap).toContain(f.danshi);
  expect(begin.pendingChoice?.side).toBe("runner");
  expect(begin.pendingRunnerLicenseCorpTrash?.[0]?.drawSequenceId).toBe(
    begin.runnerDrawSequence?.sequenceId,
  );
  let end = begin;
  for (let i = 0; i < 2; i++) {
    const choice = end.pendingChoice!;
    expect(choice.side).toBe("runner");
    expect(choice.options.some((o) => o.id === "pay_credit")).toBe(true);
    end = applyChoice(end, "runner", "pay_credit");
  }
  expect(end.runner.grip).toHaveLength(original + 2);
  expect(end.runner.credits).toBe(c.runner.credits - 2);
  expect(end.runner.tags).toBe(c.runner.tags);
  expect(end.activeSide).toBe("corp");
  expect(end.pendingChoice).toBeUndefined();
  expect(
    getPlayerView(end, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    licenseRunnerDrawStage: "drawn",
    licenseRunnerDrawnCount: 2,
  });
  expect(replayEvents(c, end.eventLog.slice(c.eventLog.length))).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(end),
  });
});
