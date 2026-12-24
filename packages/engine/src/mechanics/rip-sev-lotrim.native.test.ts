import { expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  materialSample,
  nash,
  pileDriver,
  putFaceupInHeap,
  sev,
  sevFixture,
} from "../../../../tests/cards/sev-lotrim/fixture";
import { reachSampleOffer } from "../test-fixtures/material-sample-fixture";
import { finishFreshlyRiggedRun } from "../test-fixtures/freshly-rigged-fixture";

const play = (id: string) => (a: LegalAction) =>
  a.type === "play_event" && a.source === id;
const install = (id: string) => (a: LegalAction) =>
  a.type === "install_card" && a.source === id;
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

it("plays only the top Prep, derives its normal server targets, removes it and resolves the real follow-up", () => {
  const f = sevFixture();
  const start = f.state;
  const legal = getLegalActions(start, "runner");
  expect(legal.some(play(f.contacts))).toBe(false);
  const options = legal.filter(play(f.event));
  expect(options.length).toBeGreaterThan(1);
  expect(
    options.every(
      (a) => a.payload?.runnerHeapTopPlayGrantSourceId === f.source,
    ),
  ).toBe(true);
  const opened = reachSampleOffer(f);
  expect(opened.specialZones?.removedFromGame).toContain(f.event);
  expect(opened.runner.heap).toEqual([f.contacts]);
  const show = opened.eventLog
    .slice(start.eventLog.length)
    .find((event) => event.publicPayload.actionType === "play_event");
  expect(show?.publicPayload).toMatchObject({
    runnerHeapTopPrepRemoved: true,
    runnerHeapTopPlayGrantDefinitionId: sev,
  });
  const selected = applyChoice(opened, "runner", "search");
  expect(getPlayerView(selected, "corp").pendingChoice).toBeUndefined();
  const after = applyChoice(selected, "runner", f.aster);
  expect(after.runner.rig.hardware).toContain(f.aster);
  expect(after.runner.stack).not.toContain(f.aster);
  expect(after.cardInstances[f.aster]!.zone).toEqual({ side: "runner", zone: "rig" });
  expect(after.runner.credits).toBe(0);
  expect(after.specialZones?.removedFromGame).toContain(f.event);
  const finished = finishFreshlyRiggedRun(after);
  expect(finished.runner.heap.at(-1)).toBe(f.contacts);
  const profitable = apply(finished, "runner", play(f.contacts));
  expect(profitable.runner.credits).toBe(finished.runner.credits + 3);
  expect(profitable.specialZones?.removedFromGame).toEqual(
    expect.arrayContaining([f.contacts, f.event]),
  );
  replay(start, profitable);
});

it("pays the ordinary cost to install top hardware, does not remove it, and rejects an obsolete Prep offer", () => {
  const f = sevFixture();
  f.state.runner.credits = 4;
  const obsolete = getLegalActions(f.state, "runner").find(
    (a) => play(f.event)(a) && a.payload?.serverId === "r1",
  )!;
  const changed = structuredClone(f.state);
  putFaceupInHeap(changed, f.aster);
  const rejection = applyAction(changed, {
    matchId: changed.matchId,
    side: "runner",
    actionId: obsolete.actionId,
    clientKnownStateVersion: changed.stateVersion,
  });
  expect(rejection.ok).toBe(false);
  const installed = apply(changed, "runner", install(f.aster));
  expect(installed.runner.credits).toBe(2);
  expect(installed.runner.clicks).toBe(changed.runner.clicks - 1);
  expect(installed.runner.rig.hardware).toContain(f.aster);
  expect(installed.specialZones?.removedFromGame).not.toContain(f.aster);
  expect(installed.runner.heap.at(-1)).toBe(f.event);
  expect(getLegalActions(installed, "runner").some(play(f.event))).toBe(true);
  replay(changed, installed);
});

it("charges six and one Corp click to return Sev and disables the heap offer on the next Runner turn", () => {
  const f = sevFixture();
  const corp = toCorpTurnFromRunnerMain(f.state);
  corp.corp.credits = 6;
  const returning = (a: LegalAction) =>
    a.source === f.source &&
    a.payload?.abilityKind === "corp_return_installed_runner_resource";
  const poor = { ...corp, corp: { ...corp.corp, credits: 5 } };
  expect(getLegalActions(poor, "corp").some(returning)).toBe(false);
  const returned = apply(corp, "corp", returning);
  expect(returned.corp.credits).toBe(0);
  expect(returned.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(returned.runner.grip).toContain(f.source);
  expect(returned.runner.heap).not.toContain(f.source);
  const later = toRunnerTurnFromCorpMain(returned);
  expect(getLegalActions(later, "runner").some(play(f.event))).toBe(false);
  expect(later.cardInstances[f.event]?.definitionId).toBe(materialSample);
  expect(later.runner.heap.at(-1)).toBe(f.event);
  replay(corp, later);
});

it("can also install a Runner program or resource from exactly the top slot", () => {
  const f = sevFixture();
  const runner = f.state;
  runner.runner.credits = 16;
  const program = moveRunnerCardToGrip(runner, pileDriver);
  const resource = moveRunnerCardToGrip(runner, nash);
  putFaceupInHeap(runner, resource);
  putFaceupInHeap(runner, program);
  const offers = getLegalActions(runner, "runner");
  expect(offers.some(install(resource))).toBe(false);
  expect(offers.some(install(program))).toBe(true);
  const afterProgram = apply(runner, "runner", install(program));
  expect(afterProgram.runner.rig.programs).toContain(program);
  expect(afterProgram.runner.heap.at(-1)).toBe(resource);
  const afterResource = apply(afterProgram, "runner", install(resource));
  expect(afterResource.runner.rig.resources).toContain(resource);
  expect(afterResource.runner.heap.at(-1)).toBe(f.event);
  expect(afterResource.runner.credits).toBeLessThan(
    afterProgram.runner.credits,
  );
  replay(runner, afterResource);
});
