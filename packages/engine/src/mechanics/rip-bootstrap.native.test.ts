import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  bootstrapAttempt,
  bootstrapFixture,
  bootstrapId,
  equivalentChuckLie,
  fatalAttractor,
} from "../../../../tests/cards/bootstrap/fixture";
import { expect, it } from "vitest";

it("offers only public Black ICE at or below the exact discard price and resolves physical copies", () => {
  const f = bootstrapFixture();
  const offers = getLegalActions(f.state, "runner").filter(
    (a) => a.source === f.source,
  );
  expect(offers).toHaveLength(4);
  expect(
    offers.every(
      (a) =>
        a.type === "trigger_ability" &&
        a.payload?.runnerDiscardForBlackIce === true,
    ),
  ).toBe(true);
  for (const t of [f.ice.hidden, f.ice.high, f.ice.other])
    expect(offers.some((a) => a.payload?.targetCardId === t)).toBe(false);
  expect(
    offers.some((a) => a.payload?.runnerRootTrashDiscardId === f.hand.below),
  ).toBe(false);
  for (const target of [f.ice.rezzed, f.ice.exposed]) {
    const exact = offers.find(
      (a) =>
        a.payload?.targetCardId === target &&
        a.payload?.runnerRootTrashDiscardId === f.hand.equal,
    )!;
    expect(exact.payload).toMatchObject({
      runnerRootTrashDiscardPrice: 1,
      runnerRootTrashThreshold: 1,
    });
    expect(
      applyAction(f.state, {
        matchId: f.state.matchId,
        side: "runner",
        actionId: exact.actionId,
        clientKnownStateVersion: f.state.stateVersion - 1,
        idempotencyKey: "bootstrap-stale-ice-target",
      }).ok,
    ).toBe(false);
    const next = apply(f.state, "runner", (a) => a.actionId === exact.actionId);
    expect(next.runner.credits).toBe(0);
    expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(next.runner.heap).toContain(f.hand.equal);
    expect(next.corp.archives).toContain(target);
    expect(next.corp.archives).not.toContain(
      target === f.ice.rezzed ? f.ice.exposed : f.ice.rezzed,
    );
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(next, side);
      expect(view.publicEvents.at(-1)?.publicPayload).toMatchObject({
        sourceDefinitionId: bootstrapId,
        runnerRootTrashResult: "trashed",
        runnerDiscardForBlackIce: true,
        runnerRootTrashDiscardDefinitionId: equivalentChuckLie,
        runnerRootTrashTargetDefinitionId: fatalAttractor,
      });
      if (side === "runner")
        expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
          f.ice.hidden,
        );
    }
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  }
});

