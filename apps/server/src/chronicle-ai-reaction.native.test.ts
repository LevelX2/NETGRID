import { expect, it } from "vitest";
import {
  useWorm,
  wormEncounter,
} from "../../../tests/maintenance-window/final-support/chronicle-worm.fixture";
import { projectEngineEventToServerRecord } from "./event-projection";
import { MultiplayerService, InMemoryMatchStorage } from "./multiplayer";

it("keeps the AI's reason for declining a private interception out of the Runner's live chronicle", async () => {
  const storage = new InMemoryMatchStorage();
  const service = new MultiplayerService(storage, {
    allowTestCards: true,
    tokenSalt: "chronicle-test-only",
  });
  const created = await service.createMatch({
    mode: "human_runner_vs_corp_ai",
    hostSide: "runner",
    seed: "chronicle-corp-reaction",
    corpDifficulty: "hard",
    aiTraceMode: "detailed",
  });
  const record = await storage.load(created.matchId);
  if (!record) throw Error("missing match");
  const { before, aardvarkId } = wormEncounter({ matchId: created.matchId });
  const state = useWorm(before, "pump_breaker");
  record.gameState = state;
  record.match.baseline = state.baseline;
  record.eventLog = state.eventLog.map((e) =>
    projectEngineEventToServerRecord(
      created.matchId,
      e,
      e.visibilityClass === "hidden_info_barrier",
      0,
    ),
  );
  record.actionReceipts = [];
  record.undoSnapshots = [];
  await storage.save(record);
  const result = await service.advanceAi({
    matchId: created.matchId,
    sessionToken: created.hostSessionToken,
    side: "runner",
    knownStateVersion: state.stateVersion,
    knownMatchVersion: record.match.matchVersion,
    mode: "single_step",
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  const saved = await service.loadForTest(created.matchId);
  expect(saved?.gameState?.cardInstances[aardvarkId]?.rezzed).toBe(false);
  expect(result.publicEvent?.publicPayload).toMatchObject({
    hiddenZoneAction: "breaker_reaction_declined",
    actor: "corp",
  });
  expect(result.publicEvent?.publicPayload.aiReasonCode).toBeTruthy();
  const reconnect = await service.bootstrap(
    created.matchId,
    "runner",
    created.hostSessionToken,
  );
  if ("error" in reconnect) throw Error(reconnect.error.message);
  expect(result.publicEvent).toEqual(
    result.requesterPayload.playerView.publicEvents.at(-1),
  );
  expect(result.publicEvent).toEqual(reconnect.playerView.publicEvents.at(-1));
  const evidence = "corp_aardvark_declines_to_preserve_reserve";
  const savedEvent = saved?.eventLog.at(-1)?.publicPayload.publicPayload;
  expect(JSON.stringify(savedEvent?.aiDecisionDebug)).toContain(evidence);
  for (const event of [
    result.publicEvent,
    result.requesterPayload.playerView.publicEvents.at(-1),
    reconnect.playerView.publicEvents.at(-1),
  ]) {
    expect(event?.eventId).toBe(state.stateVersion + 2);
    expect(JSON.stringify(event).includes(evidence)).toBe(false);
    expect(Object.hasOwn(event!.publicPayload, "aiDecisionDebug")).toBe(false);
    expect(JSON.stringify(event)).not.toMatch(/aardvark/iu);
  }
});
