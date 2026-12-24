import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { resolveRunnerDepartureReactions } from "./runner-departure-reactions";
import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  worldSatBreak,
  worldSatEncounter,
  worldSatFinish,
  worldSatFixture,
} from "../../../../../tests/cards/worldsat-license/fixture";

it("breaks all remaining current subroutines without spending a new click during the run, but gives up the next available click", () => {
  const f = worldSatFixture();
  const e = worldSatEncounter(f.state, f.target);
  expect(e.run?.encounteredIceId).toBe(f.ice);
  expect(e.run?.position.serverId).toBe(f.target);
  e.run!.brokenSubroutineIndexes = [0];
  const a = worldSatBreak(e, f.source)!;
  expect(a.costs).toEqual([]);
  expect(a.payload?.licenseBreakIndexes).toBe("1,2,3");
  expect(
    buildMatchPlayerOffer(getPlayerView(e, "runner")).legalActions.some(
      (x) =>
        x.source === f.source && x.payload?.licenseBreakIndexes === "1,2,3",
    ),
  ).toBe(true);
  const b = apply(e, "runner", (x) => x.actionId === a.actionId);
  expect(b.run?.brokenSubroutineIndexes).toEqual([0, 1, 2, 3]);
  expect(b.runner.clicks).toBe(e.runner.clicks);
  expect(b.runner.credits).toBe(e.runner.credits);
  expect(b.run?.encounteredIceId).toBe(f.ice);
  expect(b.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  expect(b.eventLog.at(-1)?.publicPayload).toMatchObject({
    licenseEncounterBrokenCount: 3,
    licenseActionDebtAdded: 1,
  });
  expect(worldSatBreak(b, f.source)).toBeUndefined();
  const end = worldSatFinish(b);
  expect(end.runner.clicks).toBe(e.runner.clicks - 1);
  expect(end.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
  expect(end.runner.scoreArea).toContain(f.agenda);
  const again = worldSatEncounter(end, f.target);
  expect(worldSatBreak(again, f.source)).toBeUndefined();
  const againHash = hashState(again);
  expect(
    applyAction(again, {
      matchId: again.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: again.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(again)).toBe(againHash);
  expect(replayEvents(e, end.eventLog.slice(e.eventLog.length))).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(end),
  });
  expect(
    applyAction(b, {
      matchId: b.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: e.stateVersion,
    }).ok,
  ).toBe(false);
});

it("keeps unpaid debt from the final click and adds two mandatory forfeitures only after genuine Corp trash", () => {
  const f = worldSatFixture("worldsat-debt-across-turn");
  f.state.runner.clicks = 1;
  f.state.runner.tags = 1;
  const e = worldSatEncounter(f.state, f.target);
  const a = worldSatBreak(e, f.source)!;
  const b = apply(e, "runner", (x) => x.actionId === a.actionId);
  const finished = worldSatFinish(b);
  expect(finished.runner.clicks).toBe(0);
  expect(finished.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  const c = toCorpTurnFromRunnerMain(finished);
  c.corp.credits = 7;
  const trash = apply(
    c,
    "corp",
    (x) => x.type === "trash_resource" && x.payload?.resourceId === f.source,
  );
  expect(trash.runner.heap).toContain(f.source);
  expect(trash.corp.credits).toBe(5);
  expect(trash.runnerTurnFlags?.forgoNextActionsPending).toBe(3);
  expect(trash.eventLog.at(-1)?.publicPayload).toMatchObject({
    licenseActionDebtAdded: 2,
    licenseActionDebtPending: 3,
  });
  const next = toRunnerTurnFromCorpMain(trash);
  expect(next.runner.clicks).toBe(1);
  expect(next.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
  expect(replayEvents(c, next.eventLog.slice(c.eventLog.length))).toMatchObject(
    { ok: true, actualFinalStateHash: hashState(next) },
  );
});

it("cannot break protected subroutines and refreshes its limit on a new turn", () => {
  const f = worldSatFixture("worldsat-once-and-prohibit", true, 491);
  const e = worldSatEncounter(f.state, f.target);
  const prevented = structuredClone(e);
  prevented.run!.noBreakSubroutinesActive = true;
  expect(worldSatBreak(prevented, f.source)).toBeUndefined();
  const a = worldSatBreak(e, f.source)!;
  const end = worldSatFinish(
    apply(e, "runner", (x) => x.actionId === a.actionId),
  );
  const fresh = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(end));
  const later = worldSatEncounter(fresh, f.target);
  expect(worldSatBreak(later, f.source)).toBeDefined();
});

it("Runner-owned trash does not create the Korp's two-action penalty", () => {
  const f = worldSatFixture("worldsat-runner-own-trash");
  const a = getLegalActions(f.state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  const n = structuredClone(f.state);
  trashRunnerInstalledCardToHeap(n, f.source, a);
  resolveRunnerDepartureReactions(n, a);
  expect(n.runner.heap).toContain(f.source);
  expect(n.runnerTurnFlags?.forgoNextActionsPending ?? 0).toBe(0);
  expect(a.payload?.licenseActionDebtAdded).toBeUndefined();
});