it("returns Bootstrap from a distinct Corp action at exactly six", () => {
  const f = bootstrapFixture("bootstrap-return-for-six");
  f.state.runner.maxHandSize = f.state.runner.grip.length;
  const corp = toCorpTurnFromRunnerMain(f.state);
  const bounce = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.source === f.source &&
    a.payload?.abilityKind === "corp_return_installed_runner_resource";
  corp.corp.credits = 5;
  expect(getLegalActions(corp, "corp").some(bounce)).toBe(false);
  corp.corp.credits = 6;
  const next = apply(corp, "corp", bounce);
  expect(next.corp.credits).toBe(0);
  expect(next.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(next.runner.grip).toContain(f.source);
  expect(next.runner.heap).not.toContain(f.source);
  expect(
    replayEvents(corp, next.eventLog.slice(corp.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("loses the exposed target when its observed slot changes", () => {
  const f = bootstrapFixture("bootstrap-remembered-exposure");
  const instance = f.state.cardInstances[f.ice.exposed]!;
  instance.faceup = false;
  const rd = f.state.corp.servers.find((s) => s.id === "rd")!;
  const index = rd.ice.indexOf(f.ice.exposed);
  const allows = () =>
    getLegalActions(f.state, "runner").some(
      (a) => a.payload?.targetCardId === f.ice.exposed,
    );
  expect(allows()).toBe(false);
  f.state.eventLog.push({
    eventId: f.state.eventLog.at(-1)!.eventId + 1,
    type: "card_exposed",
    stateVersionBefore: f.state.stateVersion,
    stateVersionAfter: f.state.stateVersion,
    stateHashAfter: hashState(f.state),
    publicPayload: {
      publicRevealKind: "expose",
      exposedServerId: rd.id,
      exposedArea: "ice",
      exposedIndex: index,
      exposedCardDefinitionId: instance.definitionId,
    },
  });
  expect(allows()).toBe(true);
  rd.ice.reverse();
  expect(allows()).toBe(false);
});

function checkAttempt(
  f: ReturnType<typeof bootstrapAttempt>,
  after: typeof f.before,
  trashed: boolean,
) {
  expect(after.runner.clicks).toBe(f.before.runner.clicks - 1);
  expect(after.runner.heap.filter((id) => id === f.discard)).toHaveLength(1);
  expect(after.corp.archives.includes(f.target)).toBe(trashed);
  expect(
    after.corp.servers.find((s) => s.id === "hq")!.ice.includes(f.target),
  ).toBe(!trashed);
  expect(after.pendingChoice).toBeUndefined();
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const events = JSON.parse(
    JSON.stringify(after.eventLog.slice(f.before.eventLog.length)),
  );
  const replay = replayEvents(f.before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

it.each(["rezzed", "unrezzed"] as const)(
  "offers Golden Master Security (%s) after paying for Bootstrap",
  (mode) => {
    const f = bootstrapAttempt(mode, false, 3);
    const { attempted, golden, target } = f;
    expect(attempted.pendingChoice?.installedIceTrashAttempt).toMatchObject({
      targetId: target,
      originDefinitionId: bootstrapId,
      after: "none",
    });
    expect(attempted.corp.archives).not.toContain(target);
    expect(attempted.runner.heap).toContain(f.discard);
    expect(getPlayerView(attempted, "runner").pendingChoice).toBeUndefined();
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(attempted, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        iceTrashAttemptResult: "offered",
        runnerRootTrashResult: "attempted",
        runnerRootTrashDiscardDefinitionId: equivalentChuckLie,
      });
      expect(event.publicPayload.iceTrashProtectorDefinitionId).toBeUndefined();
    }
    const offered =
      mode === "rezzed"
        ? attempted
        : applyChoice(attempted, "corp", "rez:" + golden);
    const saved = applyChoice(offered, "corp", "prevent:" + golden);
    expect(saved.corp.credits).toBe(0);
    expect(saved.eventLog.at(-1)?.publicPayload.iceTrashAttemptResult).toBe(
      "prevented",
    );
    checkAttempt(f, saved, false);
    const declined = applyChoice(offered, "corp", "decline");
    expect(declined.corp.credits).toBe(3);
    expect(declined.eventLog.at(-1)?.publicPayload.iceTrashAttemptResult).toBe(
      "trashed",
    );
    checkAttempt(f, declined, true);
  },
);

it("resolves immediately without affordable protection but rejects stale payment options", () => {
  const poor = bootstrapAttempt("rezzed", false, 2);
  checkAttempt(poor, poor.attempted, true);
  expect(
    poor.attempted.eventLog.at(-1)?.publicPayload.runnerRootTrashResult,
  ).toBe("trashed");
  const { attempted, golden } = bootstrapAttempt("rezzed");
  expect(
    attempted.pendingChoice?.options.some((o) => o.id === "prevent:" + golden),
  ).toBe(true);
  attempted.corp.credits = 2;
  const snapshot = structuredClone(attempted);
  expect(() => applyChoice(attempted, "corp", "prevent:" + golden)).toThrow();
  expect(attempted).toEqual(snapshot);
});

it.each(["none", "rezzed"] as const)(
  "waits for Damage Control after Bootstrap (Golden Master %s)",
  (mode) => {
    const f = bootstrapAttempt(mode, true);
    expect(
      f.attempted.eventLog.at(-1)?.publicPayload.runnerRootTrashResult,
    ).toBe("attempted");
    const pending = f.golden
      ? applyChoice(f.attempted, "corp", "decline")
      : f.attempted;
    expect(pending.pendingChoice?.source).toBe(
      "corp.damage_control.prevent_ice_trash",
    );
    expect(pending.corp.archives).not.toContain(f.target);
    if (f.golden)
      expect(pending.eventLog.at(-1)?.publicPayload.iceTrashAttemptResult).toBe(
        "deferred",
      );
    const saved = applyChoice(pending, "corp", "protect:" + f.center);
    expect(saved.corp.credits).toBe(0);
    expect(saved.eventLog.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({
        kind: "prevent_runner_ice_trash",
        targetCardDefinitionId: fatalAttractor,
      }),
    );
    checkAttempt(f, saved, false);
    const passed = applyChoice(pending, "corp", "pass");
    expect(passed.corp.credits).toBe(4);
    expect(
      passed.eventLog.at(-1)?.publicPayload.resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "trash_card",
        side: "runner",
        cardDefinitionId: fatalAttractor,
      }),
    );
    checkAttempt(f, passed, true);
  },
);
