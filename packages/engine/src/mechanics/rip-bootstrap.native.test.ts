import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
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
