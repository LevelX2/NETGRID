import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import { nextRandom } from "../../game/state/draw-random";

function window(seed: string, installed: boolean) {
  let s = toRunnerTurn(onrV1Game(seed));
  s.runner.credits = 20;
  s.corp.credits = 20;
  const dreff = addRezzedCorpRootForTest(s, 570, "r1", "dreff");
  const target = addCorpCardToHqForTest(s, 487, "temporary");
  const outer = installed
    ? addRezzedCorpIceForTest(s, 589, "r1", "outer")
    : undefined;
  if (outer)
    Object.assign(s.cardInstances[outer]!, { rezzed: false, faceup: false });
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  if (outer) {
    s = apply(s, "corp", (a) => a.type === "decline_rez");
    for (let i = 0; i < 3 && !s.pendingChoice; i++)
      s = apply(s, "runner", (a) => a.type === "continue_run");
  }
  expect(s.pendingChoice).toBeDefined();
  s = applyChoice(
    s,
    "corp",
    s.pendingChoice!.options.find((o) => o.value === target)!.id,
  );
  if (s.activeSide === "corp" && !s.pendingChoice)
    s = apply(s, "corp", (a) => a.type === "continue_run");
  expect(s.run).toMatchObject({
    phase: "encounter_ice",
    encounteredIceId: target,
    delayedSuccessfulRun: {
      temporaryIceId: target,
      interventionSourceId: dreff,
    },
  });
  expect(s.cardInstances[target]!.zone).toMatchObject({
    side: "special",
    zone: "set_aside",
    visibility: "public",
  });
  const die =
    Math.floor(nextRandom(structuredClone(s), [17, s.run!.runId, target]) * 6) +
    1;
  return { s, target, outer, dreff, die };
}

function selectedWindow(installed: boolean, rewind: boolean) {
  // Synthetic native windows only; find a deterministic seed for each real die branch.
  for (let n = 0; n < 16; n++) {
    const f = window(`dreff-vacuum-native-${n}`, installed);
    if (f.die <= 3 === rewind) return f;
  }
  throw Error("No matching synthetic die branch");
}
function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

describe("Dr. Dreff's temporary Vacuum Link encounter", () => {
  it("uses the bound die without treating the public temporary ICE as installed", () => {
    const f = selectedWindow(true, false);
    const after = apply(f.s, "runner", (a) => a.type === "continue_run");
    expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
      rezzedIceRewindDieRoll: f.die,
      rezzedIceRewindApplied: false,
    });
    expect(after.eventLog.at(-1)?.publicPayload.rezzedIceRewind).toEqual({
      runId: f.s.run!.runId, serverId: "r1", sourceDefinitionId: 487,
      sourcePosition: { kind: "temporary" }, stage: "miss", die: f.die,
    });
    expect(after.pendingChoice).toBeUndefined();
    expect(after.corp.archives.filter((id) => id === f.target)).toHaveLength(1);
    expect(after.specialZones?.setAside).not.toContain(f.target);
    expect(after.run?.delayedSuccessfulRun).toBeUndefined();
    expect(after.corp.servers.find((s) => s.id === "r1")!.ice).toEqual([
      f.outer,
    ]);
    assertReplay(f.s, after);
  });
  it("rewinds to the first actual installed ICE, not the set-aside source", () => {
    const f = selectedWindow(true, true);
    let s = apply(f.s, "runner", (a) => a.type === "continue_run");
    expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
      rezzedIceRewindDieRoll: f.die,
      rezzedIceRewindChoiceOpened: true,
      rezzedIceRewindTargetIceIndex: 0,
    });
    expect(s.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "rezzedIceRewindTargetIceId",
    );
    expect(s.run?.vacuumLinkRewindChoice).toMatchObject({
      targetIceId: f.outer,
      targetIceIndex: 0,
    });
    const opening = s.eventLog.at(-1)?.publicPayload.rezzedIceRewind;
    expect(opening).toMatchObject({
      runId: f.s.run!.runId, serverId: "r1", sourceDefinitionId: 487,
      sourcePosition: { kind: "temporary" }, stage: "choice_opened", die: f.die,
      target: { kind: "installed", iceIndex: 0 },
      choiceId: s.pendingChoice!.choiceId, choiceStateVersion: s.pendingChoice!.stateVersion,
    });
    expect(JSON.stringify(opening)).not.toContain(String(f.outer));
    expect(opening).not.toHaveProperty("target.definitionId");
    // Same physical concealed slot, alternative actual ICE definition.
    const twin = structuredClone(f.s);
    twin.cardInstances[f.outer!]!.definitionId = 590;
    const twinOpened = apply(twin, "runner", a => a.type === "continue_run");
    expect(twinOpened.eventLog.at(-1)?.publicPayload.rezzedIceRewind).toEqual(opening);
    for (const side of ["runner", "corp"] as const)
      expect(getPlayerView(s, side).publicEvents.at(-1)?.publicPayload.rezzedIceRewind).toEqual(opening);
    s = applyChoice(s, "runner", "resume_from_rezzed_ice_back");
    expect(s.eventLog.at(-1)?.publicPayload.rezzedIceRewind).toEqual({
      ...opening, stage: "resolved", outcome: "repositioned",
    });
    expect(s.run).toMatchObject({
      phase: "movement",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      approachedIceId: f.outer,
    });
    expect(s.run?.delayedSuccessfulRun).toBeUndefined();
    expect(s.corp.archives.filter((id) => id === f.target)).toHaveLength(1);
    expect(s.specialZones?.setAside).not.toContain(f.target);
    expect(s.run?.successfulRunInterventionUsedSourceIds).toContain(f.dreff);
    assertReplay(f.s, s);
  });
  it("allows voluntary jack out without inventing an installed target when the fort has no ICE", () => {
    const f = selectedWindow(false, true);
    let s = apply(f.s, "runner", (a) => a.type === "continue_run");
    expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
      "resume_from_rezzed_ice_back",
      "jack_out",
    ]);
    expect(
      s.eventLog.at(-1)?.publicPayload?.rezzedIceRewindTargetIceId,
    ).toBeUndefined();
    const opening = s.eventLog.at(-1)?.publicPayload.rezzedIceRewind;
    expect(opening).toMatchObject({ stage: "choice_opened", target: {kind: "no_installed_ice"} });
    const out = applyChoice(s, "runner", "jack_out");
    expect(out.eventLog.at(-1)?.publicPayload.rezzedIceRewind).toEqual({
      ...opening, stage: "resolved", outcome: "jack_out",
    });
    expect(out.run).toBeUndefined();
    expect(out.corp.archives.filter((id) => id === f.target)).toHaveLength(1);
    assertReplay(f.s, out);
    s = applyChoice(s, "runner", "resume_from_rezzed_ice_back");
    expect(s.eventLog.at(-1)?.publicPayload.rezzedIceRewind).toEqual({
      ...opening, stage: "resolved", outcome: "continued_without_installed_ice",
    });
    expect(s.pendingChoice).toBeUndefined();
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.corp.archives.filter((id) => id === f.target)).toHaveLength(1);
    expect(s.specialZones?.setAside).not.toContain(f.target);
    expect(s.run?.delayedSuccessfulRun).toBeUndefined();
    assertReplay(f.s, s);
  });
});
