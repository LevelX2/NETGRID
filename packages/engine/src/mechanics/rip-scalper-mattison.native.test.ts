import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { expect, it } from "vitest";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { runnerTrashBlockedInFort } from "../game/run/fort-trash-protection";
import { mattisonChooseAccess, reachMattisonAccess, scalperFixture } from "../../../../tests/cards/fort-trash-protection/fixture";

it("keeps other cards untrashable through the Runner's run, but returns only advanced inner cards without leaking them", () => {
  const { state, source, advanced, guarded, ice, other } = scalperFixture();
  expect(runnerTrashBlockedInFort(state, ice)).toBe(true);
  expect(runnerTrashBlockedInFort(state, guarded)).toBe(true);
  expect(runnerTrashBlockedInFort(state, other)).toBe(false);
  expect(runnerTrashBlockedInFort(state, source)).toBe(false);
  const reach = reachMattisonAccess(state);
  const seeGuarded = mattisonChooseAccess(reachMattisonAccess(scalperFixture("rezzed", "guarded").state), guarded);
  expect(getLegalActions(seeGuarded, "runner").map((a) => a.type)).not.toContain("trash_accessed_card");
  const seeAgenda = mattisonChooseAccess(reachMattisonAccess(scalperFixture("rezzed", "advanced").state), advanced);
  expect(getLegalActions(seeAgenda, "runner").map((a) => a.type)).toContain("steal_agenda");

  const seeSource = mattisonChooseAccess(reach, source);
  const after = apply(seeSource, "runner", (a) => a.type === "trash_accessed_card");
  expect(after.corp.archives).toContain(source);
  expect(after.runner.credits).toBe(seeSource.runner.credits - 3);
  expect(after.cardInstances[advanced]).toMatchObject({ zone: { zone: "hq" }, advancementCounters: 0, faceup: false, rezzed: false });
  expect(after.corp.hq).toContain(advanced);
  expect(after.corp.servers.find((s) => s.id === "r1")).toMatchObject({ root: [guarded], ice: [ice] });
  expect(after.run?.fortTrashProtectionAfterSourceTrash).toMatchObject([{ serverId: "r1", sourceId: source }]);
  expect(runnerTrashBlockedInFort(after, guarded)).toBe(true);
  expect(runnerTrashBlockedInFort(after, other)).toBe(false);
  const events = getPlayerView(after, "runner").publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "corp_fort_trash_protection_source_trashed");
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ amount: 1, serverId: "r1", sourceDefinitionId: 1310, runId: seeSource.run!.runId });
  expect(JSON.stringify(events[0])).not.toContain(advanced);
  expect(JSON.stringify(events[0])).not.toContain("targetDefinitionId");

  const remain = mattisonChooseAccess(after, guarded);
  expect(getLegalActions(remain, "runner").map((a) => a.type)).not.toContain("trash_accessed_card");
  const ended = apply(remain, "runner", (a) => a.type === "decline_trash");
  expect(ended.run).toBeUndefined();
  expect(runnerTrashBlockedInFort(ended, guarded)).toBe(false);
  expect(validateGameState(ended).ok).toBe(true);
  expect(replayEvents(state, ended.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(ended));
});

it("returns the advanced cards even if the Runner trashes an unrezzed Scalper, without granting continued protection", () => {
  const { state, source, guarded, advanced } = scalperFixture("unrezzed");
  expect(runnerTrashBlockedInFort(state, guarded)).toBe(false);
  const seen = mattisonChooseAccess(reachMattisonAccess(state), source);
  const after = apply(seen, "runner", (a) => a.type === "trash_accessed_card");
  expect(after.corp.hq).toContain(advanced);
  expect(after.run?.fortTrashProtectionAfterSourceTrash).toBeUndefined();
  const next = mattisonChooseAccess(after, guarded);
  expect(getLegalActions(next, "runner").map((a) => a.type)).toContain("trash_accessed_card");
});
