import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { quoteCorpRezCost } from "../game/payment/corp-rez-cost";
import { bypassCodeFixture } from "../../../../tests/cards/bypass-code/fixture";

it("locks the exact public position, not the matching inner ICE name, and only for this run", () => {
  const f = bypassCodeFixture({ duplicate: true });
  const offers = getPlayerView(f.state, "runner").legalActions.filter(
    (a) => a.source === f.source,
  );
  expect(offers).toHaveLength(2);
  expect(offers.map((a) => a.payload?.runRezLockTargetPosition).sort()).toEqual([
    1, 2,
  ]);
  for (const offer of offers) {
    expect(offer.costs).toEqual([{ clicks: 1, credits: 6 }]);
    expect(JSON.stringify(offer)).not.toContain(f.outer);
    expect(JSON.stringify(offer)).not.toContain(f.first);
  }
  expect(f.outer).not.toBe(f.first);
  expect(f.state.cardInstances[f.outer!]!.definitionId).toBe(f.state.cardInstances[f.first!]!.definitionId);
  const action = offers.find((offer) => offer.payload?.runRezLockTargetPosition === 2)!;
  expect(action).toBeDefined();
  const started = apply(
    f.state,
    "runner",
    (a) => a.actionId === action.actionId,
  );
  expect(started.runner.credits).toBe(0);
  expect(started.runner.heap).toContain(f.source);
  expect(started.run?.rezLockedIceId).toBe(f.outer);
  expect(started.run?.attackedServerId).toBe("r1");
  expect(started.run?.approachedIceId).toBe(f.outer);
  expect(started.run?.bypassFirstIceRemaining).toBeUndefined();
  expect(getPlayerView(started, "runner").run?.rezLockedVisibleIceId).toBe(
    getPlayerView(started, "runner").servers.find((s) => s.id === "r1")?.ice[1]
      ?.instanceId,
  );
  expect(JSON.stringify(getPlayerView(started, "runner"))).not.toContain(
    f.hqCopy,
  );
  expect(
    getLegalActions(started, "corp").some((a) => a.type === "rez_ice"),
  ).toBe(false);
  expect(quoteCorpRezCost(started, f.outer!).canPay).toBe(false);
  expect(quoteCorpRezCost(started, f.first!).canPay).toBe(true);
  const passed = apply(started, "corp", (a) => a.type === "decline_rez");
  expect(passed.cardInstances[f.outer!]!.rezzed).toBe(false);
  expect(passed.corp.credits).toBe(12);
  expect(passed.run?.lastIcePassage?.kind).not.toBe("bypassed");
  const atInner = apply(passed, "runner", (a) => a.type === "continue_run");
  expect(
    getLegalActions(atInner, "corp").some(
      (a) => a.type === "rez_ice" && a.source === f.first,
    ),
  ).toBe(true);
  expect(atInner.run?.approachedIceId).toBe(f.first);
  const rezzedInner = apply(
    atInner,
    "corp",
    (a) => a.type === "rez_ice" && a.source === f.first,
  );
  expect(rezzedInner.cardInstances[f.first!]!.rezzed).toBe(true);
  const ended = apply(rezzedInner, "runner", (a) => a.type === "continue_run");
  expect(ended.run).toBeUndefined();
  const next = apply(
    ended,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  expect(
    getLegalActions(next, "corp").some(
      (a) => a.type === "rez_ice" && a.source === f.outer,
    ),
  ).toBe(true);
  const stale = applyAction(next, {
    matchId: next.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    idempotencyKey: "bypass-code-expired",
  });
  expect(stale.ok).toBe(false);
  const laterHash = hashState(next);
  const expiredWindow = applyAction(next, {
    matchId: next.matchId, side: "runner", actionId: action.actionId,
    clientKnownStateVersion: next.stateVersion,
    idempotencyKey: "bypass-code-expired-current-version",
  });
  expect(expiredWindow.ok).toBe(false);
  expect(hashState(next)).toBe(laterHash);
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("does not derez an already rezzed picked ICE", () => {
  const f = bypassCodeFixture({ outerRezzed: true });
  const run = apply(
    f.state,
    "runner",
    (a) => a.type === "play_event" && a.source === f.source,
  );
  expect(run.cardInstances[f.outer!]!.rezzed).toBe(true);
  expect(run.run?.encounteredIceId).toBe(f.outer);
  const stopped = apply(run, "runner", (a) => a.type === "continue_run");
  expect(stopped.run).toBeUndefined();
});

it.each([{ credits: 5 }, { noIce: true }])(
  "does not offer a free or unbound prep: %o",
  (option) => {
    const f = bypassCodeFixture(option);
    expect(
      getLegalActions(f.state, "runner").some((a) => a.source === f.source),
    ).toBe(false);
  },
);
